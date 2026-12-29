import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleLocations, locationIdentity, temporaryPermissionDateRange } from "../src/pages/User/Locations/attendanceLocationRows.ts";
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

test("active unrestricted authorization and assigned sites are both available for either punch action", () => {
  const unrestricted = site(null, "UNSPECIFIED", ["CHECKIN", "CHECKOUT"]);
  const specified = site(1, "SPECIFIED");
  const regular = site(1, "GROUP_ASSIGNMENT", ["CHECKIN", "CHECKOUT"]);
  const context = { group_locations: [specified], allowed_locations: [regular, unrestricted] };
  for (const action of ["CHECKIN", "CHECKOUT"]) {
    const rows = visibleLocations(context, action);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].location_type, "GROUP_ASSIGNMENT");
    assert.deepEqual(rows[0].allowed_actions, ["CHECKIN", "CHECKOUT"]);
    assert.deepEqual(rows[1], unrestricted);
  }
  assert.notEqual(locationIdentity(unrestricted), locationIdentity(specified));
});

test("no current unrestricted grant means only assigned sites appear", () => {
  const stale = site(null, "UNSPECIFIED", ["CHECKIN", "CHECKOUT"]);
  const regular = site(1, "GROUP_ASSIGNMENT", ["CHECKIN", "CHECKOUT"]);
  const context = { group_locations: [stale, site(1)], allowed_locations: [regular] };
  for (const action of ["CHECKIN", "CHECKOUT"]) {
    const rows = visibleLocations(context, action);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].location_id, 1);
  }
  assert.deepEqual(visibleLocations({ group_locations: [stale], allowed_locations: [] }, "CHECKIN"), []);
  assert.deepEqual(visibleLocations(null, "CHECKIN"), []);
});

test("unrestricted record without permission for current action is hidden", () => {
  const context = { allowed_locations: [site(null, "UNSPECIFIED", ["CHECKIN"])] };
  assert.deepEqual(visibleLocations(context, "CHECKOUT"), []);
});

test("temporary permission dates use the Thai Buddhist calendar without timezone shifts", () => {
  assert.equal(temporaryPermissionDateRange({reason: "test", effective_from: "2026-12-29T00:00:00", effective_to: "2027-01-02T23:59:59"}), "29/12/2569 – 02/01/2570");
  assert.equal(temporaryPermissionDateRange(undefined), null);
});
