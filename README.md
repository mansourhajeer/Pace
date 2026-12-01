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
| **Today** | See today's study sessions, remaining planned time, urgent deadlines and unfinished past sessions. |
| **Planner** | Explore weekly and monthly calendars, manage study tasks and review workload coverage. |
| **Courses** | Organize courses and assessments, track progress and generate study plans. |

- Create, edit and delete courses, assessments and study tasks, subject to their relationships.
- Track assessment deadlines, priorities, estimated workload and completion.
- Generate editable study suggestions that distribute remaining estimated work before a deadline.
- Review completed, scheduled and unscheduled workload.
- Register, sign in and save academic data across sessions.
- Use a responsive interface on desktop and mobile screens.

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
- Node.js, for the JavaScript tests only

### Installation

Clone the repository (GitHub access is required while it is private):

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

Run the JavaScript tests with Node.js:

```bash
node --test tests/*.test.mjs
```

### Verification status

As of December 1, 2026:

- All 19 backend tests passed locally.
- All 12 JavaScript tests passed during the November 30 redesign; they were not rerun during deployment.
- Offline Chromium checks with mocked API responses passed during the redesign.
- The deployed application was manually verified for registration, login, course and assessment creation, study-plan acceptance, logout/login, HTTPS and persistence across refreshes and a server reload.

Exhaustive accessibility and cross-browser testing have not been completed.

## Data and deployment

Pace stores account records in `data/users.json` and academic records in `data/user-data/`. The application creates runtime storage as needed. Passwords are hashed rather than stored in plaintext.

The `data/` and `instance/` directories are excluded from Git. Do not commit runtime data or secret keys. For production, use a stable secret key (configured through `SYLLABUSIQ_SECRET_KEY` or the persistent local fallback), disable debug mode, enable `SYLLABUSIQ_COOKIE_SECURE=1` and serve the application over HTTPS.

The deployed instance uses persistent file storage on PythonAnywhere. Free hosting requires periodic renewal. See [ARCHITECTURE.md](ARCHITECTURE.md) for technical details.

## Current limitations

Study suggestions use remaining estimated workload and the time before an assessment deadline. They do not yet account for daily availability, competing courses or other commitments. Concurrent edits from multiple tabs or devices can overwrite one another because the application saves complete academic data snapshots.

## Project documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — technical architecture and business rules.
- [ROADMAP.md](ROADMAP.md) — development priorities and future improvements.
- [CHANGELOG.md](CHANGELOG.md) — implementation history and verification results.
- [MASTER_CONTEXT.md](MASTER_CONTEXT.md) — internal project context and development constraints.

## Academic context

Developed for SOEN 287 as a full-stack web application project.
