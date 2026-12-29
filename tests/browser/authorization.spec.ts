import { test, expect } from "@playwright/test";

test("API client rejects forbidden HR requests and never retries as another role", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/tests/browser/api-fixture") {
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>API fixture</title>" });
    }
    if (url.pathname.startsWith("/api/")) {
      requests.push(url.pathname);
      return route.fulfill({ status: 403, json: { detail: "HR management required" } });
    }
    if (url.origin !== "http://127.0.0.1:4175") return route.abort();
    return route.continue();
  });
  await page.goto("/tests/browser/api-fixture");
  const error = await page.evaluate(async () => {
    const modulePath = "/src/lib/api.ts";
    const { api } = await import(modulePath);
    try {
      await api.get("/api/schedule-planning/hr/catalog/employee-groups");
      return "unexpected success";
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  });
  expect(error).toBe("HR management required");
  expect(requests).toEqual(["/api/schedule-planning/hr/catalog/employee-groups"]);
});

test("attendance eligibility refreshes on boundaries and punch attempts, not idle polling", async ({ page }) => {
  await page.clock.install({ time: new Date("2099-01-04T07:57:00+07:00") });
  const session = "GS" + "a".repeat(48);
  let calls = 0;
  let allowedByServer = false;
  await page.route("**/api/time-records/eligibility/**", async route => {
    calls++;
    const url = new URL(route.request().url());
    expect(url.searchParams.get("work_date")).toBe("2099-01-04");
    expect(url.searchParams.get("emp_shift_code")).toBe(session);
    return route.fulfill({ json: {
      employee_code: "TEST01", work_date: "2099-01-04",
      server_time: "2099-01-04T07:57:00", shift_id: "sh000001",
      schedule_session_id: session, time_record_id: null,
      checkin_window: { start: "2099-01-04T08:00", end: "2099-01-04T09:00" },
      checkout_window: { start: "2099-01-04T08:00", end: "2099-01-04T09:00" },
      can_checkin: allowedByServer, can_checkout: false,
      checkin_reason: "Not ready", checkout_reason: "Check in first",
    } });
  });
  await page.goto("/tests/browser/fixture.html?mode=eligibility");
  await expect(page.getByText("ออกงาน: Check in first")).toBeVisible();
  expect(calls).toBe(1); // StrictMode's repeated effect shares the in-flight request.
  await page.clock.fastForward(120_000);
  await expect(page.getByText("07:59 น.", { exact: true })).toBeVisible();
  expect(calls).toBe(1); // Two idle minutes; formerly four polling requests.
  await page.clock.fastForward(120_000);
  await expect.poll(() => calls).toBe(2); // Both windows opened together.
  await expect(page.getByText("ออกงาน: Check in first")).toBeVisible();
  await page.clock.fastForward(120_000);
  await expect(page.getByText("08:03 น.", { exact: true })).toBeVisible();
  expect(calls).toBe(2);
  // The disabled-looking button still supports a user-initiated recheck.
  const punch = page.getByRole("button", { name: "กดเข้างาน", exact: true });
  await punch.dispatchEvent("click");
  await expect.poll(() => calls).toBe(3);
  await expect(page.getByRole("dialog")).toContainText("Not ready");
  expect(await page.locator("body").getAttribute("data-punch")).toBeNull();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  allowedByServer = true;
  await punch.dispatchEvent("click");
  await expect(page.locator("body")).toHaveAttribute("data-punch", "in");
  expect(calls).toBe(4);
  await page.clock.fastForward(60 * 60_000);
  await expect.poll(() => calls).toBe(5); // Both windows closed.
});
