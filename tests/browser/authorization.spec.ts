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

test("location page merges site rows, hides normal badges, avoids idle eligibility polling, and retains authorized selection", async ({ page }) => {
  // Keep the GPS timestamp on the same simulated clock as Date.now().
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { value: {
      getCurrentPosition: (success: PositionCallback) => success({
        coords: { latitude: 13.75, longitude: 100.5, accuracy: 5, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
        timestamp: Date.now(),
      } as GeolocationPosition),
    } });
  });
  await page.clock.install({ time: new Date("2099-01-04T08:10:00+07:00") });
  const session = "GS" + "a".repeat(48);
  const locations = [
    { location_id: 1, location_name: "HQ", latitude: 13.75, longitude: 100.5 },
    { location_id: 2, location_name: "Site 2", latitude: 13.85, longitude: 100.5 },
    { location_id: 3, location_name: "Site 3", latitude: 13.95, longitude: 100.5 },
    { location_id: 4, location_name: "Site 4", latitude: 14.05, longitude: 100.5 },
  ].map(site => ({ ...site, radius_meter: 100, grace_meter: 0, location_detail: null }));
  const data = {
    work_date: "2099-01-04", schedule_session_id: session, status: "WORK", checkin: null,
    group_locations: locations.map(site => ({
      ...site, location_type: "SPECIFIED", assignment_status: "NORMAL", allowed_actions: [],
    })),
    allowed_locations: locations.map(site => ({
      ...site, location_type: "GROUP_ASSIGNMENT", allowed_actions: ["CHECKIN", "CHECKOUT"],
    })),
  };
  await page.route("**/api/attendance/context?**", route => route.fulfill({ json: data }));
  let eligibilityCalls = 0;
  await page.route("**/api/time-records/eligibility/**", route => {
    eligibilityCalls++;
    return route.fulfill({ json: {
      employee_code: "TEST01", work_date: data.work_date, schedule_session_id: session,
      server_time: "2099-01-04T08:10:00", shift_id: "sh000001",
      can_checkin: true, can_checkout: false, checkin_reason: "", checkout_reason: "Check in first",
      checkin_window: { start: "2099-01-04T08:00", end: "2099-01-04T09:00" },
      checkout_window: { start: "2099-01-04T08:00", end: "2099-01-04T09:00" },
    } });
  });
  await page.goto("/tests/browser/fixture.html?mode=location-selection");
  const table = page.getByRole("table", { name: "เลือกหน่วยงานลงเวลา" });
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(table.getByText("ปกติ", { exact: true })).toHaveCount(0);
  const hq = table.getByRole("row").filter({ hasText: "HQ" });
  await expect(hq.getByRole("button", { name: "เข้างาน", exact: true })).toBeEnabled();
  await expect(table.getByRole("button", { name: "นอกพื้นที่", exact: true })).toHaveCount(3);
  expect(eligibilityCalls).toBe(1);
  await page.clock.fastForward(10_000);
  await expect(hq.getByRole("button", { name: "เข้างาน", exact: true })).toBeEnabled();
  expect(eligibilityCalls).toBe(1);
  await hq.getByRole("button", { name: "เข้างาน", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-selected-site", "1");
  await expect(page.locator("body")).toHaveAttribute("data-selected-type", "GROUP_ASSIGNMENT");
  expect(eligibilityCalls).toBe(2);
});
