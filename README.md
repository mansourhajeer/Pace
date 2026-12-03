# Pace

**Simple on the surface. Intelligent underneath.**

Pace is a personal academic workload and study planner for university students, developed for SOEN 287. It helps students organize courses, track deadlines, understand their remaining workload and turn assignments into manageable study sessions.

Pace complements learning management systems rather than replacing them. Moodle tells students what they need to do; Pace helps them decide when and how to do it.

## Live application

**[Launch Pace](https://mansourhajeer.pythonanywhere.com)**

Create an account to explore the application. Each account has its own academic records. The hosted application uses HTTPS and is deployed on PythonAnywhere's free hosting tier.

## Features

| View | Purpose |
| --- | --- |
| **Today** | See today's study sessions, remaining planned time, urgent deadlines and unfinished past sessions. Start a Focus Session from an unfinished task. |
| **Planner** | Explore weekly and monthly calendars, manage study tasks and review workload coverage. |
| **Courses** | Organize courses and assessments, track progress and generate study plans. |

- Create, edit and delete courses, assessments and study tasks, subject to their relationships.
- Track assessment deadlines, priorities, estimated workload and completion.
- Generate editable study suggestions that distribute remaining estimated work before a deadline.
- Review completed, scheduled and unscheduled workload.
- Register, sign in and save academic data across sessions.
- Use a responsive interface on desktop and mobile screens.

### Focus Sessions

On `feature/focus-sessions`, choose **Focus** on an unfinished task in Today. Pick **25 min**, **50 min** or the full task estimate, then press **Start**. You can pause, resume or reset. After the interval, choose **Mark task complete**, **Take a 5-minute break**, **Continue studying** or **End session**. Continuing prepares another interval for the same task without starting it. Only explicitly marking the task complete and saving successfully changes your study plan. This feature is not yet deployed to the live application.

## Technology stack

- **Frontend:** Semantic HTML5, responsive CSS and vanilla JavaScript (native ES modules).
- **Backend:** Python and Flask, with Werkzeug password hashing.
- **Storage:** Server-side JSON files with per-user academic records and atomic file replacement.
- **Security:** Session-based authentication, per-user authorization, server-side validation and CSRF protection.
- **Deployment:** PythonAnywhere, using WSGI and HTTPS.
- **Version control:** Git and GitHub.

No frontend build step or external database is required.

## Getting started locally

### Prerequisites

- Python 3.13 (the hosted environment uses this version)
- Git, if cloning the repository
- Deno (verified with 2.9.3), for the JavaScript and optional Focus browser checks only

### Installation

Clone the repository:

```bash
git clone https://github.com/mansourhajeer/Pace.git
cd Pace
```

Alternatively, open an existing copy of the project in your terminal.

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows (PowerShell):

```powershell
.\.venv\Scripts\Activate.ps1
```

On macOS or Linux:

```bash
source .venv/bin/activate
```

Install the dependencies and start the application:

```bash
python -m pip install -r requirements.txt
python app.py
```

Open **[http://127.0.0.1:5000](http://127.0.0.1:5000)** in your browser and register a local account. Local and hosted accounts are separate.

## Project structure

```text
Pace/
├── app.py                  # Flask backend and API
├── requirements.txt        # Python dependencies
├── templates/
│   ├── auth.html           # Login and registration
│   └── index.html          # Main application
├── static/
│   ├── css/styles.css      # Responsive interface styling
│   └── js/
│       ├── main.js         # Events and application coordination
│       ├── state.js        # State and server synchronization
│       ├── planning.js     # Workload and scheduling logic
│       ├── focus.js        # Standalone timer engine
│       ├── focus-dialog.js # Focus and break dialog lifecycle
│       └── views.js        # Interface rendering
├── test_app.py             # Backend tests
├── tests/                  # Frontend tests and browser checks
├── data/                   # Local runtime data (not tracked)
└── instance/               # Local secret key (not tracked)
```

## Testing

Run the backend test suite:

```bash
python -m unittest -v test_app.py
```

If Windows maps `python` to the Microsoft Store alias, use `py -m unittest -v test_app.py` with an installed Python environment containing the project dependencies.

Run the JavaScript tests with Deno. Node.js is not required:

```sh
deno test --allow-read tests/
```

Run the offline Focus browser workflow with Deno and an installed Chrome or Edge. Pass your browser executable path, for example in PowerShell:

```powershell
deno run --allow-read --allow-write --allow-net=127.0.0.1 --allow-run tests/focus_browser_check.mjs 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

The workflow uses a temporary browser profile and a mocked API. It does not read or change local academic records. The separate `tests/browser_check.py` workflow requires Playwright; the Focus browser check does not.

### Verification status

On December 3, 2026, 46/46 Deno tests and 19/19 backend tests passed locally. The offline Focus workflow passed in Chrome and Edge at desktop and narrow viewport sizes, including background/suspended-tab timing, keyboard and backdrop handling, repeated breaks, stale tasks and failed saves. The historical Playwright workflow was not rerun. Non-Chromium browsers, physical mobile devices, screen readers and device sleep were not tested.

The deployed December 1 baseline was manually verified for registration, login, course and assessment creation, study-plan acceptance, logout/login, HTTPS and persistence across refreshes and a server reload. That verification does not include Focus Sessions.

## Data and deployment

Pace stores account records in `data/users.json` and academic records in `data/user-data/`. The application creates runtime storage as needed. Passwords are hashed rather than stored in plaintext.

The `data/` and `instance/` directories are excluded from Git. Do not commit runtime data or secret keys. For production, use a stable secret key (configured through `SYLLABUSIQ_SECRET_KEY` or the persistent local fallback), disable debug mode, enable `SYLLABUSIQ_COOKIE_SECURE=1` and serve the application over HTTPS.

The deployed instance uses persistent file storage on PythonAnywhere. Free hosting requires periodic renewal. See [ARCHITECTURE.md](ARCHITECTURE.md) for technical details.

## Current limitations

Study suggestions use remaining estimated workload and the time before an assessment deadline. They do not yet account for daily availability, competing courses or other commitments. Concurrent edits from multiple tabs or devices can overwrite one another because the application saves complete academic data snapshots.

Focus timers are not saved across refreshes or devices. A background tab still derives time from the clock, but the clock may not advance during device sleep on some platforms. Pace does not send timer notifications or record measured study time; completed workload still uses task estimates.

## Project documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — technical architecture and business rules.
- [ROADMAP.md](ROADMAP.md) — development priorities and future improvements.
- [CHANGELOG.md](CHANGELOG.md) — implementation history and verification results.
- [MASTER_CONTEXT.md](MASTER_CONTEXT.md) — internal project context and development constraints.

## Academic context

Developed for SOEN 287 as a full-stack web application project.
