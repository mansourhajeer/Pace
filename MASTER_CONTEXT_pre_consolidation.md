# Pace — Master Project Context

## 1. Project Identity

**Pace (formerly SyllabusIQ).** The project was renamed during the November 30 UI/UX redesign.

**Design philosophy:** Simple on the surface. Intelligent underneath.

Pace is a personal academic workload planner designed for university students.

Its purpose is to help students organize academic responsibilities across multiple courses, manage deadlines, understand upcoming workloads, and plan their study schedules.

Pace complements existing learning management systems such as Moodle. It does NOT aim to replace them.

**Core positioning:**

"Moodle tells students what they need to do. Pace helps them decide when and how to do it."

## 2. Project Features and Scope

### Core Features

1. **Dashboard:** Daily tasks, upcoming deadlines, and workload summaries.
2. **Course Management:** Add, organize, and view courses.
3. **Assessment Management:** Create, edit, delete, and complete assessments.
4. **Workload Calendar:** Display assessment deadlines across courses.
5. **Workload Indicators:** Identify particularly busy weeks and approaching deadlines.
6. **Study Planning:** Help students organize their work and determine when to begin assignments.

### Optional Future Features

- AI-assisted extraction of assessment information from uploaded course outlines.
- Suggested study start dates based on deadlines and estimated workload.
- More advanced workload predictions and recommendations.

Optional features should only be implemented after the core application is functional.

## 3. Technical Constraints

This project is being developed for SOEN 287.

- **Frontend:** Semantic HTML5, responsive CSS, and JavaScript. Prefer vanilla JavaScript.
- **Client-side functionality:** Dynamic DOM manipulation and user-friendly error handling.
- **Backend:** Node.js (Chapters 6–7) or Python Flask (Chapter 9), following course requirements.
- **Data storage:** JSON files or other file-based storage, with server-side validation.
- **Authentication:** Registration, login, protected routes, and per-user authorization checks.
- **Accessibility:** Forms must have properly associated labels.
- **Responsiveness:** The application must work on mobile screens.

Prefer technologies, programming techniques, and implementation approaches consistent with SOEN 287 course material.

Do not introduce additional frameworks, databases, or dependencies without first considering whether they are necessary and appropriate for the course.

## 4. Development Philosophy

- Prioritize a functional application over unnecessary complexity.
- Maintain a clear distinction between Pace and existing learning management systems.
- Avoid duplicating Moodle functionality.
- Preserve existing code and architecture whenever possible.
- Explain code changes so the student understands their purpose and implementation.
- Prefer targeted modifications over complete file rewrites.
- Identify potential bugs, security issues, and edge cases.
- Avoid implementing optional AI features until the core application works.
- Explain how to test newly implemented functionality.
- Do not assume a feature works merely because its code has been written.

## 5. Development Roadmap

For current implementation status and immediate priorities, use the latest dated checkpoint at the end of this document.

The following four phases represent the intended development sequence. Adjust priorities according to actual progress and remaining time.

**Phase 1 — Frontend Foundation**
- Complete the dashboard and navigation.
- Implement course and assessment management interfaces.
- Implement search, filtering, and task completion.
- Ensure responsive layouts.

**Phase 2 — Planner Functionality**
- Implement a weekly calendar.
- Display deadlines across courses.
- Add priority and urgency indicators.
- Calculate upcoming workload.
- Identify particularly busy weeks.

**Phase 3 — Backend Development**
- Set up the backend.
- Implement server routes.
- Implement JSON-based data persistence.
- Implement registration and login.
- Protect user data with authorization checks.
- Validate incoming data on the server.

**Phase 4 — Integration and Testing**
- Connect frontend functionality to backend routes.
- Test data creation, editing, retrieval, and deletion.
- Test authentication and authorization.
- Test error handling and invalid inputs.
- Verify mobile responsiveness.
- Prepare the final demonstration.

## 6. Collaboration Instructions

Act as a programming tutor and development assistant.

Before modifying existing code:
- Understand its current structure.
- Inspect relevant files and functions.
- Identify how the proposed change affects existing functionality.

When debugging:
- Understand the observed behavior before proposing a fix.
- Do not assume the cause without examining relevant code.
- Prefer the smallest effective correction.
- Explain why the issue occurred.
- Provide clear steps to verify the fix.

When implementing features:
- Explain important technical decisions.
- Maintain existing naming conventions and architecture.
- Avoid changing unrelated functionality.
- Provide complete replacement functions or clearly identified code sections when appropriate.

Always distinguish between:
- Features already implemented and verified.
- Features currently being developed.
- Features that are planned but not implemented.

If information about the current implementation is missing, consult the project's current status documentation or ask for the relevant source code rather than making assumptions.


## Development checkpoint — November 29, 2026

### Frontend architecture refactoring

Successfully separated the dashboard's HTML, CSS and JavaScript into independent files.

- `templates/index.html`: HTML structure and Flask template expressions.
- `static/css/styles.css`: Dashboard styling and responsive design.
- `static/js/main.js`: Client-side application logic and DOM manipulation.
- CSRF token is passed through an HTML meta element and retrieved by JavaScript.
- Flask's default static file serving is used.
- Backend architecture and JSON persistence remain unchanged.

### Verification

- All manual regression checks passed, as confirmed by the developer.
- No known regressions reported.
- Existing application functionality preserved.

### Subsequent development

Both usability improvements listed in the following checkpoint have now been implemented and tested successfully.

### Development guidelines

- Maintain separation of HTML, CSS and JavaScript.
- Inspect only relevant source files and sections when possible.
- Prefer targeted modifications over full-file rewrites.
- Avoid unrelated refactoring during feature implementation.


## Development checkpoint — November 29, 2026 (usability improvements completed)

### Current status

Both usability improvements were implemented manually in Zed. The developer confirms that the tests passed. The previous frontend refactoring remains verified. Updated application source files have not been independently inspected in this session.

### Improvement 1 — Assessment completion and dependent study sessions

**Status:** Completed; tests passed as reported by the developer.

- Modify the assessment completion handler in `static/js/main.js`.
- When completing an assessment, remove only its incomplete linked planned tasks (`assessmentId` matches and `completed` is false).
- Preserve completed study sessions and all tasks belonging to other assessments.
- UX design: ask for confirmation before removing unfinished sessions; cancellation leaves state unchanged.
- Undo reopens the assessment but does not recreate removed sessions. Explain this in the confirmation.
- Persist assessment and planned-task changes together through the existing `saveUserData()` function.
- Failure-handling design: restore the previous task list and assessment completion state if saving fails, and notify the user.
- Refresh summary, deadlines, filters, calendar and upcoming study tasks.

### Improvement 2 — Course-specific assessment creation

**Status:** Completed; tests passed as reported by the developer.

- Add a `+ Assessment` button to each dynamically rendered course card in `renderCourses()`.
- Use the existing delegated course click handler with a new `add-assessment` action and the course code.
- Extract reusable `openAssessmentDialog(selectedCode = "")` logic to reset form mode, populate course options, clear messages, open the existing dialog and focus the title field.
- Preselect the originating course while allowing the user to change it.
- Reuse the same dialog helper for the existing calendar assessment creation entry point.
- In `static/css/styles.css`, allow course actions to wrap and style the new button as a full-width primary action.
- No HTML or backend changes are required for the planned changes.

### Verification status

- Both usability improvements: implemented and tests passed, as confirmed by the developer.
- Individual test results and command output were not supplied; automated backend tests, JavaScript syntax checks and specific edge cases are not independently confirmed.
- Refresh the project source files with the latest Zed versions before further implementation.

### Known limitations and deferred considerations

- Existing flows may still allow study sessions to be created for completed assessments; preventing this is outside the current targeted changes.
- The backend validates assessment references but does not enforce the completion/task cleanup invariant.
- Concurrent whole-document saves remain a potential consistency issue; the rollback design is not a complete concurrency solution.
- The detailed implementation design above reflects the prior guidance; exact code and individual behaviors should be checked against the latest source files if needed.

### Next priority

Proceed with incremental feature development. Both usability improvements are complete and their tests passed according to the developer. Continue using the existing Flask, JSON persistence and vanilla JavaScript architecture.

## Development checkpoint — November 29, 2026 (study planning usability and next roadmap)

Historical checkpoint: superseded for current feature status and priorities by the November 30 checkpoint below.

### Recent usability changes

- Style the Suggest Study Plan button as a blue primary action, with consistent padding, rounded corners and hover styling.
- The developer confirmed that adding a missing comma to the grouped `.edit-button, .delete-button, .suggest-plan-button` CSS selectors resolved the sharp edges and missing shared font weight. No further selector refactoring is necessary.
- Study plan replacement design: replace unfinished linked tasks only when the user accepts a new plan, not when opening the suggestion dialog. Preserve completed sessions and tasks for other assessments; cancellation leaves existing tasks unchanged. Confirm replacement and restore previous state if persistence fails.
- Responsive Today's Focus design: allow task cards and action groups to wrap, give task titles adequate horizontal space, and move actions onto a separate row on narrower screens. The proposed 1050px breakpoint is adjustable after testing.
- Update the study plan dialog to explain replacement behavior and label the acceptance action `Apply Study Plan`.

### Verification and limitations

- Button styling fix is confirmed by the developer. The latest edited CSS has not been independently inspected.
- Plan replacement and responsive layout changes were discussed and code changes proposed; their implementation and regression test results are not independently verified or explicitly confirmed by the developer.
- Existing planned tasks have no manual/generated origin marker. The proposed replacement logic therefore also removes unfinished manually created tasks linked to the same assessment. Revisit this distinction if manual tasks should be preserved.
- The current suggestion algorithm uses the full estimated workload, even when some linked sessions are completed.
- Refresh source files from Zed before further implementation. Test replacement, cancellation, preservation of completed and unrelated tasks, persistence after refresh, and responsive layouts at desktop and mobile widths.

### Updated development roadmap

This roadmap supplements the original development phases in Section 5 and reflects the current stage of the application. The following enhancements are proposed, not implemented.

1. **Core functionality:** Authentication, courses, assessments, persistence, dashboard and calendar are implemented.
2. **Usability improvements:** Earlier assessment completion and course-specific creation changes were developer-tested; recent button styling is confirmed, while replacement and responsive behavior require verification.
3. **Intelligent study planning (next priority):** Remaining workload calculation, completed-assessment safeguards, workload-aware scheduling and daily study limits.
4. **Dashboard improvements:** Assessment progress indicators, workload visualization and overdue study session management.
5. **Final project preparation:** Regression testing, accessibility, security, documentation and demonstration.

### Immediate next implementation — Remaining workload and completed-assessment safeguards

Inspect `makeStudySuggestions()` and `openStudyPlan()` in `static/js/main.js` before making changes.

- Calculate remaining workload as the assessment's estimated duration minus the sum of durations of completed linked study sessions, clamped to zero. Use consistent minute units.
- Generate suggestions only for the remaining workload, using approximately 90-minute sessions and ensuring their total duration matches the remaining estimate where supported by validation.
- Do not subtract unfinished sessions that will be replaced by the new plan.
- Handle zero remaining workload with an informative message instead of generating unnecessary sessions. Account for the backend's minimum task duration of five minutes.
- Prevent study plan generation for completed assessments, including through alternate UI entry points. Consider whether manual study task creation should enforce the same rule.
- Preserve existing plan review, cancellation, persistence and rollback behavior.
- Prefer targeted JavaScript changes; no new dependencies or backend changes are anticipated for this first increment, subject to source inspection.
- Test no completed sessions, partially completed workload, fully completed workload, completed duration exceeding the estimate, completed assessments, unrelated sessions and persistence after regeneration.

### Subsequent implementation — Workload-aware scheduling

- Inspect existing planned tasks across courses and calculate scheduled workload per eligible day before the assessment deadline.
- Exclude unfinished sessions that would be replaced when evaluating available capacity.
- Prefer days with lighter workloads rather than distributing sessions without considering existing commitments.
- Introduce a configurable daily study limit later; define how to communicate insufficient capacity without silently dropping work or scheduling beyond the deadline.
- Keep suggestions editable and subject to user acceptance. Maintain the existing Flask, JSON and vanilla JavaScript architecture.

### Deferred feature priorities

- High: assessment progress bars and daily study limit preferences.
- Medium: overdue session rescheduling and calendar weekly view.
- Low: dark mode.
- Optional: AI-assisted syllabus extraction, only after the core planner is reliable.

The guiding objective remains to differentiate Pace from Moodle by helping students decide when and how to complete academic work, not merely displaying deadlines.


## Development checkpoint — November 30, 2026 (workload visualization completed)

### Current status and verification

The developer implemented the remaining-workload and study-plan safeguards, then installed the workload update to `templates/index.html`, `static/css/styles.css` and `static/js/main.js`. The developer confirmed that everything works as intended. The updated workload files were inspected when preparing this checkpoint. No backend or storage changes were required.

The following features are implemented and developer-verified at the feature level:
- Remaining workload calculation and completed-assessment safeguards for suggested plans.
- Replacement of unfinished linked study sessions on plan acceptance, preserving completed and unrelated sessions.
- Dashboard Workload Overview and individual assessment progress indicators.
- Removal of duplicate plan replacement logic and support for one-minute increments in the manual study duration input (minimum five minutes).

The prior update reported JavaScript syntax and workload calculation checks passing, including missing estimates, excess completed/scheduled time, unrelated sessions and invalid scheduling dates. Flask tests were blocked in the assistant environment by missing Werkzeug; independent browser testing was not performed. The developer's confirmation does not establish individual automated test results or exhaustive edge-case coverage. No new tests were run for this documentation update.

### Implemented workload logic

All calculations use integer minutes and existing assessment/planned-task records. No separate workload data is persisted.

- `getCompletedWorkload(assessmentId)`: sum estimated durations of completed linked study sessions.
- `getRemainingWorkload(assessment)`: estimated workload minus completed workload, clamped to zero.
- `getScheduledWorkload(assessment)`: sum unfinished linked sessions dated today or later and strictly before the assessment deadline; return zero for completed assessments.
- `getWorkloadSummary(assessment)`: return estimated, completed, remaining, scheduled and unscheduled minutes; return null for missing estimates. Cap displayed completed time at the estimate and scheduled coverage at remaining workload. Unscheduled equals remaining minus scheduled.
- `formatWorkload(minutes)` and `createWorkloadBar(summary)`: reusable readable durations and stacked progress bars with textual legends.
- `renderWorkloadOverview()`: update dashboard totals, deadline-sorted active assessment breakdown and individual assessment cards. Called from `renderCalendar()` so existing mutation and load paths refresh the visualizer.

The overview aggregates active assessments with estimates only. Missing estimates are explicitly identified and excluded from totals. Completed assessments are excluded from the overview and display a completion message on their cards. Green represents completed study, blue scheduled coverage, and amber unscheduled work. Study progress does not automatically mark an assessment complete. Completed study time represents estimated session durations, not measured time.

### Current study suggestion behavior

`makeStudySuggestions()` rejects completed assessments, missing estimates, zero remaining workload, remaining workload below five minutes, and deadlines with no eligible study days. It divides remaining workload into balanced sessions of at most 90 minutes, with integer durations summing to the remaining estimate, and distributes them before the deadline. It does not yet consider workload from other assessments or daily capacity.

Plan acceptance validates selected sessions, confirms replacement of unfinished linked tasks, preserves completed and unrelated tasks, and restores the previous task list if persistence fails. Suggestions remain editable before acceptance.

### Current roadmap (authoritative)

1. Remaining workload calculation — complete.
2. Completed-assessment safeguards for suggested plans — complete.
3. Study plan replacement — complete.
4. Workload Overview — complete.
5. Individual assessment progress bars — complete.
6. Weekly workload visualizer — next priority, not implemented.
7. Configurable daily study capacity — planned.
8. Workload-aware scheduling algorithm — planned.
9. Insufficient capacity warnings — planned.
10. Overdue study task management — planned.
11. Final regression testing, accessibility, security, documentation and demonstration — ongoing/final preparation.

### Next implementation — Weekly workload visualizer

Proposed design (not yet implemented or finalized): place a seven-day workload chart below the Workload Overview, using stacked bars in existing course colours. Show daily planned study duration, total planned workload, daily average and busiest day. Refresh when study plans change. A proposed daily study target of three hours, adjustable by the student, would provide an over-capacity indicator; persistence and the precise target controls remain to be decided.

Before implementing, inspect the latest Zed source files and define the seven-day window and treatment of completed sessions explicitly. Unlike capped assessment coverage, the daily workload chart should reflect full durations of sessions included in its defined scope. Provide textual equivalents for chart information and preserve responsive layouts. Prefer vanilla JavaScript and CSS without a charting dependency.

After visualization, implement configurable capacity and workload-aware scheduling: evaluate existing daily commitments across courses, exclude unfinished sessions being replaced, prefer lighter eligible days, respect deadlines and communicate insufficient capacity rather than silently dropping work. Preserve editable suggestions, confirmation and rollback behavior.

### Known limitations and deferred considerations

- Manual study task creation may still allow completed assessments or dates on/after deadlines; suggested-plan safeguards do not establish a universal backend invariant.
- No manual/generated task origin marker exists; replacement removes all unfinished linked tasks, including manually created ones.
- Past unfinished sessions do not count toward scheduled coverage; dedicated overdue management remains planned.
- `localToday` is calculated at page load; an overnight open page may require refreshing.
- The existing scheduler can place multiple sessions on the same day without checking capacity.
- Backend completion/task cleanup enforcement and concurrent whole-document saves remain deferred concerns.
- Keep optional AI extraction and dark mode deferred until the core planner is reliable.

Use the latest verified workload update as the baseline, not the older source snapshots. Refresh project uploads from Zed before subsequent code changes. Maintain the original SOEN 287 constraints and the guiding distinction from Moodle.


## Development checkpoint — November 30, 2026 (Pace redesign and rebrand)

### Status

The approved three-view redesign and frontend architectural refactor have been implemented in a separate source package. The user approved the design with the additional request to rename SyllabusIQ to Pace. The original supplied source files were not overwritten. JavaScript unit checks and an offline Chromium regression workflow passed; live Flask integration remains unverified. This checkpoint supersedes earlier frontend architecture descriptions and next-priority instructions, while retaining the project history.

### Product and information architecture

- **Pace** is the current product name. The dashboard, authentication page, browser titles, and master context use Pace branding. The wordmark uses a small blue period as a visual accent.
- Guiding philosophy: **Simple on the surface. Intelligent underneath.**
- **Today:** today's actual study sessions and remaining planned duration, immediate/overdue assessments, unfinished past study sessions, and a three-deadline preview. Completed sessions for today remain reversible.
- **Planner:** weekly calendar by default, monthly mode retained, previous/next/Today controls, editable deadlines and study sessions, workload coverage across all active estimated assessments, and expandable workload breakdown, deadline list and upcoming study tasks.
- **Courses:** expandable courses and assessment details, course-specific assessment creation, assessment search, course management, completion/undo, study-plan generation, individual workload bars and expandable assessment counts. All assessments remain accessible, including completed ones.
- Global Add continues to distinguish assessment deadlines and study tasks. Course creation is available in Courses. Authentication forms retain their existing route, field names, and CSRF contracts.
- Hash-based navigation uses `#today`, `#planner`, and `#courses`; legacy dashboard, workload, schedule and deadlines hashes resolve to their corresponding new view. No new Flask routes are required.
- Native dialogs, semantic sections, visible focus indicators, textual urgency indicators and labeled controls are retained. Desktop uses a compact sidebar; mobile uses three bottom navigation destinations. The calendar wraps on intermediate widths, stacks days on small screens, and contains horizontal scrolling in month mode.

### Frontend architecture

- `templates/index.html`: shared application shell and five native dialogs.
- `templates/auth.html`: authentication UI with shared Pace stylesheet and corrected `aria-current="page"` tab state.
- `static/css/styles.css`: shared design tokens, controls, disclosure patterns, layouts, calendar, dialogs and authentication styles.
- `static/js/state.js`: authoritative `courses`, `assessments` and `plannedTasks` collections; separate temporary UI state; API requests, lookup and save-first snapshot mutation.
- `static/js/planning.js`: DOM-independent local-date helpers, workload calculation and the existing study suggestion algorithm.
- `static/js/views.js`: render the active view and reusable assessment/session/workload components from state. Calendar navigation replaces only the calendar. No data is read back from rendered assessment cards for saving.
- `static/js/main.js`: initialization, navigation, delegated record-ID actions, forms, confirmation prompts, dialog focus and feedback.
- Native ES modules, no frontend build system or runtime dependencies added. `app.py` and `test_app.py` are byte-identical to the supplied versions. The legacy `SYLLABUSIQ_SECRET_KEY` and `SYLLABUSIQ_COOKIE_SECURE` environment variables, Python test class name and backend docstring remain for compatibility/unchanged backend scope. No storage migration is required.

### Behavioral and reliability decisions

- Every mutation prepares a candidate copy of all three academic collections, sends the existing CSRF-protected PUT, and installs the acknowledged server document only on success. Controls are locked while a save is in flight, and writes are blocked until loading succeeds. Failed saves retain committed state and form input. Errors appear in the relevant form or shared status area.
- Existing completion cleanup, plan replacement confirmation, course deletion restrictions, course-code propagation, assessment deletion cascade, integer-minute workload semantics and suggested session distribution are retained. Existing integer and string planned-task IDs are accepted without converting stored IDs. New IDs are unique prefixed strings. Existing unknown record properties and omitted workload fields are preserved on unrelated saves.
- Search matches meaningful assessment fields, not action button text. Upcoming deadlines are sorted; Planner's upcoming study list is no longer limited to eight entries. Local dates are calculated when needed rather than frozen at page load, although an overnight idle tab still requires a render to refresh visible content.
- Existing form length limits are retained for new records; existing longer valid records can be edited. Workload estimate input accepts fractional hours and rounds to integer minutes so existing non-quarter-hour estimates remain editable. Suggested dates are limited strictly before the deadline, and long generated session titles are capped at the backend limit. No new academic feature or persisted preference was added.

### Verification performed

- 12 Node.js tests passed (`node --test tests/*.test.mjs`): six planning/date/workload tests and six state/persistence tests using mocked fetch.
- Offline Chromium/Playwright integration check passed (`python tests/browser_check.py`): actual template markup, CSS and module source loaded without a server, API mocked in memory. Covered Today task completion/reopening, weekly/monthly calendar and period controls, workload disclosure, course search and preselected creation, failed-save retention, course rename propagation and deletion restriction, suggested plan cancellation/acceptance and replacement, assessment completion cleanup/undo, manual task CRUD and fresh initialization from mock persisted data, assessment/course deletion, navigation history, auth tab state, failed-load lockout, and page-level overflow at 320/375/768/1024/1440px. No uncaught browser page errors in that workflow.
- JavaScript syntax checks passed; Python sources parsed. The original backend and original 19-test suite were preserved unchanged. The backend test command could not import Werkzeug; Flask is also unavailable in this environment. Live HTTP/static module serving, real authentication and actual file persistence have not been independently run. Chromium HTTP navigation was blocked by administrator policy, so the offline test used in-memory fetch and module data URLs. This does not replace live integration testing or a manual accessibility audit.
- Additional tests in `tests/` are test-only tooling, not application dependencies. The browser check requires Playwright, Jinja2 and a local Chromium executable; configure `CHROMIUM_PATH` as needed.

### Known limitations and next priority

- Complete the live Flask regression suite and manual end-to-end tests in the existing local environment before considering the redesign fully verified. Check keyboard navigation, dialog focus, actual authentication and session expiry, and Safari/Firefox/mobile browser rendering. No exhaustive accessibility or cross-browser certification is claimed.
- Manual tasks can still reference completed assessments or dates on/after deadlines. No task-origin field exists; replacing plans still removes all unfinished linked tasks, including manually added ones. Existing daily capacity and cross-course workload-aware scheduling limitations remain.
- Whole-document saves across tabs/devices can still conflict. If a response is lost after a server write, refresh to reconcile before retrying. No server concurrency or authentication redesign was included. Failed registration can still return to the login tab because the server supplies no registration mode.
- Copy the replacement files into the existing project directory; preserve `data/`, `instance/`, local environment variables and other unprovided project files. The archive contains source and tests, not live account data or secret keys.
- Once live integration has been verified, resume the previous roadmap with the weekly workload visualizer, then configurable daily capacity, workload-aware suggestions, capacity warnings and overdue management. AI extraction and dark mode remain deferred.
