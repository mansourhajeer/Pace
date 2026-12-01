# Pace — Proactive planning update

Cumulative patch: includes the prior daily workload totals. Based on the uploaded November 30 source and December 1 daily workload candidate. No backend, user-data or runtime dependency changes; no Node installation required to run Pace.

## Apply safely

1. Commit or back up your working project and demo JSON. Complete the essential live stabilization checks, including `python -m unittest -v test_app.py`. Retain the working version if a regression appears.
2. Compare the three source files with your current Zed project; preserve any newer local edits. Copy the files into matching paths: `static/js/planning.js`, `static/js/views.js`, `static/css/styles.css`. This supersedes the previous daily workload patch. Do not replace directories, data, or app.py.
3. Add both test files alongside existing tests. Replace the four documentation files when adopting the candidate; record actual local verification results.
4. Launch normally (`python app.py`) and hard-refresh the browser. Use your existing demo account; no data reset or migration is necessary.

## Quick acceptance (using the original demo JSON on December 1)

- Today: Needs planning appears below Needs attention. The original dataset has SOEN 287 Final Project (30 min uncovered), COMP 352 Final Exam (1h 30m uncovered), MATH 204 Final Exam (6h uncovered). No duplicate Coming up entries. If you edited the demo records or date, results will differ.
- Click Suggest study plan for MATH 204. Four 90-minute sessions should be proposed. Cancel once; nothing changes. Reopen and apply; MATH 204 leaves Needs planning and remains in upcoming deadlines if among the next three. Other eligible work can surface in its place.
- Revise a partially scheduled plan: the existing confirmation explains that all unfinished linked sessions, including manual sessions, are replaced. Cancel and verify they are preserved. If accepted, completed and unrelated tasks remain.
- Add workload estimate opens the existing assessment editor. Fully covered assessments no longer appear on Today; manual revision remains available in Courses and Planner when eligible. Resolve all actionable recommendations to check that the section disappears.
- Expand a course: the plan action is visible without opening Assessment details. Expand Planner > Workload details to find the same contextual action. Check daily totals, calendar navigation, persistence after refresh, mobile layout and console errors.
- For rollback, restore the three previous source files and docs. No schema changes. Restore a backup of demo data if you want to undo rehearsal edits; restoring source files does not undo saved academic data.

## Verification

`node --test tests/daily-workload.test.mjs tests/planning-recommendations.test.mjs` passed 13/13 in the assistant environment. Offline Chromium used real frontend assets and mocked API responses. See CHANGELOG.md. Live verification remains pending, and original frontend tests were unavailable. Node is optional locally. Freeze further features once accepted for the demo.
