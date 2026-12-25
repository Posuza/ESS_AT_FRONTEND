# ESS Attendance Frontend


## Development-only business clock — implementation and removal register

Status: PLANNED (not implemented or runtime verified). Target branch: development only.

Purpose: simulate Bangkok business date/time across attendance without changing OS, browser or database server clocks. Use an isolated development database; resetting time does not undo test writes.

### Change convention
- Preserve original current-time expressions as comments adjacent to replacements.
- Mark temporary imports, replacements, UI, routes, configuration and wiring with `DEV_SIMULATION: REMOVE BEFORE PRODUCTION`.
- Do not replace explicit date parsing, interval arithmetic, audit/creation/update timestamps, authentication expiry or security clocks.
- Keep backend authoritative; session-scoped, authorized simulation only, disabled by default and unavailable in production.

### Change register
| Area | Planned change | Status |
| --- | --- | --- |
| Backend app/core/clock.py | Separate business and real clocks | Pending |
| Backend app/development/ | Temporary clock context, authorization and router | Pending |
| Backend app/main.py and app/api/endpoints/__init__.py | Conditional development wiring | Pending |
| Backend app/services/scheduling/calendar_assignment.py | Replace business date guards only; preserve metadata clock | Pending |
| Backend attendance/readiness/location/report modules | Inventory and replace relevant current-time calls | Pending |
| Frontend src/App.tsx and src/main.tsx | Main layout selector and shared clock state | Pending |
| Frontend src/lib/api.ts and shared clock utility | Authorized request context and refresh | Pending |
| Frontend TeamMonthlySchedule.tsx, TeamShiftEditor.tsx, DatePicker.tsx | Use shared business date | Pending |
| Frontend other date-sensitive pages | Complete inventory and replace current-time calls | Pending |

Update this register with actual file paths, commit IDs, verification results and rollback instructions after each implementation change. Do not mark pending work complete until verified.

### Production removal checklist
1. Disable simulation and clear testing sessions.
2. Search both repositories for DEV_SIMULATION (for example, git grep -n DEV_SIMULATION).
3. Remove temporary UI, request context, routes, middleware and flags; restore original commented expressions where required.
4. Verify no simulation endpoints or headers can alter production time; verify real Bangkok dates, audit timestamps and authentication.
5. Run build and attendance regression tests, including overnight shifts, swaps, leave, readiness and session isolation.
6. Record removal commits here. No schema migration is planned.
