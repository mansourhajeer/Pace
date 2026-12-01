# Pace — Technical Architecture

Current reference for the December 1, 2026 staged proactive planning and daily workload update on the November 30 redesign source. This describes implementation, not future features. Read `MASTER_CONTEXT.md` for product constraints and `ROADMAP.md` for proposed changes.

## 1. Structure and responsibilities

| Path | Responsibility |
|---|---|
| `app.py` | Flask app, account registry, session/CSRF helpers, validation, atomic user-data persistence. |
| `templates/index.html` | Authenticated shell, CSRF meta element, five native dialogs (assessment, course, task, study plan, Add choice), module entry. |
| `templates/auth.html` | Login/registration forms and tab switching, CSRF form fields. |
| `static/css/styles.css` | Shared design tokens, responsive sidebar/bottom navigation, controls, disclosure, calendar, dialogs and auth styles. |
| `static/js/state.js` | `state`, transient `ui`, lookups, `loadData`, `mutate`, `newId`. |
| `static/js/planning.js` | Pure local-date helpers, deadline urgency, assessment coverage, daily calendar workload aggregation, planning action eligibility and recommendation ranking, study suggestions. |
| `static/js/views.js` | Today/Planner/Courses renderers, reusable rows, conditional planning recommendations, contextual actions, disclosure, workload bars and calendar. |
| `static/js/main.js` | Startup, hash navigation, delegated actions, form handling, confirmations, dialog focus, feedback and mutation coordination. |
| `test_app.py` | Existing 19 backend tests; unchanged during redesign. |
| `tests/planning.test.mjs`, `tests/state.test.mjs` | Node unit tests for planning and persistence. |
| `tests/daily-workload.test.mjs` | Targeted Node tests for calendar-day totals and unchanged planning semantics. |
| `tests/planning-recommendations.test.mjs` | Targeted Node tests for recommendation eligibility, ranking, limits and existing action semantics. |
| `tests/browser_check.py` | Offline Chromium integration using actual templates/modules/styles and mocked API. |

Native ES modules; no frontend build step or new runtime dependencies. Render from academic state; do not read record data back from DOM cards. `views.js` updates transient disclosure/search state but must not mutate persisted academic data or issue saves. Calendar navigation can replace only the calendar panel.

## 2. Data contract

The client stores three collections: `courses`, `assessments`, `plannedTasks`. The server also returns `user_id`, derived from the authenticated session, never trusted from client input. Unsupported top-level keys are rejected. Missing collections default to empty arrays on the server, so always send the full three-collection snapshot on PUT. No capacity preference or task-origin field currently exists.

| Record / field | Server contract |
|---|---|
| Course `code` | Nonempty string, max 30 chars; unique after trimming. |
| Course `name` | Nonempty string, max 100 chars. |
| Course `color` | Six-digit hex color, including `#`. |
| Assessment `id` | Unique nonempty string, max 100 chars. |
| Assessment `title` | Nonempty string, max 200 chars. |
| Assessment `course` | Existing course code, max 30 chars. |
| Assessment `dueDate` | Valid canonical `YYYY-MM-DD` date. |
| Assessment `priority` | `low`, `medium`, `high`. |
| Assessment `estimatedWorkloadMinutes` | Optional/null or integer 15–6000. |
| Assessment `completed` | Boolean when supplied; default false for validation. |
| Planned task `id` | String or integer, not Boolean; unique by string representation. |
| Planned task `assessmentId` | Existing assessment ID. |
| Planned task `title` | Nonempty string, max 200 chars. |
| Planned task `plannedDate` | Valid canonical `YYYY-MM-DD` date. |
| Planned task `estimatedDuration` | Integer 5–1440 minutes. |
| Planned task `completed` | Boolean when supplied; default false for validation. |

Server validation measures trimmed string lengths. Existing unknown record fields and omitted optional fields survive unrelated saves; do not normalize them away. New records use prefixed unique string IDs; task lookup compares string representations to support old integer IDs without changing stored types. Assessment edit estimates accept fractional hours rounded to integer minutes. UI form limits may be narrower than server limits; preserve the ability to edit older valid records.

## 3. HTTP and storage contracts

| Method / route | Behavior |
|---|---|
| GET `/` | Authenticated application; otherwise redirect to auth. |
| GET `/auth` | Login/registration; redirect authenticated users to app. |
| POST `/register` | CSRF-protected account creation, normalized email, password 8–128 chars, login on success. |
| POST `/login` | CSRF-protected credential check; creates session on success. |
| POST `/logout` | Authenticated, CSRF-protected session clear and redirect. |
| GET `/api/data` | Authenticated full user document. Missing file gives empty collections. |
| PUT `/api/data` | Authenticated, CSRF-protected JSON full replacement; returns `{success: true, data: saved}`. |
| GET `/api/health` | Public health status. |

API errors are JSON with `error`; unauthenticated API calls return 401, validation/CSRF errors 400, unsupported content type 415 and storage failures 500. Auth forms use server-rendered errors. The CSRF token is submitted in form fields or the `X-CSRF-Token` header for JSON. Session identity determines the data path; passwords use Werkzeug hashes. Session cookies are HttpOnly and SameSite=Lax, permanent lifetime eight hours; Secure is controlled by configuration.

Files: `data/users.json` account registry; `data/user-data/<user_id>.json` academic records; `instance/secret_key` persistent local fallback secret. Registry writes are protected by an in-process lock; user/registry JSON files are written via temporary file then `os.replace`. Corrupted or invalid existing data is reported rather than silently overwritten. Atomic replacement is not multi-client conflict detection. Preserve `data/`, `instance/`, `SYLLABUSIQ_SECRET_KEY`, `SYLLABUSIQ_COOKIE_SECURE` and local environment settings. Legacy internal names remain intentionally. No storage migration occurred during redesign.

## 4. State and mutation flow

1. `loadData()` gets the server document and installs validated collection shapes; only then sets `ui.loaded`.
2. `main.js` dispatches a record-ID action or validates a form and obtains confirmation as needed.
3. `mutate(change)` blocks unloaded or overlapping saves, deep-copies the three collections and applies the change to the candidate.
4. PUT the complete candidate with JSON and CSRF headers; server validates references and atomically saves.
5. Install the acknowledged server document only on success; re-render through the controller. On error, retain committed state/form input and show feedback; release the saving lock.

Do not bypass this path, optimistically edit persisted state or save after failed load. A response lost after server commit is ambiguous; refresh before retrying. Whole-document saves from separate tabs/devices can overwrite one another. UI state (view, date, search, disclosure, edit IDs and loading/saving flags) is not persisted. A 401 indicates session expiry; sign in again.

## 5. Academic business rules

- Course code changes propagate to associated assessments. A course with assessments cannot be deleted.
- Assessment deletion cascades to all linked study tasks, including completed ones.
- Completing an assessment confirms removal of unfinished linked sessions when present, preserving completed and unrelated sessions. Cancel leaves state unchanged. Undo reopens the assessment, not the removed tasks.
- Study-task completion changes study progress only; never automatically completes an assessment.
- Course-specific Add Assessment preselects that course; user can change it.
- Manual sessions can currently reference completed assessments or dates on/after deadlines. The server validates references/dates/duration but not these scheduling rules or the frontend completion-cleanup invariant.
- Study-plan acceptance validates selected/editable sessions, confirms replacement of unfinished linked tasks (manual or generated), preserves completed and unrelated sessions and saves once. Opening/canceling suggestions does not change saved tasks. No origin marker exists.

## 6. Date, workload and suggestion semantics

Use local calendar dates (`todayISO`, `parseLocalDate`, `addDays`, `dayDifference`), not UTC slicing of timestamps. Weekly calendar starts Monday, monthly Sunday. Deadlines are official due dates; study tasks are movable sessions. Incomplete deadlines before today are overdue, and today through three days ahead are approaching. Idle overnight views need a render to update visible content.

For an estimated assessment, let E be estimated minutes, D the sum of completed linked estimated durations and S the sum of unfinished linked durations with `today <= plannedDate < dueDate` (zero for a completed assessment).

- Displayed completed = min(E, D); remaining = max(0, E - D).
- Scheduled coverage = min(remaining, S); unscheduled = remaining - scheduled coverage.
- `getWorkloadSummary` returns null for missing estimates. `getWorkloadTotals` includes active estimated assessments only and counts active missing estimates separately.
- Coverage is capped against estimates, not a measure of total daily commitments. Completed study time is estimated, not measured. Past and on/after-deadline unfinished sessions do not cover remaining workload.
- Green/blue/amber represent completed/scheduled/unscheduled coverage with textual legends. Planner overview covers all active assessments, not just the calendar period.

`getDailyWorkloads(tasks, start, days=7)` is a pure calendar aggregation. It returns a Map keyed by local ISO date for the requested range (start inclusive, end exclusive), prefilled with independent zero totals. Each date has integer `planned`, `completed` and `unfinished` minute counts. Planned equals completed plus unfinished. Every stored session within the range contributes its full duration regardless of course, estimate, completion of its assessment, deadline eligibility or whether its planned date is past; completed sessions contribute to the completed split, others to unfinished. Deadlines alone contribute no duration. It does not mutate input, persist derived data or redefine capped coverage. Historical unfinished sessions are not treated as upcoming commitments; capacity calculations must define a separate policy in a later phase.

`makeStudySuggestions(a, tasks, today)` rejects completed assessments, missing estimates, zero remaining work, remaining work below five minutes or no eligible day before due date. It uses `ceil(remaining / 90)` sessions, distributes integer minutes evenly (extra minutes assigned to early sessions), and distributes dates using `floor((i+1)*days/(count+1))` days after today. Total minutes match remaining work and each session is at most 90 minutes. Titles are capped at 200 characters. Dates are before the deadline; multiple sessions may share a day. The algorithm does not subtract unfinished sessions being replaced and does not consider other courses or capacity. Review/apply remains explicit; suggestions are not saved automatically.

`getStudyPlanAction(a,tasks,today)` returns null for completed or due-today/overdue assessments and those with less than five estimated minutes remaining; an unestimated future assessment returns `estimate`, otherwise `revise` if any unfinished linked task exists (including past/manual/after-deadline tasks), or `suggest` if none. A fully covered assessment with at least five remaining minutes may still be manually revised. `getPlanningRecommendations(assessments,tasks,today,limit=3)` selects actionable future assessments with at least five unscheduled minutes or no estimate. Known gaps rank before missing estimates; within each group, earliest deadline, highest priority, largest gap and assessment ID break ties. No fixed horizon or capacity judgment. Derived from acknowledged state, not persisted; no automatic writes. Five minutes is the existing minimum session duration, not an overload threshold.

## 7. UI contracts

- `#today`, `#planner`, `#courses` select exclusive views; default Today. Legacy `#dashboard` maps to Today; `#workload`, `#schedule`, `#deadlines` map to Planner. Hash changes support browser history/refresh.
- Today: current local day's sessions (including completed with undo), unfinished planned duration, incomplete assessments due today/overdue, unfinished past tasks, and conditional Needs planning (maximum three compact rows, course/deadline/gap or missing estimate and one contextual button). The next three incomplete future deadlines are filtered to avoid repeats of highlighted assessments; Coming up is omitted if all three are already highlighted. The planning section is omitted when empty; Planner link retains access to all deadlines/workload.
- Planner: Week default, Month retained, previous/next/Today controls, daily planned time and completed/unfinished split in Week only (zero days explicitly shown), deadline and study entry labels, course colors and direct edit actions; expandable all-active workload breakdown, incomplete deadlines and future/today unfinished sessions. No eight-item truncation. Daily totals are computed from acknowledged state on render and update after successful saves and period navigation. They are informational, not capacity ratings; Month daily totals remain unchanged. The expandable workload breakdown also offers eligible planning actions.
- Courses: expandable course and assessment details, active before completed and sorted by deadline, searchable title/course/name/date/priority/completion; matching courses open automatically while searching. Clearing search restores prior disclosure state. Course management and assessment counts use disclosure. Contextual Suggest study plan / Revise study plan / Add workload estimate actions are visible directly within expanded courses, outside Assessment details. The existing edit and suggestion dialogs are reused, including the replacement explanation and confirmation.
- Shared light styling, semantic labels, focus indicators, text status cues, native dialogs and confirmations. Sidebar on desktop, bottom navigation on mobile; weekly days stack on small screens, month scroll is contained. Preserve focus and accessible error messaging.

## 8. Verification boundary

The redesign's historical test results are recorded in `CHANGELOG.md`; run commands in `README.md`. Offline browser checks mock the API and do not test live Flask. Known limitations requiring follow-up include real auth/static serving/persistence, cross-browser and manual accessibility checks, multi-tab conflicts, manual task/date policy and failed registration returning to login tab. The cumulative December 1 candidate passed 13 targeted Node tests and offline Chromium workflow checks (including the demo dataset and five Today widths); see `CHANGELOG.md`. Actual Flask suite and live verification of this candidate remain pending.
