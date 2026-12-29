import { test } from "node:test";
import assert from "node:assert/strict";
import { isOutsidePermissionComplete } from "../src/pages/HR/Management/WorkPlaceLocation/outsidePermissionForm.ts";

test("temporary permission cannot be saved without a nonblank reason", () => {
  for (const reason of ["", "   ", "\n\t"]) {
    assert.equal(isOutsidePermissionComplete("622057", "2026-12-29", "2026-12-31", reason), false);
  }
});
test("employee and both dates are required and must be ordered", () => {
  assert.equal(isOutsidePermissionComplete("", "2026-12-29", "2026-12-31", "test"), false);
  assert.equal(isOutsidePermissionComplete("622057", "", "2026-12-31", "test"), false);
  assert.equal(isOutsidePermissionComplete("622057", "2026-12-29", "", "test"), false);
  assert.equal(isOutsidePermissionComplete("622057", "2026-12-29", "2026-12-28", "test"), false);
});
test("save becomes available when reason and dates are valid, including same-day grants", () => {
  assert.equal(isOutsidePermissionComplete("622057", "2026-12-29", "2026-12-29", "test"), true);
});
