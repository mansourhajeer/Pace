# Pace — Master Project Context

Current baseline: December 1, 2026 proactive planning candidate, incorporating the daily workload update on top of the November 30 redesign. Staged for local verification.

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
| Today | Execute and guide | Today's study sessions, remaining planned time, urgent deadlines, past unfinished sessions, up to three actionable planning recommendations and nearest future deadlines without duplication. |
| Planner | Plan | Weekly/monthly calendar, deadlines, study tasks, daily study totals in Week and expandable workload details. |
| Courses | Organize | Course and assessment management, search, progress and study-plan generation. |

Today is the default view. Keep the three-view navigation, progressive disclosure, course colors and shared visual language. Global Add creates deadlines or study tasks; course creation belongs in Courses. Prefer integrating new information into existing views over introducing more permanent panels or navigation destinations.

## Implemented capabilities

- Account registration, login/logout and per-user JSON persistence.
- Course and assessment CRUD, completion/undo, course-specific assessment creation and search.
- Weekly/monthly calendars, urgency indicators and manual study-task CRUD/completion.
- Estimated workload, completed/remaining/scheduled/unscheduled coverage and individual assessment progress.
- Editable study suggestions based on remaining estimated work, distributed before the deadline; replacement requires confirmation and preserves completed/unrelated tasks.
- Pace branding, responsive three-view interface and save-first frontend state management.

The staged daily workload update adds full planned, completed and unfinished estimated study minutes across courses to the weekly calendar. These totals describe stored sessions on each planned date, including past unfinished sessions and sessions on/after deadlines or for completed assessments; official deadlines themselves add no minutes.

The proactive planning candidate surfaces up to three upcoming actionable assessments on Today, hides the section if no action is needed, and exposes contextual planning actions directly in expanded courses and Planner workload details. It reuses existing coverage, assessment editing and suggestion dialogs; it does not schedule automatically. Known coverage gaps of at least five minutes rank ahead of missing estimates, then by deadline, priority and gap. Due-today/overdue items stay in Needs attention.

Daily capacity, capacity-relative workload indicators, cross-course workload-aware scheduling, insufficient-capacity warnings and active overdue recovery are **planned, not implemented**. Today already surfaces past unfinished tasks. AI syllabus extraction and dark mode are deferred.

## Architecture at a glance

- `app.py`: Flask routes, authentication, validation and atomic file replacement.
- `templates/`: application and authentication markup; `static/css/styles.css`: shared styling.
- `static/js/state.js`: authoritative academic collections and persistence; transient UI state is separate.
- `static/js/planning.js`: DOM-independent dates, workload and scheduling logic.
- `static/js/views.js`: rendering from state; `static/js/main.js`: orchestration, events and dialogs.
- `test_app.py` and `tests/`: backend and frontend verification.

Never reconstruct academic records from rendered HTML. Use the shared state and save-first mutation path; preserve existing IDs, relationships and optional fields. Workload uses integer minutes and local calendar dates. Study completion is not assessment completion. See `ARCHITECTURE.md` before changing these contracts.

## Current checkpoint and next action

Redesign implemented. The November 30 implementation recorded 12 passing Node tests and a passing offline Chromium workflow using mocked API responses, including five viewport widths (320–1440px). Syntax checks passed. The original backend and its 19-test suite were unchanged.

The developer reported passing all 12 manual core functionality checks on the working baseline (authentication, CRUD, suggestions, workload, navigation/calendar, persistence and console checks). Node.js is not installed locally; the full frontend suite has not been rerun there. The backend automated suite, account isolation/CSRF failure cases and broader accessibility checks remain unconfirmed.

The December 1 daily workload update is implemented in a separate candidate package: seven targeted Node tests passed in the assistant environment, plus offline Chromium checks using real frontend assets and mocked API (completion/undo, date and duration edits, failed save, calendar navigation, fresh mock load and five viewport widths). Flask/Werkzeug remain unavailable in that environment. No backend, persistence schema, runtime dependency or suggestion algorithm changed. The developer subsequently checked Today sessions and Planner daily totals locally using the demo dataset; full daily-update acceptance is not confirmed. The demo JSON initially failed because an extra opening brace made it invalid; correcting the syntax resolved the issue, as reported by the developer.

The proactive planning candidate is implemented separately, with 13 targeted Node tests passed (seven daily workload regressions and six recommendation tests). Offline Chromium using the actual demo dataset and mocked API passed recommendation ranking, duplicate suppression, cancellation/focus, failed-save stability, acceptance, replacement confirmation and record preservation, missing-estimate editing, empty-section suppression, Courses/Planner access and five Today viewport widths. No uncaught page errors observed. The user identified suggestion discoverability during demo rehearsal; the staged candidate addresses that usability issue. No backend, schema, runtime dependencies or scheduling algorithm changed. Live verification of this candidate is pending; no local merge is assumed.

Next: complete the live backend suite and essential stabilization checks; optionally apply the cumulative proactive planning candidate and smoke-test with the demo account. Retain the known-good baseline for the demo if any regression appears. Freeze features once local acceptance passes; capacity and workload-aware scheduling remain post-demo. See `ROADMAP.md`.

## Known limitations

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
