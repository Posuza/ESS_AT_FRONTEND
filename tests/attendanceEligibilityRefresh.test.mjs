import { test } from "node:test";
import assert from "node:assert/strict";
import { createEligibilityLoader, eligibilityWindowState } from "../src/pages/User/CheckInOut/attendanceEligibilityRefresh.ts";

test("window phases respect Bangkok timezone and inclusive end", () => {
  const data = {
    checkin_window: { start: "2099-01-04T08:00", end: "2099-01-04T09:00" },
    checkout_window: { start: "2099-01-04T10:00+07:00", end: "2099-01-04T11:00+07:00" },
  };
  const at = (time) => eligibilityWindowState(data, new Date(time));
  assert.equal(at("2099-01-04T00:59:59Z"), "before:before");
  assert.equal(at("2099-01-04T01:00:00Z"), "open:before");
  assert.equal(at("2099-01-04T02:00:00Z"), "open:before");
  assert.equal(at("2099-01-04T02:00:01Z"), "after:before");
  assert.equal(at("2099-01-04T03:00:00Z"), "after:open");
  assert.equal(at("2099-01-04T04:00:01Z"), "after:after");
  assert.equal(eligibilityWindowState(null, new Date()), "unknown");
});

test("overnight and absent windows use full dates", () => {
  const data = {
    checkin_window: null,
    checkout_window: { start: "2099-01-05T01:30", end: "2099-01-05T06:00" },
  };
  assert.equal(eligibilityWindowState(data, new Date("2099-01-04T23:59:00+07:00")), "unknown:before");
  assert.equal(eligibilityWindowState(data, new Date("2099-01-05T02:00:00+07:00")), "unknown:open");
});

test("overlapping identical requests deduplicate, different contexts stay separate, results are not cached", async () => {
  let calls = 0;
  const resolvers = [];
  const load = createEligibilityLoader(() => {
    calls++;
    return new Promise(resolve => resolvers.push(resolve));
  });
  const first = load("E1", "2099-01-04", "GS1");
  assert.equal(load("E1", "2099-01-04", "GS1"), first);
  const different = load("E1", "2099-01-04", "GS2");
  assert.notEqual(different, first);
  assert.equal(calls, 2);
  resolvers[0]("first");
  resolvers[1]("second");
  await Promise.all([first, different]);
  const fresh = load("E1", "2099-01-04", "GS1");
  assert.equal(calls, 3);
  resolvers[2]("fresh");
  assert.equal(await fresh, "fresh");
});

test("failed requests can be retried explicitly", async () => {
  let calls = 0;
  const load = createEligibilityLoader(async () => {
    if (++calls === 1) throw new Error("offline");
    return "fresh";
  });
  await assert.rejects(load("E1", "2099-01-04"), /offline/);
  assert.equal(await load("E1", "2099-01-04"), "fresh");
  assert.equal(calls, 2);
});
