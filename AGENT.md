# AGENT.md

**Project:** Lead Tracker
**Author:** Vikram Patter
**Repository:** <https://github.com/Vicky5404/lead-tracker>

## Project summary

Lead Tracker is a full-stack web app for managing sales leads. A user can add a lead, list all leads, search by name, email or phone, filter by status, and change a lead's status.

Setup steps and the full API reference are in [README.md](README.md).

## Scope

- Create a lead with a name, email and phone number
- List leads, newest first
- Search and filter leads
- Update a lead's status: `New`, `Contacted`, `Qualified`, `Won` or `Lost`

Sign-in, pagination, deleting leads and editing contact details are outside the current scope.

## Tech stack

| Part | Technologies |
| --- | --- |
| Client | React 19, TypeScript, Vite, plain CSS |
| Server | Node.js 22, Express 5, TypeScript, Prisma 7, Zod 4 |
| Database | PostgreSQL |
| Tests | Vitest, Supertest, React Testing Library |

## Code structure

| Location | Responsibility |
| --- | --- |
| `server/src/routes` | Match URLs and HTTP methods |
| `server/src/controllers` | Read requests and send responses |
| `server/src/validators` | Check and clean input with Zod |
| `server/src/services` | Apply rules and query the database |
| `server/src/errors.ts` | Return every error in one format |
| `server/prisma` | Database schema and migrations |
| `client/src/App.tsx` | Main screen, search, filter and state |
| `client/src/components` | Lead table, add form and icons |
| `client/src/services` | All calls to the API |
| `client/src/validators` | Form validation |

## Code rules

- Keep routes, controllers, services and validators separate.
- Use strict TypeScript without `any`.
- Validate all input on the server, even when the client has already checked it.
- Write comments that explain why, not what.
- Do not add unused code, mock data or unnecessary libraries.
- Keep secrets in `.env` and commit only `.env.example`.
- Use Conventional Commits, with one logical change per commit.

## Checks before a commit

Run these in both `server/` and `client/`:

```bash
npm test
npm run build
```

Server tests need PostgreSQL and a separate `TEST_DATABASE_URL`, because they delete data.

## Key engineering decisions

| Decision | Reason |
| --- | --- |
| Unique index on email | Prevents duplicates even when two requests arrive together |
| Database enum for status | PostgreSQL rejects invalid values from any source |
| Single update query for status | Avoids an extra query and a race condition |
| Phone numbers stored without formatting | The same number is saved consistently and is easy to search |
| `%` and `_` escaped in searches | They are treated as text, not SQL wildcards |
| Search delayed by 300 ms | Avoids a request for every key press |
| Outdated list requests cancelled | A slow response cannot replace newer results |
| List reloaded after a status change | A lead that no longer matches the filter leaves the list |
| Several allowed origins in `CLIENT_URL` | The development and preview clients can both call the API |
| Invalid configuration stops the server | Problems appear at startup with a clear message |
| Separate test database | Tests cannot delete development data |
| React state and plain CSS | Enough for an app of this size, with fewer dependencies |

## Testing

| Suite | Tests | Coverage |
| --- | --- | --- |
| Server | 36 | API endpoints, validation, duplicates, search, filters, errors and CORS |
| Client | 19 | Lead list, add form, status changes, interface states and keyboard focus |

## AI tools used

## Prompts

## AI-generated sections

## Manually written sections
