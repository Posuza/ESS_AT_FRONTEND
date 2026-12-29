import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLocationInformation } from "../src/pages/User/Locations/locationInformationGroups.ts";

test("separate every assigned location status from unassigned locations", () => {
  const locations = ["NORMAL", null, "ABNORMAL", "TEMPORARY", "SPECIAL", undefined, "UNKNOWN"]
    .map((assignment_status, location_id) => ({ location_id, assignment_status }));
  const groups = groupLocationInformation(locations);
  assert.deepEqual(groups.authorized.map(x => x.location_id), [0, 2, 3, 4]);
  assert.deepEqual(groups.unauthorized.map(x => x.location_id), [1, 5, 6]);
});
test("empty lists produce two empty groups", () => {
  assert.deepEqual(groupLocationInformation([]), { authorized: [], unauthorized: [] });
});
