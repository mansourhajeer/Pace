# Pace — Development Changelog

Historical record only. Earlier implementation details and roadmaps may be superseded. Current behavior belongs in `ARCHITECTURE.md`; current priorities belong in `ROADMAP.md`. For exact historical wording, see `docs/archive/MASTER_CONTEXT_pre_consolidation.md` (unmodified pre-consolidation snapshot).

## November 29, 2026 — Frontend separation

- Separated dashboard markup, CSS and JavaScript into `templates/index.html`, `static/css/styles.css` and `static/js/main.js`; passed CSRF through a meta element and used Flask static serving. No backend/storage changes.
- Developer confirmed manual regression checks passed; no known regressions reported at that point. Individual command output was not supplied.

## November 29, 2026 — Completion and course-specific creation

- Implemented assessment completion cleanup: confirm removal of incomplete linked sessions, preserve completed/unrelated ones, undo does not recreate removed sessions; failure rollback was part of the design.
- Added course-specific `+ Assessment` and reusable preselected assessment dialog logic.
- Developer reported implementing and testing both in Zed. Exact updated source and individual automated results were not independently inspected at that checkpoint. Original DOM-based save/refresh mechanics have since been replaced.

## November 29, 2026 — Study planning usability

- Developer confirmed missing comma in grouped CSS selectors was the cause of incorrect Suggest Study Plan styling and that the fix resolved it.
- Proposed replacement on plan acceptance, confirmation, preservation of completed/unrelated sessions, responsive Today's Focus actions and Apply Study Plan dialog wording. Replacement and responsive changes were not independently verified or explicitly confirmed at this checkpoint.
- Proposed remaining-workload and completed-assessment safeguards, then workload-aware scheduling. Earlier suggestion behavior used full workload; this is superseded by the November 30 updates.

## November 30, 2026 — Workload visualization and safeguards

- Developer implemented remaining-workload suggestions and completed-assessment guards; installed workload overview/progress updates and confirmed intended behavior. Updated workload files were inspected at that time. No storage/backend change.
- Added/reused completed, remaining, scheduled and unscheduled calculations; excluded missing estimates from aggregate totals, capped coverage, used integer minutes and distinguished study progress from assessment completion.
- Plan replacement retained completed/unrelated sessions; duplicate replacement logic removed; manual duration inputs supported one-minute increments with five-minute minimum.
- Prior update reported JS syntax and workload checks (missing estimates, excess completed/scheduled time, unrelated sessions, invalid scheduling dates). Flask tests blocked by missing Werkzeug; no independent browser testing then. Developer confirmation was feature-level, not exhaustive test evidence.
- The proposed standalone weekly chart and previous feature order are now superseded by the integrated Planner approach in `ROADMAP.md`.

## November 30, 2026 — Pace redesign and rebrand

- Renamed user-facing SyllabusIQ to Pace, with shared wordmark and three exclusive views: Today, Planner, Courses. Added hash navigation, responsive sidebar/bottom navigation, progressive disclosure and consistent auth styling.
- Refactored frontend into native modules `state.js`, `planning.js`, `views.js`, `main.js`; removed DOM-as-database approach. Save-first full-document mutations, failed-load lockout, save serialization, user feedback and retention of form input on failed saves.
- Preserved backend and original 19-test suite byte-for-byte, legacy environment variables, record schema, old IDs, existing fields, and existing academic business rules. No new application dependencies or academic planning features.
- Search matches meaningful fields; upcoming lists sorted and Planner task list no longer capped at eight. Dates calculated when needed; fractional-hour estimates round to integer minutes; generated session titles capped at server limit.
- Historical verification: 12 Node tests passed (six planning, six state); JS syntax and Python parsing passed. Offline Chromium regression passed using actual templates/CSS/modules with mocked API and module data URLs. Covered Today completion, calendar modes/navigation, workload disclosure, course search/preselection/rename/deletion restriction, failed saves, suggestion cancellation/acceptance/replacement, assessment cleanup/undo, manual task CRUD, fresh mock reload, deletion, navigation history, auth tab state, failed-load lockout and overflow at 320/375/768/1024/1440px. No uncaught browser page errors in that workflow.
- Verification gaps: Flask/Werkzeug missing; local HTTP navigation blocked by administrator policy. Actual Flask suite, live auth, static serving and file persistence not independently tested. Full accessibility and cross-browser checks pending. The mock browser test is not a substitute for live integration.
- Deferred limitations: multi-client whole-document conflicts, ambiguous lost responses, manual tasks on/after deadlines or for completed assessments, no task origin marker, no server-side completion cleanup invariant, no capacity-aware scheduler, idle overnight refresh, failed registration tab selection. See current technical reference for details.

## Documentation consolidation — following the redesign

- Replaced append-based master context with concise current-state guidance; separated technical contracts, development roadmap, changelog and setup/test instructions.
- Archived the exact pre-consolidation master context to retain historical proposals, implementation rationale and previous verification caveats.
- Adopted revised roadmap: stabilization first, then daily aggregation/capacity/integrated indicators, intelligent scheduling/warnings, adaptive recovery and final preparation. Optional AI/dark mode remain deferred.
- Compared documentation to the supplied redesigned source. Documentation-only change; no application code, data schema, backend settings or runtime dependencies changed. No live test run or new verification claim is made by this milestone.

## December 1, 2026 — Daily workload awareness (staged candidate)

- Developer reported passing the 12 manual core checks on the November 30 working baseline; local Node is unavailable. Backend automated suite and broader stabilization remain unconfirmed.
- Added pure `getDailyWorkloads` aggregation and Week-only daily totals (planned, done, unfinished) with compact text styling. Count full session durations on planned dates, including past and after-deadline sessions and sessions linked to completed assessments. Deadlines add no minutes. No arbitrary capacity threshold, extra chart, storage/schema change, new runtime dependency or suggestion algorithm change.
- Seven targeted Node tests passed in the assistant environment (Toronto timezone); syntax checks passed for both changed JS modules. Offline Chromium using actual application markup, modules and CSS with mocked API passed daily totals, completion/undo, failed-save retention, period navigation, Week/Month switching, date/duration edit, fresh mock load and overflow/clipping checks at 320/375/768/1024/1440px. No uncaught page errors in the final workflow. HTTP navigation was blocked, so the offline check used injected markup and data-URL modules. No live Flask verification (Flask/Werkzeug unavailable) or full frontend suite rerun (prior test files not supplied).
- Packaged as a separate, reversible candidate, not merged into the developer's local project. Apply only after stabilization checks, and repeat local manual acceptance before demo. Capacity preferences, capacity-relative status and workload-aware scheduling remain planned.


## December 1, 2026 — Proactive study-plan discoverability (staged)

- During demo rehearsal the developer reported that the MATH 204 suggestion action was difficult to find. Demo data initially failed to load because of an extra opening JSON brace; corrected syntax resolved the error. Developer checked Today sessions and Planner daily totals, not the entire daily update acceptance suite.
- Added pure contextual action eligibility and a ranked, maximum-three recommendation queue on Today. Known unscheduled gaps of at least five minutes rank ahead of missing estimates, then by due date, priority, gap and ID. Hide the section when empty, avoid repeating highlighted deadlines in Coming up, and retain due-today/overdue work in Needs attention. No fixed capacity labels or arbitrary date horizon.
- Moved eligible planning actions outside collapsed Assessment details in Courses and exposed them in Planner's expandable workload breakdown. Reused existing dialogs and replacement confirmation, preserving completed and unrelated sessions. No changes to app.py, state.js, main.js, templates, scheduling algorithm, storage or runtime dependencies.
- Verification in assistant environment: 13/13 targeted Node tests (seven daily totals, six recommendations); syntax checks passed. Offline Chromium used actual template/modules/CSS with mocked API and original demo data dated December 1. Passed ranking and de-duplication, cancellation/focus, failed-save stability, plan acceptance, revision confirmation dismissal/acceptance, preserved records, missing-estimate edit, hidden empty section, course and Planner access, daily totals still present, and no overflow at 320/375/768/1024/1440px on Today. No uncaught page errors.
- Pending: live Flask integration, full backend suite, original frontend test suite, local candidate acceptance and broader cross-browser/accessibility checks. Node is not installed in the developer's environment; no runtime Node requirement. Candidate is cumulative with the previous daily totals patch and has not been merged into the local project.
