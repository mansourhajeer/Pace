# Pace — Development Roadmap

Current proposed sequence following the approved Pace redesign and subsequent roadmap discussion. The documentation consolidation adopts this sequence as the working plan; implementation details for new features remain subject to review. No new feature is implemented by this document. Supersedes prior dashboard-centric roadmaps.

## Guiding direction

Simple on the surface. Intelligent underneath. Prioritize better academic planning over more screens, panels or statistics. Today supports execution, Planner supports scheduling and Courses supports organization. Preserve SOEN 287 scope and the existing stack. Each increment must include regression checks and documented verification.

## Phase 1 — Core application (implemented)

Authentication, per-user persistence, course/assessment CRUD, deadlines and calendars, manual study tasks, remaining workload calculation, completed-assessment suggestion safeguards, plan replacement, workload overview and assessment progress. Pre-redesign verification history is in `CHANGELOG.md`.

## Phase 2 — Pace redesign (implemented; live smoke verification complete)

Rebrand, exclusive Today/Planner/Courses views, shared responsive styling, four native JavaScript modules and save-first state management. Offline automated verification and live production smoke checks recorded.

## Phase 3 — Stabilization (essential checks passed; broader checks deferred)

- Run `python -m unittest -v test_app.py` in the existing Flask environment and `node --test tests/*.test.mjs` or `deno test --allow-read tests/` (Deno 2.9.3 verified locally).
- Exercise actual registration/login/logout, account isolation, CSRF, session expiry, protected routes, existing records, persistence after refresh, failed loads and failed saves.
- Verify course rename/deletion constraints, assessment deletion cascade, completion/undo/cancellation, manual task CRUD, suggestion acceptance/replacement and workload boundary cases.
- Verify hash navigation, history, search, disclosures, keyboard navigation, focus restoration, dialog Escape, error feedback, readable text and responsive widths. Check real mobile and other browsers where available.
- Fix regressions with targeted changes and record actual results. Do not claim exhaustive verification from mocked tests.

**Exit gate:** live backend suite and essential end-to-end workflows pass, remaining limitations are documented, and no blocking regressions remain. Do not add planning features before this gate.

### December 1 checkpoint — Deployment and readiness

Deployment complete: https://mansourhajeer.pythonanywhere.com. Local backend 19/19 and production smoke checklist 9/9 developer-confirmed. Historical Node 12/12; fresh Node run and broader stabilization checks above remain unverified. Developer accepted current baseline for submission preparation; exhaustive exit gate not claimed. At that checkpoint the immediate priority was readiness evaluation and documentation. Renew hosting before grading. December 3: developer explicitly resumed development for Focus Sessions only; broader planning phases remain deferred pending source reconciliation and prioritization.

## Current increment — Focus Sessions (active, before further planning phases)

Integrate a Pomodoro-style study tool into Today without a fourth navigation destination or backend/schema changes. Work on `feature/focus-sessions`; keep the deployed baseline stable.

- [x] Create feature branch.
- [x] Implement standalone timer engine and permanent tests. Developer-reported Deno 2.9.3 results: 21 timer tests and 25 existing tests passed (46/46).
- [ ] Commit and push timer increment with documentation.
- [ ] Build responsive, keyboard-accessible Focus Session dialog with 25/50-minute and task-duration options, countdown, pause/resume/reset and clear completion state.
- [ ] Connect unfinished study tasks; require explicit confirmation to mark a task complete through the existing save-first mutation path. Never automatically complete an assessment or count timer minutes as measured workload.
- [ ] Add optional five-minute breaks and continue-studying flow.
- [ ] Verify browser timing, dialog lifecycle, background behavior, device sleep limitations, save failures, accessibility, mobile layout and existing regressions.
- [ ] Update documentation, merge after review and deploy; repeat live smoke checks.

Initial scope excludes persisted timers, cross-device synchronization, notifications, measured-time analytics and custom preferences. Refresh loses the active timer. No browser integration or deployment is claimed yet.

## Phase 4 — Workload awareness (P1; deferred pending source reconciliation)

The local repository contains daily-workload and planning-recommendation test files that passed in the December 3 suite. Their presence alone does not establish which planning features are implemented; inspect latest source before revising the following acceptance criteria.

### 4A. Daily workload calculations

Build reusable DOM-independent daily aggregation in `planning.js`. Distinguish total planned study duration from unfinished upcoming commitments and capped assessment coverage. Count full durations within the chosen scope, not capped estimates. Define treatment of completed sessions, past dates, dates on/after deadlines, completed assessments and week boundaries explicitly before implementation. Official deadlines do not themselves consume scheduled study minutes.

**Acceptance:** tests for multiple courses, empty days, mixed completed/incomplete sessions, date boundaries and durations beyond assessment estimates; existing coverage formulas remain unchanged.

### 4B. Configurable daily study capacity

Introduce a simple student preference, naturally accessible from Planner. Three hours per day was an illustrative target, not a finalized default or range. Decide units, permitted values, defaults and whether zero capacity is allowed. Prefer a small, consistent preference interface. Define per-user persistence and validation before coding: the existing server rejects unsupported top-level fields, so adding a saved preference requires an explicit compatible contract change (or another agreed storage approach). Preserve older user files.

**Acceptance:** preference is validated, consistently applied, and survives refresh if persisted; existing users and account isolation remain safe; backend and frontend tests cover defaults and invalid values.

### 4C. Integrated weekly workload indicators

Enhance Planner's existing week calendar with daily planned time and capacity status using text and compact visual indicators. No permanent duplicate seven-day chart by default. A detailed disclosure can be considered if evidence of user need emerges. Keep mobile day stacks and month scrolling functional. The previous separate chart, daily average and busiest-day summary are historical proposals, not requirements.

**Acceptance:** selected week drives indicators, changes refresh them, overloaded/at-limit/available states are understandable without color, and no horizontal page overflow or new navigation destination appears.

## Phase 5 — Intelligent study planning (P1)

### 5A. Workload-aware scheduling

Upgrade `makeStudySuggestions` using remaining workload, eligible local dates before the deadline, existing commitments across courses and daily capacity. Exclude unfinished linked sessions that would be replaced from competing commitments. Preserve completed sessions and unrelated records. Decide how completed work contributes to today's capacity, how to prioritize lighter days and whether capacity is hard or advisory; avoid silently overbooking. Keep integer-minute validation, existing session size policy unless explicitly revised, editable review and explicit acceptance.

**Acceptance:** deterministic tests for empty, light, full and overloaded days; cross-course commitments; short deadlines; partial completed work; replacement exclusion; minimum session length; exact accounting of scheduled and unscheduled minutes; cancellation and failed-save behavior unchanged. Never schedule on/after the deadline.

### 5B. Insufficient-capacity warnings

Integrate warnings into the suggestion review rather than creating a separate destination. Clearly communicate requested minutes, available minutes and shortfall. Decide whether a partial plan may be accepted and how an explicit capacity override, if any, works. Never silently drop work, label a partial schedule complete or automatically change existing commitments.

**Acceptance:** insufficient and zero capacity are explained, proposed sessions remain valid, any partial plan has explicit unscheduled work, and the student retains control.

## Phase 6 — Adaptive planning (P2)

Today already lists past unfinished study tasks. Add deliberate recovery actions (e.g. reschedule a missed session or review a revised plan) using existing Planner scheduling logic. Define how to handle already-past assessment deadlines, linked manual sessions and capacity conflicts. Do not automatically move records or recreate removed sessions without consent.

**Acceptance:** overdue tasks can be resolved without duplication or loss; dates/capacity and confirmations follow the agreed policy; completed tasks and unrelated records are preserved; errors leave saved state intact.

## Phase 7 — Final project preparation (required)

Continue verification throughout all phases. Before submission, review course rubric requirements, security and input validation, accessibility, responsive layouts, data isolation, source organization, documentation and demo readiness. Prepare a concise demonstration of Today, Planner, Courses and intelligent planning, distinguishing actual capabilities from proposals. Revisit deferred consistency/security issues where they affect required correctness; scope major architectural changes separately.

## Phase 8 — Optional extensions (P4)

AI-assisted course-outline extraction, advanced preferences, suggested start-date enhancements, more advanced predictions and dark mode are optional only after core reliability and course requirements are satisfied. No additional primary navigation destination or new framework is presumed.

## Maintenance

Update phase status and acceptance criteria here as implementation progresses. Record completed milestones and verified results in `CHANGELOG.md`; update current technical contracts in `ARCHITECTURE.md` and replace the current checkpoint in `MASTER_CONTEXT.md`. Do not keep parallel active roadmaps. P0 is blocking stabilization, P1 core planning value, P2 adaptive improvements, P4 optional extensions. Phase 7 remains required regardless of optional scope.
