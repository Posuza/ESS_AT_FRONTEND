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
