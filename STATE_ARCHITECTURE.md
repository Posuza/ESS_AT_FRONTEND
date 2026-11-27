# Frontend state boundaries

- `src/store/Slice/attendance.ts` owns the recorded attendance report state. It reads `/attendance/records`, which uses `at_time_record`, shifts, locations, and image counts with row-level employee-read checks. The report does not calculate lateness, leave, OT, approval, or payroll results. Live punch operations remain in `timeRecord.service.ts` and their page flow.
- `src/store/Slice/employees.ts`, `policies.ts`, `assignments.ts`, `authorities.ts`, `actions.ts`, and `actionEvents.ts` own separate admin catalog sections. Each loads only its own read-only `/admin/catalog/{section}` endpoint; the backend requires an admin token.
- `src/store/Slice/teamEmployees.ts` and `visiblePolicies.ts` hold the scoped data returned by `/management/overview`. `managementAccess.ts` loads that response once and keeps its capabilities, loading, and error state. HR, manager, supervisor, and director views do not receive the admin catalog merely because a menu is visible.
- Account changes and logout clear all account-specific slices. Search text, modal visibility, and pagination remain local to their pages because they are not shared domain data.
- Policy, assignment, authority, action, and event pages are read-only. No policy editing, approval, or event execution is implied by adding a slice or a table.
