# SpendWise: Personal Expense Tracker (MERN)

SpendWise is a small full-stack web app for tracking day-to-day spending. You sign up, log what you spend, and see each month at a glance: the total, and how it splits across categories like food, rent and transport.

**The problem it solves:** most people don't know where their money goes each month. Spreadsheets are tedious, and banking apps mix everything together. SpendWise makes logging an expense a five-second task and answers "how much did I spend on X this month?" immediately.

![Dashboard](docs/screenshots/dashboard.jpg)

---

## Features

| Area | What it does |
|---|---|
| **Accounts** | Sign up / log in with email + password. Passwords are hashed with bcrypt; sessions use JWT. Each user only ever sees their own data. |
| **Expenses (CRUD)** | Add, edit and delete expenses with title, amount, category, date and an optional note. |
| **Monthly summary** | Total spend for the selected month and a per-category breakdown, computed in MongoDB with an aggregation pipeline. |
| **Filtering** | Filter by month and category, search titles (debounced), and page through results. |
| **Validation** | Every input is validated on the server (zod) and checked on the client for instant feedback. Server errors appear next to the field they belong to. |
| **Error handling** | One consistent JSON error format; friendly messages for bad input, unknown routes, malformed JSON, duplicate emails, expired tokens, and an unreachable API. |
| **Responsive UI** | Two-column layout on desktop, single column on mobile. |

### Main user workflows
1. **Sign up / log in** → you land on the dashboard for the current month.
2. **Add an expense** with the form on the left → the list and summary update immediately.
3. **Review a month**: pick a month, narrow by category, or search by title.
4. **Fix a mistake**: click *Edit*, change it, save (or *Cancel*); *Delete* asks for confirmation first.

---

## Technologies

- **MongoDB** with **Mongoose 9**: schemas, indexes, aggregation
- **Express 5** on **Node.js 22+**: REST API
- **React 19** + **React Router 7**, built with **Vite 8**
- **zod**: request validation · **jsonwebtoken** + **bcryptjs**: auth · **helmet**, **cors**: HTTP hardening
- **node:test** + **supertest** + **mongodb-memory-server**: API tests against a real, throwaway MongoDB
- **oxlint**: client linting

---

## Architecture

```
┌──────────────── client (React, Vite) ────────────────┐        ┌────────────── server (Express) ──────────────┐
│ pages/        Login, Register, Dashboard             │        │ routes/       URL → middleware → controller  │
│ components/   ExpenseForm, ExpenseList, Summary…     │  /api  │ middleware/   requireAuth, validate(zod),    │
│ context/      AuthContext (user, token, logout)      │ ─────► │               errorHandler                   │
│ api/client.js fetch wrapper: token, errors, 401      │  JSON  │ controllers/  auth, expenses (business logic)│
└──────────────────────────────────────────────────────┘        │ models/       User, Expense (Mongoose)       │──► MongoDB
                                                                └──────────────────────────────────────────────┘
```

**Request flow:** `route → requireAuth → validate(schema) → controller → Mongoose → MongoDB`. Any thrown error, or any rejected promise via `asyncHandler`, ends up in `errorHandler`, which returns:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "amount", "message": "Amount must be greater than 0" }] } }
```

### Key design decisions
- **`createApp()` is separate from `server.js`**, so the tests can mount the app with supertest without opening a port or connecting to the dev database.
- **Ownership is enforced in the query** (`{ _id, user: req.user._id }`), not by fetching and then checking. Another user's expense comes back as **404**, so the API doesn't even reveal that it exists.
- **Login gives the same error for an unknown email and a wrong password**, so accounts can't be discovered by guessing.
- **Validation is layered**: zod in front of the controllers (parses, trims, coerces, rounds money to 2 decimals), with Mongoose schema rules as a second safety net.
- **A compound index `{ user: 1, date: -1 }`** matches the main query, "my expenses, newest first, in this month".
- **Dates are stored as UTC midnight** and displayed in UTC, so an expense never shows up a day off in a different time zone.
- In development, **Vite proxies `/api` to Express**, so the browser sees a single origin.

### Project structure
```
FriggaProject/
├── server/
│   ├── src/
│   │   ├── app.js                 # Express app factory (middleware + routes)
│   │   ├── server.js              # Connects to MongoDB, starts HTTP server, graceful shutdown
│   │   ├── seed.js                # Demo user + ~3 months of sample data
│   │   ├── config/                # env.js (validated config), db.js
│   │   ├── models/                # User.js, Expense.js
│   │   ├── controllers/           # auth.controller.js, expense.controller.js
│   │   ├── routes/                # auth.routes.js, expense.routes.js
│   │   ├── middleware/            # auth.js, validate.js, errorHandler.js
│   │   ├── validators/schemas.js  # zod schemas for every request
│   │   └── utils/                 # AppError, asyncHandler
│   └── tests/                     # auth.test.js, expenses.test.js, helpers.js
├── client/
│   └── src/
│       ├── api/client.js          # fetch wrapper + ApiError
│       ├── context/AuthContext.jsx
│       ├── components/            # AuthForm, ExpenseForm, ExpenseList, SummaryPanel, FormField, Navbar
│       ├── pages/                 # LoginPage, RegisterPage, DashboardPage
│       └── utils/format.js        # money/date formatting
└── docs/screenshots/
```

---

## API reference

All `/api/expenses` routes except `/categories` require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | `{ name, email, password }` → `201 { token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/expenses/categories` | List of allowed categories |
| GET | `/api/expenses?month=YYYY-MM&category=&q=&page=&limit=` | Paged, filtered list → `{ items, page, limit, total, totalPages }` |
| GET | `/api/expenses/summary?month=YYYY-MM` | `{ total, count, byCategory: [{ category, total, count }] }` |
| GET | `/api/expenses/:id` | One expense |
| POST | `/api/expenses` | `{ title, amount, category, date, note? }` → `201` |
| PATCH | `/api/expenses/:id` | Any subset of the fields above |
| DELETE | `/api/expenses/:id` | `204` |

Status codes used: `200/201/204` success · `400` validation / malformed id / bad JSON · `401` missing or invalid token · `404` not found or not yours · `409` email already registered · `500` unexpected.

---

## Setup & installation

**Prerequisites**
- Node.js **22.9 or newer** (the scripts use `node --env-file-if-exists` and `node --test`)
- MongoDB running locally (Community Server, or `docker run -d -p 27017:27017 mongo`), **or** a MongoDB Atlas connection string

```bash
git clone <this-repo-url>
cd FriggaProject

# Backend
cd server
npm install
cp .env.example .env      # then set JWT_SECRET (and MONGO_URI if not local)

# Frontend
cd ../client
npm install
```

`server/.env`:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/spendwise` | MongoDB connection string |
| `JWT_SECRET` | *(required)* | Secret used to sign tokens. Use a long random string. |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

## Running the app

Use two terminals:

```bash
# Terminal 1: API on http://localhost:5000
cd server
npm run dev

# Terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Open **http://localhost:5173**. To load demo data (optional):

```bash
cd server
npm run seed     # creates demo@spendwise.test / demo12345 with ~3 months of expenses
```

Production build of the client: `cd client && npm run build` (output in `client/dist`).

## Testing

```bash
cd server
npm test
```

There are 23 API tests (node:test + supertest). Each test file starts its own in-memory MongoDB (`mongodb-memory-server`), and the database is wiped between tests, so the tests never touch your real data. The first run downloads a MongoDB binary. To use one you already have, set `MONGOMS_SYSTEM_BINARY=/path/to/mongod`, or set `TEST_MONGO_URI` to run against an existing server.

What's covered:
- **Auth**: registration, password hashing (the hash is checked in the DB), password never returned, field-level validation errors, case-insensitive duplicate email (409), login success/failure, protected route with no/garbage/valid token, malformed JSON (400), unknown route (404).
- **Expenses**: auth required; create + the stored document checked in MongoDB; amount accepted as a number or numeric string and rounded to cents exactly (`1.005` → `1.01`); booleans, arrays and hex strings rejected; validation of every field (including future dates) with nothing written on failure; month/category/search filters; date-boundary correctness (31 Mar vs 1 Apr); newest-first ordering with a stable tie-breaker; summary order stable when totals tie; "today" accepted for users ahead of UTC; pagination; regex characters in search treated literally; update, empty update (400), delete, double delete (404); malformed id (400); **one user cannot read, edit, delete or list another user's expenses** (and the stored expense is checked to be unchanged after a rejected edit or delete); summary totals per category and month.

**Manual end-to-end checks** (in the browser, against a real MongoDB): register, login with a wrong then a right password, add, edit, delete, category filter, search, client-side and server-side validation messages, API-down behaviour, and the mobile layout.

### Bugs found and fixed during testing
1. **A server outage logged the user out.** On page load the stored token is checked with `/auth/me`. Any failure, including "server unreachable", cleared the token. Now only a **401** logs you out; network or 5xx errors show a *"Cannot reach the server"* screen with a *Try again* button, and the session is kept.
2. **API-down errors were cryptic.** The Vite proxy answers 500 with an empty body when Express is down, which surfaced as "Request failed (500)". The client now recognises an empty-body 5xx and shows a clear message.
3. **Table rows were misaligned.** `display: flex` on a `<td>` took the action cell out of table layout, so its borders didn't line up. The flex now lives on an inner `<div>`.
4. **Horizontal overflow on mobile.** The filter inputs and action buttons pushed the page wider than the screen. Fixed with `min-width: 0` on grid children, stacked action buttons, and a scroll wrapper for the table.
5. **A redundant error banner.** When the server returned field errors, the form also showed a generic "Validation failed" banner. It now says "Please fix the highlighted fields."
6. **Clearing the month picker** would have sent an empty month and crashed the month label. Empty values are now ignored.

## Known limitations
- **Single currency (₹ INR)** and a fixed category list. Neither can be configured per user.
- **The JWT is stored in `localStorage`.** That's simple, but it can be read by injected scripts (XSS). A production app should use an httpOnly cookie plus refresh tokens.
- **No password reset, email verification or rate limiting** on login.
- **No budgets, recurring expenses, CSV export or charts beyond the bar breakdown.**
- **Month boundaries use UTC.** Dates are entered as plain calendar dates, so this is consistent, but "this month" switches over at UTC midnight rather than local midnight.
- **Frontend tests are manual only.** There are no automated React component tests. Two `oxlint` warnings remain (`set-state-in-effect`) on the data-loading effects, where setting a loading flag before a fetch is intentional.

---

## AI development experience

AI tools were used throughout this project. This section says plainly what was used, how, and what was checked independently, rather than presenting AI output as unreviewed work.

### Tools
- **Claude Code** (an AI coding assistant) was the main tool used to plan, write, test and debug the application.
- **Code0 VS Code extension** ([frigga.code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0)), running on the GitHub Copilot CLI, was used for code explanation, code review with fixes, adding tests and a refactor (see *Code0 activities* below).

### How AI was used during development
1. **Architecture and API design.** Chose the problem (personal expense tracking), the data model (`User`, `Expense` with a `{ user, date }` index), and the layered server structure (`routes → middleware → controllers → models`). A separate `createApp()` was used so the app can be tested without a live server.
2. **Backend implementation.** Wrote the REST API, zod validation, JWT authentication, the central error handler and the MongoDB aggregation for monthly summaries.
   *Verified by* 23 automated API tests against a real MongoDB, including checks on the stored documents themselves (for example, that the password is stored as a bcrypt hash and that failed validation writes nothing).
3. **Frontend implementation.** Built the React pages and components, the fetch wrapper with consistent error handling, and the auth context.
   *Verified by* running the app in a browser and walking through every workflow: register, login (wrong and right password), add, edit, delete, filters, search, client-side and server-side validation, API-down behaviour, and mobile layout.
4. **Debugging.** Manual testing found six bugs, all of which were fixed (listed under *Bugs found and fixed during testing* above). The most important was that a temporary server outage logged users out. It was traced to the session check treating every error as an invalid token.
5. **Environment problems.** The machine's C: drive ran out of space partway through, which broke npm and the MongoDB installer. Everything was moved to D:: the npm cache, plus MongoDB run from the official zip with its data directory on D:.

### What was checked independently, not taken on trust
- Every API behaviour claimed in this README is covered by a test or was checked by hand in the running app.
- Money values: summary totals were checked by hand against the individual expenses (e.g. after an edit, the month total changed by exactly the difference).
- Security-relevant behaviour was tested directly: cross-user access returns 404, the password hash is never returned, and login errors don't reveal whether an email exists.

### Code0 activities
After the GitHub Copilot CLI was installed and signed in, Code0 ran in VS Code in its "asks first" mode: it writes a plan, and nothing changes until the plan is approved. (The first attempt had failed with *"GitHub Copilot CLI is not installed"*, which is what led to installing the CLI.)

1. **Explaining the codebase.** Asked Code0 to walk through how a `POST /api/expenses` request moves through the server (route → `requireAuth` → zod validation → controller → Mongoose). This was used to check that the layering described under *Architecture* matches the code.
2. **Code review of the expense controller and validators.** Code0 reviewed `expense.controller.js` and `schemas.js` and found real edge cases: `z.coerce` turned `true` into amount `1` and accepted arrays/hex strings; money was rounded with floating-point maths (`1.005` became `1.00`); month ranges broke for years below 0100 (`Date.UTC` maps 0–99 to 1900–1999); and paging had no tie-breaker when two expenses shared a date and creation time.
   *Outcome:* Code0 fixed all of these in the validators and controller and added regression tests for each, including a test that a `PATCH` with an invalid category returns 400 and leaves the stored expense unchanged.
   *What I caught in review:* Code0's new future-date check compared against **today in UTC**, so a user in India adding an expense between 00:00 and 05:30 local time would have been told today's date is "in the future". The original code allowed for this, so the check was changed to use the latest calendar date anywhere (UTC+14), and a test for this case was added.
3. **Adding a security test.** Asked Code0 to add a test that one user cannot update or delete another user's expense. Code0 split the existing combined cross-user test into two: one for read/list and one for update/delete. The new test also re-reads the expense from MongoDB to prove it is **unchanged** after both rejected requests, not just that the API returned 404.
4. **Refactor: dashboard data hook.** Code0 moved the dashboard's category, list, summary, loading and error state into a new `client/src/hooks/useExpenses.js` hook, so `DashboardPage.jsx` only handles filters, the form and user actions.
   *Verified by* lint and a production build, then in the browser: the dashboard loads, adding an expense dated today raised the month total by exactly the amount, and deleting it brought the total back.

Code0 worked on its own branches (`code0/...`). Each one was reviewed as a diff and merged into `main` only after the full test suite passed (**23/23**). Code0's plan notes are kept in `.code0/tasks/`.

**Takeaways:** Code0 was most useful for review: it found input-coercion and rounding bugs I had missed, and it wrote good regression tests. It still needed checking. Its date fix brought in a timezone bug that only showed up when the change was read with real users in mind. Every Code0 change was read as a diff and checked with tests (and in the browser, for the UI) before it was merged.

---

## Screenshots

| Dashboard | Validation (server-side error shown on the field) | Mobile |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Validation](docs/screenshots/validation.jpg) | ![Mobile](docs/screenshots/mobile.jpg) |
