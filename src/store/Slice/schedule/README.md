# Schedule state

| Slice | Source | Purpose |
| --- | --- | --- |
| `templateList.ts` | `GET /schedule-planning/{hr,team}/designs` | Reusable schedule templates shown in the planning workspace. |
| `operationalSchedules.ts` | `GET /schedule-planning/team/schedules` | Team operational schedule list. |
| `rosterList.ts` | `GET /schedule-planning/hr/rosters` | HR roster summaries. |
| `rosterDetail.ts` | `GET /schedule-planning/hr/rosters/{id}` | One saved HR roster, with database IDs and version. |
| `rosterDraft.ts` | Frontend editor | Editable roster fields, members, day slots, and unsaved-change tracking. |
| `shiftCatalog.ts` | HR workspace data, plus newly created shifts | Shift choices used by the planning editor. |

The HR roster API response and save request types live in `src/utils/schedules/rosterApi.ts`. Opening a saved roster converts its backend response into an editable draft. Saving converts the draft into a request after the editor validates it. Search, filters, pagination, and open dialogs remain local to their screens.
