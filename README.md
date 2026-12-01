# Pace

A personal academic workload planner for SOEN 287. Formerly SyllabusIQ.

## Documentation

Start with [MASTER_CONTEXT.md](MASTER_CONTEXT.md) for current state and collaboration rules. Consult [ARCHITECTURE.md](ARCHITECTURE.md) for technical contracts, [ROADMAP.md](ROADMAP.md) for current priorities and [CHANGELOG.md](CHANGELOG.md) for history. The archived original master context is historical, not an active specification.

## Install the documentation update

Copy this documentation package into the root of your existing Pace project, retaining the `docs/archive/` path. Replace the existing `MASTER_CONTEXT.md` and `README.md` and add the other Markdown files. This package does not contain or replace application source, accounts or configuration.

## Install the redesigned application (if not already installed)

1. Back up your project or commit it to Git, including a safe backup of local data and the instance directory.
2. From the separate Pace redesign source archive, copy `templates/`, `static/` and `tests/` into your existing project at matching paths. The supplied `app.py` and `test_app.py` were unchanged from the original upload; replace only if your local copies match that baseline. Use the newer documentation package rather than the older archive's master context/README.
3. Preserve `data/`, `instance/`, your virtual environment and environment variables. Keep `SYLLABUSIQ_SECRET_KEY` and `SYLLABUSIQ_COOKIE_SECURE` as before. Do not commit secrets or live user data.
4. Use your existing Flask environment and launch command, e.g.:

```sh
python app.py
```

Open the local URL printed by Flask. Native ES modules are served by Flask; do not open the template as a local HTML file. No new runtime dependencies were added by the redesign or documentation update.

## Verify

From the project root:

```sh
python -m unittest -v test_app.py
node --test tests/*.test.mjs
```

Optional offline browser check (test-only Playwright, Jinja2 and Chromium; set `CHROMIUM_PATH` if needed):

```sh
python tests/browser_check.py
```

The redesign recorded 12 passing Node tests and a passing offline Chromium workflow. Live Flask testing was blocked by missing Flask/Werkzeug, and local HTTP navigation was blocked by administrator policy. The offline check mocks API responses, so real authentication, HTTP serving and file persistence remain to be verified. Run the live backend suite and the Phase 3 checklist in [ROADMAP.md](ROADMAP.md) before adding features. No new tests were run for the documentation consolidation.
