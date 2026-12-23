import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:".",
  testMatch:["scheduling.spec.ts", "authorization.spec.ts"],
  timeout:30000,
  use:{baseURL:"http://127.0.0.1:4175",browserName:"chromium",timezoneId:"Asia/Bangkok",trace:"retain-on-failure",screenshot:"only-on-failure"},
  webServer:{command:"npm run dev -- --host 127.0.0.1 --port 4175 --strictPort",url:"http://127.0.0.1:4175/tests/browser/fixture.html",reuseExistingServer:false,cwd:process.cwd()},
});
