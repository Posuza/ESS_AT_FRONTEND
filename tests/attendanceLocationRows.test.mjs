import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleLocations, locationIdentity } from "../src/pages/User/Locations/attendanceLocationRows.ts";
const site = (id, type = "SPECIFIED", actions = [], extra = {}) => ({
  location_id: id, location_type: type, location_name: "Same name",
  latitude: 13.75, longitude: 100.5, radius_meter: 100, grace_meter: 0,
  location_detail: null, allowed_actions: actions, ...extra,
});

test("same site in metadata and authorization renders once with actual permission", () => {
  const group = site(1, "SPECIFIED", [], { assignment_status: "NORMAL", group_names: ["A"] });
  const allowed = site(1, "GROUP_ASSIGNMENT", ["CHECKIN", "CHECKOUT"], { radius_meter: 50 });
  const rows = visibleLocations({ group_locations: [group], allowed_locations: [allowed] }, "CHECKIN");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].location_type, "GROUP_ASSIGNMENT");
  assert.equal(rows[0].assignment_status, "NORMAL");
  assert.equal(rows[0].radius_meter, 50);
  assert.deepEqual(rows[0].allowed_actions, ["CHECKIN", "CHECKOUT"]);
  assert.deepEqual(rows[0].group_names, ["A"]);
});

test("metadata alone cannot grant permission; identical names with distinct IDs stay separate", () => {
  const rows = visibleLocations({
    group_locations: [site(1, "SPECIFIED", ["CHECKIN"]), site(2)],
    allowed_locations: [site(2, "GROUP_ASSIGNMENT", ["CHECKIN"])],
  }, "CHECKIN");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].allowed_actions, []);
  assert.deepEqual(rows[1].allowed_actions, ["CHECKIN"]);
});

test("choose real authorization for requested action without mixing different policies", () => {
  const checkin = site(1, "GROUP_ASSIGNMENT", ["CHECKIN"]);
  const checkout = site(1, "SPECIFIED", ["CHECKOUT"]);
  const context = { allowed_locations: [checkin, checkout] };
  assert.deepEqual(visibleLocations(context, "CHECKIN")[0].allowed_actions, ["CHECKIN"]);
  assert.deepEqual(visibleLocations(context, "CHECKOUT")[0].allowed_actions, ["CHECKOUT"]);
  assert.equal(visibleLocations(context, "CHECKOUT")[0].location_type, "SPECIFIED");
});

test("unrestricted choice remains separate from a physical site", () => {
  const unrestricted = site(null, "UNSPECIFIED", ["CHECKIN"]);
  const specified = site(1, "SPECIFIED");
  const rows = visibleLocations({ group_locations: [specified], allowed_locations: [unrestricted] }, "CHECKIN");
  assert.equal(rows.length, 2);
  assert.notEqual(locationIdentity(unrestricted), locationIdentity(specified));
  assert.equal(rows[1].location_type, "UNSPECIFIED");
  assert.deepEqual(visibleLocations(null, "CHECKIN"), []);
});
