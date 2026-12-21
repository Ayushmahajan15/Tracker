# Job Application Tracker

A full-stack MERN app for keeping track of job and internship applications: where you applied, what stage each one is at, and when to follow up.

## The problem

When you apply to many companies at once, the details end up scattered across emails, spreadsheets and job boards. It's easy to forget which stage an application is at, or to miss the right moment to follow up. This app keeps every application in one place, shows where things stand at a glance, and lists the follow-ups that are due.

## Features

- **Add, edit and delete applications**: company, role, status, location, job posting URL, applied date, follow-up date and notes.
- **Track progress** through five stages: Wishlist → Applied → Interview → Offer / Rejected. You can change the status from the card itself without opening the form.
- **Dashboard tiles** showing the count per status. Click a tile to filter the list by that status.
- **Follow-up reminders**: the "Follow-ups due" tile lists open applications whose follow-up date is today or earlier, and those cards are highlighted.
- **Search** across company, role and location (debounced, case-insensitive).
- **Filter, sort and paginate**: filter by status, sort by newest, oldest or company name, 10 per page.
- **Validation on both sides**: the form checks input as you type, and the API enforces the same rules. Server-side errors are shown next to the field they belong to.
- **Error handling**: clear messages when the API is unreachable, a record no longer exists, or input is invalid. Includes a retry button.

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite, plain CSS |
| Backend  | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Testing  | Node.js built-in test runner (`node:test`), Supertest, mongodb-memory-server |

## Architecture

```
job-tracker/
├── client/                     React frontend (Vite)
│   └── src/
│       ├── api/                fetch wrapper + one function per endpoint
│       ├── components/         StatsBar, Toolbar, ApplicationCard, ApplicationForm, Pagination
│       ├── hooks/              useApplications (data loading), useDebouncedValue
│       ├── utils/              date helpers, client-side validation
│       ├── constants.js        statuses and sort options
│       └── App.jsx             page state and event handlers
└── server/                     Express REST API
    ├── src/
    │   ├── config/db.js        MongoDB connection
    │   ├── models/             Mongoose schema + validation rules
    │   ├── controllers/        request handling and queries
    │   ├── routes/             URL → controller mapping
    │   ├── middleware/         id validation, 404 + central error handler
    │   ├── utils/ApiError.js   error type that carries an HTTP status
    │   ├── app.js              builds the Express app (used by tests)
    │   └── server.js           connects to the DB and starts listening
    └── tests/                  API tests against an in-memory MongoDB
```

**Request flow:** React component → `api/applications.js` → `fetch /api/...` → (Vite dev proxy) → Express route → controller → Mongoose model → MongoDB. Any error thrown along the way reaches `middleware/errorHandler.js`, which always answers with the same JSON shape:

```json
{ "error": { "message": "Validation failed", "details": { "company": "Company is required" } } }
```

`app.js` builds the app but doesn't start it, so the tests can import it and send requests with Supertest without opening a port.

### API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/health` | Health check (reports whether the DB is connected) |
| GET    | `/api/applications` | List applications. Query: `status`, `search`, `sort` (`newest`/`oldest`/`company`), `page`, `limit` (max 100), `followUpDue=true` |
| GET    | `/api/applications/stats` | Count per status, total, and number of follow-ups due |
| GET    | `/api/applications/:id` | Get one application |
| POST   | `/api/applications` | Create an application |
| PATCH  | `/api/applications/:id` | Update some fields of an application |
| DELETE | `/api/applications/:id` | Delete an application |

Status codes: `200`/`201`/`204` on success, `400` for invalid input or a malformed id, `404` when the record or route doesn't exist, `500` for unexpected errors.

## Setup

### Prerequisites

- Node.js 20 or newer
- MongoDB: a local install, Docker, or a free MongoDB Atlas cluster. To just try the app, you can skip MongoDB entirely and use the in-memory option below.

### Install

```bash
git clone <your-repo-url>
cd job-tracker

cd server
npm install
cp .env.example .env      # then edit MONGO_URI if needed

cd ../client
npm install
```

### Configure (`server/.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/job-tracker` | MongoDB connection string |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origin allowed by CORS |
| `USE_IN_MEMORY_DB` | `false` | `true` starts a temporary in-memory MongoDB instead |

To run MongoDB with Docker: `docker run -d -p 27017:27017 --name mongo mongo:7`

## Running the app

Open two terminals:

```bash
# Terminal 1: API on http://localhost:5000
cd server
npm run dev            # uses MONGO_URI
# or: npm run dev:memory   (no MongoDB needed; data is lost on restart)

# Terminal 2: frontend on http://localhost:5173
cd client
npm run dev
```

Then open http://localhost:5173. The Vite dev server forwards `/api` requests to the API, so no extra configuration is needed.

**If port 5000 or 5173 is already in use**, pick other ports:

```bash
# server
PORT=5050 npm run dev
# client: point the proxy at the API and choose a free port
API_PROXY_TARGET=http://localhost:5050 npx vite --port 5180
```

(On Windows PowerShell, set variables first, e.g. `$env:PORT=5050; npm run dev`. If you change the client port, also set `CLIENT_ORIGIN` in `server/.env`. This only matters when the browser calls the API directly instead of through the proxy.)

## Testing

```bash
cd server
npm test
```

The suite (35 tests) uses Node's built-in test runner and starts its own in-memory MongoDB, so it never touches your data. `npm install` downloads a MongoDB binary (several hundred MB), which can take a while.

> **Why `node:test` and not Jest?** Jest was the first choice. But Jest runs tests inside a VM sandbox, and there the current MongoDB driver (v7) could not connect ("Missing required sub-document 'driver' in the client metadata"). The same code connected fine in plain Node. Node's built-in runner has no sandbox, needs no extra dependency, and works with Supertest unchanged.

The tests cover:

- creating, reading, updating and deleting applications, checking both the HTTP response and what was stored in the database
- validation: required fields, status enum, URL format, date ordering, unparseable dates, field length
- ignoring fields the client may not set (`_id`, `createdAt`, unknown fields)
- filtering, case-insensitive search, sorting, pagination and follow-up-due filtering, including combined filters
- search input containing regex characters (`.` and `(`) is matched literally
- invalid query parameters, malformed ids, malformed JSON, unknown routes, and missing records (404)

The frontend was tested manually: adding, editing and deleting; changing status from a card; search; pagination; client and server validation messages; and stopping the API to check the error message.

### Bugs found and fixed during testing

- **Unfriendly error when the API is down.** Through the Vite proxy a stopped API returns a bare `502`, so the UI showed "Request failed (502)". Now any 5xx without the API's JSON error shape shows "Cannot reach the server. Is the API running?" (`client/src/api/client.js`).
- **Form inputs stretching.** When one field in a row showed an error, the input next to it grew taller to fill the grid row. Fixed with `align-content: start` on `.field`.
- **Regex injection in search.** Searching for `(` made an invalid regular expression. Search text is now escaped before it goes into the query, and there's a test for it.
- **Repeated query parameters.** `?status=a&status=b` arrives as an array and used to cause a 500. It's now rejected with a 400.
- **Follow-up "due" off by a day.** The server compared against local midnight while dates were stored as UTC days. Both sides now use UTC.

## Screenshots

![Dashboard](docs/screenshots/dashboard.jpg)

## Known limitations

- **No user accounts.** All applications are shared by everyone using the same database. Adding authentication (e.g. JWT) would be the next step for a multi-user deployment.
- **Dates are calendar days in UTC.** A follow-up is "due" based on the UTC date, so near midnight it can be off by a day compared with local time.
- **Search uses a regex scan**, not a text index. That's fine for a personal tracker with hundreds of records, but would need a MongoDB text index for large data sets.
- **No automated frontend tests.** The React UI was tested by hand. Component tests with Vitest and React Testing Library would be a good addition.
- **Delete confirmation uses the browser's `confirm()` dialog** rather than a custom modal.

## AI development experience (Code0)

<!--
  Fill this in yourself, from your own experience of using the Code0 VS Code extension
  (https://marketplace.visualstudio.com/items?itemName=frigga.code0) on this project.
  The assessment asks for 3–5 concrete activities. For each one, write down:
    - What you asked Code0 to do
    - How it helped (what it produced or explained)
    - What you checked yourself (ran the tests, read the code, tried it in the browser, changed something)
    - The final outcome (kept, changed, or rejected, and why)

  Possible activities on this codebase:
    - Asking Code0 to explain the request flow from ApplicationForm to MongoDB
    - Generating or extending tests in server/tests/applications.test.js
    - Reviewing applicationController.js for edge cases (e.g. regex escaping, repeated query params)
    - Refactoring a component, or adding a feature such as a new field or an export to CSV
    - Debugging a failing test or a validation error
-->

### 1. _Activity title_
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### 2. _Activity title_
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**

### 3. _Activity title_
- **Task:**
- **How Code0 helped:**
- **What I verified myself:**
- **Outcome:**
