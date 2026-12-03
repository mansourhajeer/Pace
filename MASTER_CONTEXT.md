# Pace — Master Project Context

Current baseline: December 3, 2026 — Focus Sessions ready for review on `feature/focus-sessions`; the deployed December 1 baseline is unchanged.

## Identity and purpose

Pace (formerly SyllabusIQ) is a personal academic workload planner for university students, developed for SOEN 287. It helps students organize courses, manage deadlines, understand workloads and decide when to study. It complements learning management systems rather than replacing them.

**Positioning:** Moodle tells students what they need to do. Pace helps them decide when and how to do it.

**Design philosophy:** Simple on the surface. Intelligent underneath.

## Technical constraints

- Semantic HTML5, responsive CSS and vanilla JavaScript with native ES modules and dynamic DOM manipulation.
- Python Flask backend, server-side validation and JSON/file-based persistence. The course also permits Node.js, but Flask is the chosen implementation.
- Registration, login, protected routes, per-user authorization and CSRF protection must remain intact.
- Use course-appropriate techniques. Avoid new frameworks, databases, build systems or dependencies unless justified and approved.
- Provide associated form labels, keyboard-accessible controls, visible focus, understandable errors and mobile-friendly layouts.
- Preserve existing user data, configuration and backward compatibility unless a deliberate migration is approved.

## Product structure

| View | Purpose | Existing content |
|---|---|---|
| Today | Execute | Today's study sessions, Focus actions, remaining planned time, urgent deadlines, past unfinished sessions, planning recommendations and upcoming deadlines. |
| Planner | Plan | Weekly/monthly calendar, weekly daily-workload totals, deadlines, study tasks and expandable workload details. |
| Courses | Organize | Course and assessment management, search, progress and study-plan generation. |

Today is the default view. Keep the three-view navigation, progressive disclosure, course colors and shared visual language. Global Add creates deadlines or study tasks; course creation belongs in Courses. Prefer integrating new information into existing views over introducing more permanent panels or navigation destinations.

## Implemented capabilities

- Account registration, login/logout and per-user JSON persistence.
- Course and assessment CRUD, completion/undo, course-specific assessment creation and search.
- Weekly/monthly calendars, urgency indicators and manual study-task CRUD/completion.
- Estimated workload, completed/remaining/scheduled/unscheduled coverage and individual assessment progress.
- Editable study suggestions based on remaining estimated work, distributed before the deadline; replacement requires confirmation and preserves completed/unrelated tasks.
- Pace branding, responsive three-view interface and save-first frontend state management.
- On the feature branch, unfinished study tasks in Today can launch a 25-minute, 50-minute or full-task Focus Session. Students can pause, reset, take an optional five-minute break, continue studying, end the session or explicitly complete the task after an interval.

Weekly planned/done/unfinished study totals and Today planning recommendations already exist. Daily capacity and capacity warnings, cross-course workload-aware scheduling and active overdue recovery are deferred. Today already surfaces past unfinished tasks. AI syllabus extraction and dark mode are deferred.

## Architecture at a glance

- `app.py`: Flask routes, authentication, validation and atomic file replacement.
- `templates/`: application and authentication markup; `static/css/styles.css`: shared styling.
- `static/js/state.js`: authoritative academic collections and persistence; transient UI state is separate.
- `static/js/planning.js`: DOM-independent dates, workload and scheduling logic.
- `static/js/focus.js`: standalone, in-memory timestamp-based timer engine; `static/js/focus-dialog.js`: dialog, rendering, lifecycle and optional break workflow.
- `static/js/views.js`: rendering from state; `static/js/main.js`: orchestration, events and dialogs.
- `test_app.py` and `tests/`: backend and frontend verification.

Never reconstruct academic records from rendered HTML. Use the shared state and save-first mutation path; preserve existing IDs, relationships and optional fields. Workload uses integer minutes and local calendar dates. Study completion is not assessment completion. See `ARCHITECTURE.md` before changing these contracts.

## Current checkpoint and next action

Pace is deployed at https://mansourhajeer.pythonanywhere.com using PythonAnywhere; GitHub repository https://github.com/mansourhajeer/Pace is public (developer-confirmed). December 1 local backend suite: 19/19 passed; production smoke checklist: 9/9 developer-confirmed. Hosted backend output was not supplied. Historical November 30 Node tests and mocked Chromium workflow passed.

December 3: Focus Sessions are implemented and verified locally on the feature branch. Deno 2.9.3 ran 46/46 JavaScript tests; Python ran 19/19 backend tests. The new offline browser workflow passed in Chrome and Edge against the actual frontend with mocked API responses. No backend, schema or production dependency changes. See `README.md` for commands and `CHANGELOG.md` for verification scope.

Next: review the local commits and manually test on a real mobile device and with assistive technology. Merge and deploy only after review, then repeat production smoke checks. No new release was pushed or deployed. Renew hosting before grading. See `ROADMAP.md`.

## Known limitations

- Focus timers are in memory only; closing a session or reloading discards it. Background-tab timing was checked in Chromium, but `performance.now()` may stop advancing during device sleep depending on browser and OS. No cross-device timer sync, notifications, measured study time or automatic academic completion.

- Whole-document saves can conflict between tabs/devices; an unacknowledged write may require refresh to reconcile.
- Manual sessions can reference completed assessments or be scheduled on/after deadlines; backend does not enforce frontend completion cleanup.
- Plan replacement removes all unfinished linked sessions, including manual ones. Undoing assessment completion does not restore removed sessions.
- Suggestions do not account for other commitments or daily capacity. Completed study time is estimated, not measured.
- Idle overnight views may need a render/refresh; failed registration can return to the login tab.

## Development and collaboration rules

Act as a programming tutor and development assistant. Inspect the latest relevant source before editing; request updated Zed files if the baseline is missing or stale. Explain the issue, important decisions and verification steps. Prefer the smallest effective change and preserve unrelated behavior. For substantial refactors or schema changes, propose the scope and obtain approval first.

Keep planning logic independent of DOM/network code; reuse shared components and persistence paths. Check edge cases, security, accessibility and responsive behavior. Do not describe code as verified solely because it was written. Report blockers and distinguish implemented, tested, unverified and planned functionality.

Before adding a feature, ask whether it helps a student decide what, when or how to study, fits a current view, reuses existing components and supports the SOEN 287 scope without needless complexity.

## Documentation map and maintenance

Read this file first. Load additional files only when relevant:

| File | Authority / purpose |
|---|---|
| `ARCHITECTURE.md` | Current technical contracts, business rules and limitations. |
| `ROADMAP.md` | Current development priorities and acceptance criteria. |
| `CHANGELOG.md` | Historical milestones and verification records, not current instructions. |
| `README.md` | Installation, execution and testing. |
| `docs/archive/MASTER_CONTEXT_pre_consolidation.md` | Exact historical snapshot; consult only for historical detail. |

Source code is authoritative for actual behavior; investigate and report discrepancies rather than blindly following documentation. Maintain this file and architecture in place, replacing superseded information. Update the roadmap as priorities or status change; append milestones to the changelog. Do not append repeated full checkpoints here or duplicate extensive technical details. Preserve material constraints and limitations even when shortening documentation.
