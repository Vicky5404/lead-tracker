# Lead Tracker

A full-stack web app for managing sales leads. Add a lead, find it again with search and filters, and move it through the sales pipeline from first contact to won or lost.

**Author:** Vikram Patter
**Repository:** <https://github.com/Vicky5404/lead-tracker>

## Contents

- [About the project](#about-the-project)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Available scripts](#available-scripts)
- [Database](#database)
- [API reference](#api-reference)
- [Validation rules](#validation-rules)
- [Testing](#testing)
- [Key engineering decisions](#key-engineering-decisions)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Limitations and possible improvements](#limitations-and-possible-improvements)
- [Author](#author)

## About the project

A lead is a potential customer. Lead Tracker keeps each lead's name, email, phone number and current status in one place, so it is clear who has been contacted and who still needs attention.

Every lead has one of five statuses:

| Status | Typical meaning |
| --- | --- |
| `New` | Just added, not contacted yet (the default) |
| `Contacted` | Someone has reached out |
| `Qualified` | A good fit worth pursuing |
| `Won` | Became a customer |
| `Lost` | Did not go ahead |

A lead can move from any status to any other, so mistakes are easy to correct.

The project has two independent parts: a React client in `client/` and a REST API in `server/`, backed by PostgreSQL.

## Features

**Managing leads**

- Add a lead through a modal form that shows an error beside each invalid field.
- See all leads in a table, newest first.
- Change a lead's status directly in the table. The change is saved immediately.
- Duplicate email addresses are rejected, regardless of letter case.

**Finding leads**

- Search by name, email or phone number. Phone searches ignore formatting, so `(555) 123` finds `+15551234567`.
- Filter by status, alone or combined with a search.
- Search waits 300 ms after typing stops, so it does not send a request for every key press.

**User experience**

- Separate screens for loading, no leads, no matching results and errors, with a retry button on errors.
- Short notifications confirm a change or explain why it failed.
- Responsive layout: on narrow screens each table row becomes a card.
- Accessibility support: labelled controls, screen reader announcements, managed keyboard focus and reduced motion.

## Tech stack

### Client

| Technology | Version | Why it is used |
| --- | --- | --- |
| [React](https://react.dev/) | 19 | Builds the interface from components |
| [TypeScript](https://www.typescriptlang.org/) | 7 | Catches type errors before the code runs |
| [Vite](https://vite.dev/) | 8 | Development server and production build |
| Plain CSS | – | One stylesheet, with no UI library to install or learn |
| Fetch API | – | Built into the browser, so no HTTP library is needed |

### Server

| Technology | Version | Why it is used |
| --- | --- | --- |
| [Node.js](https://nodejs.org/) | 22 | Runs the API |
| [Express](https://expressjs.com/) | 5 | Routing and middleware; version 5 forwards errors from async handlers automatically |
| [TypeScript](https://www.typescriptlang.org/) | 7 | Strict typing across all layers |
| [Prisma](https://www.prisma.io/) | 7 | Database schema, migrations and typed queries |
| [Zod](https://zod.dev/) | 4 | Validates and cleans every request |
| [cors](https://github.com/expressjs/cors) | 2 | Limits which websites can call the API from a browser |

### Database

| Technology | Why it is used |
| --- | --- |
| [PostgreSQL](https://www.postgresql.org/) | Relational database that enforces unique emails and valid statuses itself |

### Testing and development

| Technology | Why it is used |
| --- | --- |
| [Vitest](https://vitest.dev/) | Test runner for both the client and the server |
| [Supertest](https://github.com/forwardemail/supertest) | Sends real HTTP requests to the Express app in tests |
| [React Testing Library](https://testing-library.com/react) | Tests the interface the way a person uses it |
| [jsdom](https://github.com/jsdom/jsdom) | Provides a browser-like environment for client tests |
| [tsx](https://tsx.is/) | Runs the TypeScript server and restarts it when a file changes |

## Architecture

```text
Browser
  │
  ▼
React client (localhost:5173)
  │   HTTP + JSON
  ▼
Express API (localhost:4000)
  │
  ├─ Routes        match the URL and HTTP method
  ├─ Controllers   read the request and send the response
  ├─ Validators    check and clean the input with Zod
  └─ Services      apply the rules and query the database
  │
  ▼
Prisma ──► PostgreSQL
```

For example, when someone adds a lead:

1. The form checks the values in the browser and shows any mistakes without a request.
2. The client sends `POST /api/leads` to the API.
3. The controller validates the body again with Zod, because browser checks can be bypassed.
4. The service saves the lead through Prisma. PostgreSQL rejects the insert if the email already exists.
5. The API returns the new lead with status `201`, or an error in a consistent format.
6. The client shows a notification and reloads the list.

## Project structure

```text
lead-tracker/
├── client/                          React application
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── AddLeadModal.tsx     Form for adding a lead
│   │   │   ├── Icon.tsx             SVG icons
│   │   │   └── LeadTable.tsx        Lead table and status selector
│   │   ├── services/lead.service.ts All calls to the API
│   │   ├── types/lead.ts            Shared client types
│   │   ├── validators/              Form validation
│   │   ├── App.tsx                  Main screen, search, filter and state
│   │   ├── index.css                All styles
│   │   └── main.tsx                 Entry point
│   ├── tests/                       Component tests
│   ├── .env.example
│   └── vite.config.ts
│
├── server/                          REST API
│   ├── prisma/
│   │   ├── migrations/              SQL migrations
│   │   └── schema.prisma            Database schema
│   ├── src/
│   │   ├── controllers/             Request and response handling
│   │   ├── routes/                  URL definitions
│   │   ├── services/                Rules and database queries
│   │   ├── validators/              Zod schemas
│   │   ├── app.ts                   Express app and CORS; Vercel runs this file
│   │   ├── db.ts                    Shared Prisma client
│   │   ├── errors.ts                Error handling
│   │   └── index.ts                 Starts the server outside Vercel
│   ├── tests/                       API integration tests
│   ├── .env.example
│   ├── prisma7.config.ts            Prisma settings for the main database
│   ├── prisma7.test.config.ts       Prisma settings for the test database
│   └── vitest.config.ts
│
├── README.md
└── vercel.json                      Vercel services and routing
```

## Local setup

### Prerequisites

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 22.12 or a later 22.x release, which includes npm
- PostgreSQL, either through [Docker](https://www.docker.com/) or [installed directly](https://www.postgresql.org/download/)

The client and server have separate dependencies, so run each `npm` command inside the folder shown.

### 1. Clone the repository

```bash
git clone https://github.com/Vicky5404/lead-tracker.git
cd lead-tracker
```

### 2. Create the databases

The app uses two databases: `lead_tracker` for the app and `lead_tracker_test` for the automated tests, which delete data.

**With Docker:**

```bash
docker run --name lead-tracker-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=lead_tracker -p 5432:5432 -d postgres:18-alpine
```

Wait a few seconds for PostgreSQL to start, then create the test database:

```bash
docker exec lead-tracker-db createdb -U postgres lead_tracker_test
```

After restarting your computer, start the same container again with `docker start lead-tracker-db`.

**With PostgreSQL installed directly**, run these statements in `psql` or pgAdmin:

```sql
CREATE DATABASE lead_tracker;
CREATE DATABASE lead_tracker_test;
```

### 3. Set up and start the server

```bash
cd server
npm install
cp .env.example .env
```

In the Windows Command Prompt, use `copy` instead of `cp`.

The values in `.env` already match the Docker command above. If your PostgreSQL username, password or port is different, edit `DATABASE_URL` and `TEST_DATABASE_URL`.

Create the tables, then start the API:

```bash
npm run db:migrate
npm run dev
```

The API runs at <http://localhost:4000>. Open <http://localhost:4000/api/health> to check it; the response should be `{"status":"ok"}`.

### 4. Set up and start the client

Leave the server running and open a second terminal in the `lead-tracker` folder:

```bash
cd client
npm install
npm run dev
```

The development server forwards `/api` requests to <http://localhost:4000>, so the client needs no `.env` file.

Open <http://localhost:5173> and select **Add Lead** to create your first lead.

## Environment variables

Real values go in `.env` files, which Git ignores. Only the `.env.example` files are committed.

### Server (`server/.env`)

| Variable | Required | Purpose | Local value |
| --- | --- | --- | --- |
| `PORT` | No | Port the API listens on; defaults to `4000` | `4000` |
| `CLIENT_URL` | Yes | Websites allowed to call the API from a browser, separated by commas; wildcards are not supported | `http://localhost:5173,http://localhost:4173` |
| `DATABASE_URL` | Yes | Main PostgreSQL database | `postgresql://postgres:postgres@localhost:5432/lead_tracker` |
| `TEST_DATABASE_URL` | For tests | Separate database for automated tests | `postgresql://postgres:postgres@localhost:5432/lead_tracker_test` |

### Client (`client/.env`)

| Variable | Required | Purpose | Local value |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | Base URL of the API, only if it runs on another address; by default the client uses `/api` on its own address | Empty |

Vite places `VITE_API_URL` in the public JavaScript bundle, so it must never contain a secret. Restart or rebuild the client after changing it.

## Available scripts

### Server (run inside `server/`)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and restarts it when a file changes |
| `npm run build` | Compiles TypeScript into `dist/` |
| `npm start` | Runs the compiled API; build first |
| `npm test` | Checks types and runs the API tests |
| `npm run db:migrate` | Applies migrations to the main database and creates one if the schema changed |
| `npm run db:migrate:test` | Applies migrations to the test database; `npm test` does this automatically |

`npm install` also generates the Prisma client.

### Client (run inside `client/`)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server on port 5173 |
| `npm run build` | Checks types and creates a production build in `dist/` |
| `npm start` | Previews the production build on port 4173; build first |
| `npm test` | Checks types and runs the component tests |

## Database

The app has one table, `Lead`:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key, generated automatically |
| `name` | Text | Required |
| `email` | Text | Required and unique |
| `phone` | Text | Required; stored as digits with an optional leading `+` |
| `status` | `LeadStatus` enum | `New`, `Contacted`, `Qualified`, `Won` or `Lost`; defaults to `New` |
| `createdAt` | Timestamp with time zone | Set automatically |

`email` has a unique index that prevents duplicates. `createdAt` has an index that supports listing the newest leads first.

The schema is defined in [`server/prisma/schema.prisma`](server/prisma/schema.prisma).

## API reference

The local base URL is `http://localhost:4000`. Requests and responses use JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check that the API is running |
| `GET` | `/api/leads` | List leads, with optional search and filter |
| `POST` | `/api/leads` | Create a lead |
| `PATCH` | `/api/leads/:id/status` | Change a lead's status |

### List leads

`GET /api/leads`

| Query parameter | Required | Description |
| --- | --- | --- |
| `search` | No | Text to find in the name, email or phone; up to 254 characters |
| `status` | No | One exact status, such as `Qualified` |

When both are given, a lead must match both. For example, `GET /api/leads?search=ada&status=New` returns `200 OK`:

```json
[
  {
    "id": "3f0c8f0e-6d0b-4b0e-9a55-0d1c4a3f7b21",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "phone": "+15551234567",
    "status": "New",
    "createdAt": "2026-12-30T10:15:00.000Z"
  }
]
```

If nothing matches, the response is an empty array.

### Create a lead

`POST /api/leads`

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "phone": "+1 (555) 123-4567"
}
```

Returns `201 Created` with the new lead. Every new lead starts as `New`.

### Update a status

`PATCH /api/leads/:id/status`

```json
{
  "status": "Contacted"
}
```

Returns `200 OK` with the updated lead.

### Errors

Every error has the same shape. `fields` appears only for validation errors:

```json
{
  "error": {
    "message": "Invalid input",
    "fields": {
      "email": "Enter a valid email address"
    }
  }
}
```

| Status | When it happens |
| --- | --- |
| `400` | The input is invalid or the body is not valid JSON |
| `404` | The lead or route does not exist |
| `409` | A lead with this email already exists |
| `500` | Unexpected server error; details are logged on the server and not sent to the client |

## Validation rules

| Field | Rules |
| --- | --- |
| Name | Required, up to 100 characters |
| Email | Required, valid format, up to 254 characters, unique; saved in lowercase |
| Phone | Required, 7 to 15 digits; may contain spaces, `-`, `(`, `)` and a leading `+` |
| Status | Must be one of the five statuses |

Spaces at the start and end of text fields are removed. The client checks the form for quick feedback, but the server always makes the final decision.

## Testing

The server tests need PostgreSQL to be running and `TEST_DATABASE_URL` to be set. The client tests need neither a server nor a database.

```bash
cd server
npm test
```

```bash
cd client
npm test
```

| Suite | Tests | What it covers |
| --- | --- | --- |
| Server | 36 | Creating, listing, searching, filtering and updating leads; validation; duplicates; error responses; CORS |
| Client | 19 | Lead list, add form, status changes, loading/empty/error states, clearing filters, retry and keyboard focus |

Server tests send HTTP requests through the real Express app to a real PostgreSQL database, so they also cover the queries and constraints. They delete all leads in the test database, so the test run refuses to start if `TEST_DATABASE_URL` is missing or points to the same database as `DATABASE_URL`.

## Key engineering decisions

- **Separate layers on the server.** Routes, controllers, services and validators each have one job, which makes the code easier to follow and change.
- **The database enforces uniqueness.** Checking for an email before inserting would leave a gap in which two simultaneous requests could both succeed. The unique index closes that gap, and the API turns the failure into a `409` response.
- **Status is a database enum.** PostgreSQL rejects an invalid status even if it comes from a bug or a manual edit.
- **Status changes use one query.** The service updates the lead directly instead of finding it first, which avoids an extra query and a race condition.
- **Phone numbers are stored without formatting.** Different ways of typing the same number are saved identically, and search can ignore punctuation.
- **Search treats `%` and `_` as ordinary characters.** They are wildcards in SQL, so they are escaped before the query runs.
- **Outdated requests are cancelled.** A slow response to an old search cannot replace newer results.
- **Configuration errors stop the server at startup.** A missing database URL or invalid `CLIENT_URL` gives a clear message instead of a confusing failure later.
- **Few dependencies.** React state, the Fetch API, the native `<dialog>` element and plain CSS are enough for an app of this size.

## Deployment

The client and server deploy together as one [Vercel](https://vercel.com/) project with two [services](https://vercel.com/docs/services), defined in [`vercel.json`](vercel.json). They share one domain:

| Path | Service | Folder |
| --- | --- | --- |
| `/api/*` | `server` | `server/` |
| Everything else | `client` | `client/` |

Vercel passes the full path on, so the server's routes include `/api`. The browser calls the API directly, so the server has to be public and no service binding is needed.

1. Create a PostgreSQL database, for example on [Neon](https://neon.tech/), and copy its connection string.
2. Import the repository in Vercel and keep the project's **Root Directory** at the repository root.
3. Set these environment variables in the Vercel project. Leave `VITE_API_URL` unset.

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | The database's connection string |
   | `CLIENT_URL` | The project's URL, such as `https://your-project.vercel.app`; the server does not start without it |

Each production deployment applies new database migrations before it goes live. Preview deployments do not, because they may share the production database. Migrations use `DATABASE_URL_UNPOOLED` when it is set, as Neon's Vercel integration does, and `DATABASE_URL` otherwise.

To run both services locally the way Vercel does, install the [Vercel CLI](https://vercel.com/docs/cli), copy `DATABASE_URL` and `CLIENT_URL` from `server/.env` into a `.env` file in the repository root, and run this there. If `client/.env` exists, empty its `VITE_API_URL` first.

```bash
vercel dev --local
```

## Troubleshooting

| Problem | Solution |
| --- | --- |
| `DATABASE_URL is not set` or `CLIENT_URL is not set` | Create `server/.env` from `server/.env.example` |
| Prisma cannot reach the database | Check that PostgreSQL is running (`docker start lead-tracker-db`) and that the port in `DATABASE_URL` is correct |
| Port 5432 is already in use | In the `docker run` command use `-p 5433:5432`, then change the port to `5433` in both database URLs. If Docker already created the container, remove it first with `docker rm lead-tracker-db` |
| Port 4000 is already in use | Change `PORT` in `server/.env`, set `VITE_API_URL` in `client/.env` to match, such as `http://localhost:4001`, and restart both |
| Port 5173 is already in use | Stop the other program. The client does not switch ports automatically because, when `VITE_API_URL` is set, the API only accepts the addresses in `CLIENT_URL` |
| The page says `Could not reach the server` | Check that the API is running. If `VITE_API_URL` is set, check that it is correct and that `CLIENT_URL` includes the client's address |
| Client tests report `failed to find the current suite` on Windows | Open the folder with an uppercase drive letter, such as `cd C:\path\to\lead-tracker\client` |

## Limitations and possible improvements

The project focuses on creating, listing, searching and updating leads. It does not currently include:

- **Sign-in or user accounts.** Anyone who can reach the API can read and change leads, so add authentication before storing real customer data.
- **Pagination.** All matching leads are returned at once, which would become slow with a large number of leads.
- **Editing or deleting leads.** Only the status can be changed after a lead is created.
- **Notes and status history.** Only the current status is stored.

## Author

**Vikram Patter**
GitHub: [@Vicky5404](https://github.com/Vicky5404)
