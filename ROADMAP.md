# Pace — Development Roadmap

Current proposed sequence following the approved Pace redesign and subsequent roadmap discussion. The documentation consolidation adopts this sequence as the working plan; implementation details for new features remain subject to review. Status reflects the staged December 1 cumulative proactive planning candidate; full local acceptance is pending. Supersedes prior dashboard-centric roadmaps.

## Guiding direction

Simple on the surface. Intelligent underneath. Prioritize better academic planning over more screens, panels or statistics. Today supports execution, Planner supports scheduling and Courses supports organization. Preserve SOEN 287 scope and the existing stack. Each increment must include regression checks and documented verification.

## Phase 1 — Core application (implemented)

Authentication, per-user persistence, course/assessment CRUD, deadlines and calendars, manual study tasks, remaining workload calculation, completed-assessment suggestion safeguards, plan replacement, workload overview and assessment progress. Pre-redesign verification history is in `CHANGELOG.md`.

## Phase 2 — Pace redesign (implemented; core manual workflows reported passed)

Rebrand, exclusive Today/Planner/Courses views, shared responsive styling, four native JavaScript modules and save-first state management. Offline automated verification recorded; developer reports passing 12/12 manual core workflow checks. Backend automated and broader integration verification remain pending.

## Phase 3 — Stabilization (P0; partially verified)

- Run `python -m unittest -v test_app.py` in the existing Flask environment (not yet confirmed). Local Node is unavailable; historical frontend tests passed and 13 targeted tests passed in the assistant environment. Rerun the full frontend suite when Node and the existing test files are available.
- Exercise actual registration/login/logout, account isolation, CSRF, session expiry, protected routes, existing records, persistence after refresh, failed loads and failed saves.
- Verify course rename/deletion constraints, assessment deletion cascade, completion/undo/cancellation, manual task CRUD, suggestion acceptance/replacement and workload boundary cases.
- Verify hash navigation, history, search, disclosures, keyboard navigation, focus restoration, dialog Escape, error feedback, readable text and responsive widths. Check real mobile and other browsers where available.
- Fix regressions with targeted changes and record actual results. Do not claim exhaustive verification from mocked tests.

**Exit gate:** live backend suite and essential end-to-end workflows pass, remaining limitations are documented, and no blocking regressions remain. Do not merge new planning features before this gate. The December 1 daily totals and proactive action visibility are staged as a frontend-only candidate; retain the verified baseline until local checks pass. The developer confirmed the Today sessions and Planner daily totals checks with demo data; other candidate checks remain pending.

## Phase 4 — Workload awareness (P1)

### 4A. Daily workload calculations (implemented in candidate; targeted tests passed)

`getDailyWorkloads` aggregates full planned, completed and unfinished minutes for each date in a selected local-date range. Includes all stored sessions (including past, after-deadline and completed-assessment sessions) to match calendar occupancy; deadlines contribute zero. No cap against assessment estimates. Historical unfinished sessions are not upcoming commitments; the distinct capacity/eligible-commitment policy remains part of Phase 5. Existing coverage and suggestions are unchanged.

**Verification:** seven targeted Node tests passed, including multiple assessments/courses, zero days, mixed completion, week/year/DST boundaries, duration beyond estimates and unchanged coverage/suggestions. Local acceptance pending.

### 4B. Configurable daily study capacity (defer until after demo)

Introduce a simple student preference, naturally accessible from Planner. Three hours per day was an illustrative target, not a finalized default or range. Decide units, permitted values, defaults and whether zero capacity is allowed. Prefer a small, consistent preference interface. Define per-user persistence and validation before coding: the existing server rejects unsupported top-level fields, so adding a saved preference requires an explicit compatible contract change (or another agreed storage approach). Preserve older user files.

**Acceptance:** preference is validated, consistently applied, and survives refresh if persisted; existing users and account isolation remain safe; backend and frontend tests cover defaults and invalid values.

### 4C. Integrated weekly workload indicators (daily totals implemented in candidate; capacity status deferred)

Week calendar displays planned study time and completed/unfinished minutes in each day; no duplicate chart or fixed busy/heavy thresholds. Month remains unchanged. Capacity status awaits 4B and an agreed capacity policy. No permanent duplicate seven-day chart by default. Keep mobile day stacks and month scrolling functional.

**Verification:** offline Chromium passed selected-week navigation, completion/undo, date/duration edit, failed-save stability, mock fresh-load, Month/Week switching and no horizontal document overflow or clipped daily total text at 320/375/768/1024/1440px. Live Flask and manual local acceptance remain pending. Future capacity indicators must explain status without color and remain responsive.

## Phase 5 — Intelligent study planning (P1)

### 5.0. Proactive planning discoverability (implemented in staged candidate; pre-demo usability fix)

Today surfaces up to three actionable future assessments, using existing coverage and suggestion eligibility. Prioritize known gaps (at least five minutes) ahead of missing estimates, then deadline, priority and uncovered minutes. Suppress duplicates in Coming up and hide empty planning section. Keep due-today/overdue work in Needs attention. Expose contextual actions in expanded courses and Planner workload details; reuse existing editor and review/confirmation flow. No new settings, charts, schema, automatic scheduling or capacity logic.

**Verification:** six targeted recommendation tests plus seven daily workload tests passed; offline Chromium on the demo dataset passed ranking, deduplication, cancel/focus, failed save, apply/revision, preserved records, missing-estimate edit, section disappearance, course/Planner access and five Today widths. Live acceptance pending. After acceptance, freeze features for demo; phases 5A–5B remain post-demo.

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
