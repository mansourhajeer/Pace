# Pace — Technical Architecture

Reference for the December 3, 2026 source on `feature/focus-sessions`. Focus Sessions are not part of the deployed December 1 baseline. This describes implementation, not future features. Read `MASTER_CONTEXT.md` for product constraints and `ROADMAP.md` for proposed changes.

## 1. Structure and responsibilities

| Path | Responsibility |
|---|---|
| `app.py` | Flask app, account registry, session/CSRF helpers, validation, atomic user-data persistence. |
| `templates/index.html` | Authenticated shell, CSRF meta element, six native dialogs (assessment, course, task, study plan, Add choice, Focus Session), module entry. |
| `templates/auth.html` | Login/registration forms and tab switching, CSRF form fields. |
| `static/css/styles.css` | Shared design tokens, responsive sidebar/bottom navigation, controls, disclosure, calendar, dialogs and auth styles. |
| `static/js/state.js` | `state`, transient `ui`, lookups, `loadData`, `mutate`, `newId`. |
| `static/js/planning.js` | Pure local-date helpers, deadline urgency, workload calculations, study suggestions. |
| `static/js/focus.js` | Standalone timestamp-based timer engine. |
| `static/js/focus-dialog.js` | One Focus Session dialog controller, timer rendering, task association and focus/break UI lifecycle. |
| `static/js/views.js` | Today/Planner/Courses renderers, reusable rows, disclosure, workload bars and calendar. |
| `static/js/main.js` | Startup, hash navigation, delegated actions, form handling, confirmations, dialog focus, feedback and mutation coordination. |
| `test_app.py` | Existing 19 backend tests; unchanged during redesign. |
| `tests/*.test.mjs` | Node-compatible unit tests for planning, daily workload, recommendations, persistence and focus timer; Deno 2.9.3 verified locally. |
| `tests/browser_check.py` | Existing offline Chromium regression workflow using Playwright and a mocked API. |
| `tests/focus_browser_check.mjs` | Offline Focus Sessions workflow using Deno and an installed Chrome or Edge through DevTools, with real frontend files and a mocked API. |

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

`makeStudySuggestions(a, tasks, today)` rejects completed assessments, missing estimates, zero remaining work, remaining work below five minutes or no eligible day before due date. It uses `ceil(remaining / 90)` sessions, distributes integer minutes evenly (extra minutes assigned to early sessions), and distributes dates using `floor((i+1)*days/(count+1))` days after today. Total minutes match remaining work and each session is at most 90 minutes. Titles are capped at 200 characters. Dates are before the deadline; multiple sessions may share a day. The algorithm does not subtract unfinished sessions being replaced and does not consider other courses or capacity. Review/apply remains explicit; suggestions are not saved automatically.

## 7. UI contracts

- `#today`, `#planner`, `#courses` select exclusive views; default Today. Legacy `#dashboard` maps to Today; `#workload`, `#schedule`, `#deadlines` map to Planner. Hash changes support browser history/refresh.
- Today: current local day's sessions (including completed with undo), unfinished planned duration, incomplete assessments due today/overdue, unfinished past tasks, planning recommendations and up to three upcoming deadlines. Unfinished study rows in Today, including past tasks, expose Focus; completed rows and Planner do not.
- Planner: Week default, Month retained, previous/next/Today controls, deadline and study entry labels, course colors and direct edit actions; expandable all-active workload breakdown, upcoming deadlines and future/today unfinished sessions. Weekly daily totals include all study tasks on their planned date (including completed and past tasks), not deadline entries. No eight-item truncation.
- Courses: expandable course and assessment details, active before completed and sorted by deadline, searchable title/course/name/date/priority/completion; matching courses open automatically while searching. Clearing search restores prior disclosure state. Course management and assessment counts use disclosure.
- Shared light styling, semantic labels, focus indicators, text status cues, native dialogs and confirmations. Sidebar on desktop, bottom navigation on mobile; weekly days stack on small screens, month scroll is contained. Preserve focus and accessible error messaging.

## 8. Focus Sessions (feature branch)

`focus.js` exports `FOCUS_PRESETS` (short: 25, long: 50 minutes), `BREAK_DURATION_MINUTES` (5), `formatRemainingTime(remainingMs)` and `createFocusTimer({durationMinutes, now})`. Durations must be positive whole minutes representable as safe integer milliseconds. A task's `estimatedDuration` can be passed directly; the engine does not look up tasks or enforce academic record rules.

- `start()` transitions idle to running; `pause()` captures remaining time; `resume()` starts a new deadline from paused remaining time. Invalid transitions return false. `reset(minutes?)` returns to idle, retaining the configured duration unless a valid replacement is provided.
- `getSnapshot()` returns `{status, remainingMs}`; statuses are idle, running, paused and completed. Running time is calculated from a deadline and a nondecreasing clock (default `performance.now()`); completion is detected on reads, including pause. No internal scheduled ticks or completion callbacks. Formatting rounds remaining seconds upward and clamps negative values to zero.
- `main.js` creates one `focus-dialog.js` controller for the page. An open dialog retains the selected task ID across view re-renders and rejects replacement by another task. It reads the current record before starting a new interval or completing a task; a missing or completed task cannot start another interval or trigger a save. The task title, course and estimate shown at open come from academic state, not the row markup.
- The dialog uses one 250 ms render interval only while running, refreshing the timestamp-derived snapshot on `visibilitychange` as well. Pause, completion and close clear the interval. Countdown ticks are not live announcements; status text announces meaningful state changes. Close, Escape and actual backdrop clicks require confirmation when running or paused. Reset also confirms if it would discard progress. On dismissal, focus returns to the opener, its replacement or task completion control, or the active view heading.
- A completed focus interval offers explicit task completion, a five-minute break, continuing or ending the session. A break starts only when requested. After focus or break completion, Continue studying prepares an idle focus interval with the last selected duration for the same available task; Start is explicit. No background timer remains when the dialog closes.
- Mark task complete asks for confirmation and uses the shared save-first task completion path. The dialog stays locked during the save, closes only after acknowledgement, and remains open with feedback if the save fails. A 401 includes a sign-in link. Undo remains available from the task row. Only `plannedTasks[].completed` changes; the estimate and assessment state are unaffected.
- Timer progress is in memory only. There are no schema changes, notifications, cross-device synchronization or measured study minutes. Chromium background and suspended execution were tested without sleeping the device. The default `performance.now()` clock may stop during device sleep on some browser/OS combinations.

## 9. Verification boundary

December 3 local verification: `deno test --allow-read tests/` passed 46/46 tests on Deno 2.9.3; `py -m unittest -v test_app.py` passed 19/19 on Windows (the `python` alias was unavailable). `tests/focus_browser_check.mjs` passed offline in installed Chrome and Edge; see `README.md` for the command. The existing Playwright workflow was not rerun because Playwright was unavailable. The mock browser checks are not a live Flask or production integration test, and real devices, non-Chromium browsers, assistive technology and device sleep remain unverified. The earlier 9/9 developer-confirmed production smoke checklist still describes the December 1 baseline only.

## 10. Deployment

- Public URL: https://mansourhajeer.pythonanywhere.com; public GitHub repository (developer-confirmed): https://github.com/mansourhajeer/Pace.
- PythonAnywhere free hosting, Python 3.13 virtual environment, manual WSGI configuration importing `app` as `application`; Flask 3.1.3 and Werkzeug 3.1.9 pinned in requirements.txt per deployment setup.
- WSGI setup specifies FLASK_DEBUG=0 and SYLLABUSIQ_COOKIE_SECURE=1; HTTPS confirmed by developer. Actual hosted configuration was not independently inspected.
- JSON and local secret files remain on the host; data/ and instance/ excluded from Git. Persistence after web-app reload confirmed. No database migration. Backups and multi-worker safety are not established.
- Update by pushing local changes, pulling on host, installing changed dependencies if needed and reloading the web app. Free hosting requires periodic renewal; check before grading.
