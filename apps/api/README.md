# EpiVerse API

REST API of EpiVerse, built with NestJS 12 and TypeScript. It serves the web and mobile clients (`apps/app`) under the `/api` prefix.

Owner: Eckson Glitho (backend). Architecture reference: DOC-014 (modular monolith).

## Stack

| Concern | Choice |
|---|---|
| Framework | NestJS 12 (CommonJS build) |
| Language | TypeScript 6, `strict` mode |
| Configuration | `@nestjs/config`, validated with `class-validator` |
| API docs | `@nestjs/swagger` (OpenAPI 3) |
| Tests | Jest 30 + Supertest |
| Password hashing | Argon2id (`@node-rs/argon2`) |
| Lint / format | oxlint, Prettier |
| Database | PostgreSQL 17 + pgvector, Prisma 7 (`pg` driver adapter) |
| Cache (upcoming) | Redis |

## Prerequisites

- **Node.js 24.9 or later** (same major version as the CI and the Docker image). Nest 12 is published as ES modules; Jest can only load them through `require(esm)`, which needs Node 24.9+.
- npm (the lockfile is committed; the CI runs `npm ci`).

## Getting started

```bash
# From the repository root: start PostgreSQL and Redis
docker compose up -d postgres redis

# Then in apps/api
cd apps/api
cp .env.example .env       # local values matching docker-compose.yml
npm ci
npx prisma generate        # generates the client in src/generated (not committed)
npx prisma migrate deploy  # creates the tables
npm run start:dev
```

Then check that the API is up:

```bash
curl http://localhost:3000/api/health
# {"status":"ok"}
```

Local PostgreSQL and Redis are started from the repository root with Docker Compose; see `infra/README.md`, section 1.

## Configuration

The API validates its environment on startup and **refuses to start** if a variable is missing or invalid, listing every problem at once:

```
Error: Invalid configuration:
- NODE_ENV : NODE_ENV must be one of the following values: development, test, production
- PORT : PORT must be an integer number
```

Variables are read from the process environment and, in local development, from `apps/api/.env` (never committed).

| Variable | Required | Default | Rule |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `test` or `production` |
| `PORT` | No | `3000` | Integer from 1 to 65535, digits only (`" 8080 "` and `"3000abc"` are rejected) |
| `DATABASE_URL` | Yes | — | PostgreSQL connection URL (`postgresql://` or `postgres://`) |
| `RATE_LIMIT_TTL_SECONDS` | No | `60` | Length of the rate limit window. Integer of at least 1 |
| `RATE_LIMIT_MAX` | No | `100` | Requests allowed per window on a route. Integer of at least 1 |
| `AUTH_RATE_LIMIT_MAX` | No | `30` | Same, on routes marked `@AuthRateLimit()`. Integer of at least 1 |
| `LOGIN_FAILURE_MAX` | No | `5` | Failed logins allowed per account and client address within the window below. Integer of at least 1 |
| `LOGIN_FAILURE_WINDOW_MINUTES` | No | `15` | Length of that window, in minutes. Integer of at least 1 |
| `TRUST_PROXY_HOPS` | No | `0` | Number of reverse proxies in front of the API. Integer of at least 0 |
| `SESSION_TTL_HOURS` | No | `168` | Lifetime of a session after login, in hours (7 days). Integer of at least 1 |
| `CGU_VERSION` | No | `1.0` | Version of the terms of use accepted at registration. 1 to 20 characters |

The rules live in `src/config/env.validation.ts`. A new variable is added there, with its tests, in the same change as the code that first uses it (`REDIS_URL` will come with Redis).

Read configuration through `ConfigService`, never through `process.env`:

```ts
const config = app.get(ConfigService<EnvironmentVariables, true>);
const port = config.get('PORT', { infer: true }); // typed as number
```

## Database

- `prisma/schema.prisma` describes the tables for the Prisma client; `prisma/migrations/` holds the SQL applied to every database.
- `0_init` is a copy of `docs/database/schema.sql`: Prisma cannot express pgvector columns, check constraints, expression indexes (such as the case-insensitive unique email) or comments, so the first migration keeps the original SQL.
- Code reaches the database through `PrismaService` (`src/prisma/`), which is global: inject it in any module.
- Changing the schema: edit `schema.prisma`, run `npx prisma migrate dev --name <change>`, review the generated SQL, commit both.
- A database that already has the tables (loaded from `schema.sql` by hand) is marked as migrated once with `npx prisma migrate resolve --applied 0_init`.
- Prisma is pinned to an exact version (7.10.1). Upgrading is a dedicated change, done only on a stable release.

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | Start in watch mode |
| `npm run build` | Compile to `dist/` (`dist/main.js` is the container entry point) |
| `npm run start:prod` | Run the compiled build |
| `npm run test` | Unit tests (`src/**/*.spec.ts`) |
| `npm run test:e2e` | End-to-end tests (`test/**/*.e2e-spec.ts`) |
| `npm run test:cov` | Unit tests with coverage report in `coverage/` |
| `npm run lint` | oxlint on `src/` and `test/` |
| `npm run format` | Prettier on `src/` and `test/` |

Test scripts run Jest through `node --experimental-vm-modules`: without this flag, Jest cannot load the ES modules published by Nest 12. The `node … jest.js` form works on Windows and Linux alike.

## Project structure

```
src/
  main.ts               Entry point: creates the app, applies configureApp, listens on PORT
  app.setup.ts          configureApp(): app-wide settings shared by main.ts and e2e tests
  app.module.ts         Root module: assembles the feature modules
  common/               Shared contracts: AllExceptionsFilter, ErrorResponseDto
  config/               Environment validation (EnvironmentVariables, validateEnv)
  security/             PasswordService (Argon2id), the @IsPassword() rule, rate limiting
  auth/                 Account registration (POST /api/auth/register)
  health/               GET /api/health (liveness check)
  prisma/               PrismaModule (global) and PrismaService
  generated/prisma/     Prisma client, generated by `npx prisma generate` (not committed)
prisma/
  schema.prisma         Prisma models
  migrations/           SQL migrations, applied by `prisma migrate deploy`
test/
  *.e2e-spec.ts         HTTP tests against the full application
```

Each business domain gets its own Nest module (`auth`, `users`, `events`, …), following the modular monolith of DOC-014.

## Passwords

- Passwords are never stored, logged or returned: only their Argon2id hash is kept, through `PasswordService` (`src/security/`).
- Settings: 19 MiB of memory, 2 iterations, 1 thread (OWASP minimum for Argon2id). They are written in the code so that a library update cannot lower them; each hash stores its own settings and salt.
- `verify(password, hash)` returns `false` for a wrong password and for an unreadable hash; it never throws.
- Every DTO field that receives a new password uses `@IsPassword()`: 8 to 128 characters, at least one uppercase letter and one digit. The upper limit keeps hashing cost bounded.

## Accounts

`POST /api/auth/register` creates a personal account (FR-AUTH-001). Choosing a path (student, mentor, organization) and the matching role come in a later step: a new account has no role.

| Field | Rule |
|---|---|
| `email` | Valid email, at most 255 characters. Trimmed and stored in lowercase. |
| `password` | `@IsPassword()` (see Passwords). |
| `firstName`, `lastName` | Required, 1 to 50 characters once surrounding spaces are removed. |
| `cguVersion` | The version of the terms of use the user accepted, as served by `GET /api/auth/cgu`. Any other version gets 400 `The terms of use have changed: accept the current version`. The acceptance is recorded in `user_cgu_acceptance` with its date, in the same statement as the account (FR-AUTH-001). |

| Response | When |
|---|---|
| 201 with `{ id, email, firstName, lastName }` | Account created. `id` is the public UUID, never the internal numeric id. |
| 400 | Invalid or unknown field. No account is created. |
| 409 `An account already exists with this email` | The email is taken, whatever its letter case. Nothing about the existing account is returned. |
| 429 | Too many attempts (`@AuthRateLimit()`). |

- The unique index on `lower(email)` decides between duplicates, so two simultaneous requests cannot create two accounts.

### Known limits

- The 409 tells whether an email is registered (account enumeration). Accepted for now and slowed down by the rate limit. Sending an email to the existing owner instead would remove it, once email delivery exists (EPI-53).
- `GET /api/auth/cgu` returns `{ version }`, the current terms of use version (`CGU_VERSION`). When the terms change, the new text and the new `CGU_VERSION` are deployed together; existing accounts then accept the new version through `POST /api/auth/cgu/accept` (see Sessions).

## Sessions

`POST /api/auth/login` opens a session (EPI-57). The client then sends the token on every protected request as `Authorization: Bearer <token>`.

| Route | Response | When |
|---|---|---|
| `POST /api/auth/login` | 200 with `{ token, expiresAt }` | Right email and password, account active and not deleted. |
| | 400 | Invalid or unknown field. |
| | 401 `Invalid email or password` | Unknown email, wrong password, deactivated or deleted account: always the same answer. |
| | 429 with `Retry-After` | Too many requests from the address (`@AuthRateLimit()`), or too many failed logins for this account from this address (see Rate limiting). |
| `GET /api/auth/me` | 200 with `{ id, email, firstName, lastName, cguAccepted, roles }` | Valid session. `cguAccepted` is false when the current terms of use are not accepted yet; `roles` lists role names (empty until a path is chosen). |
| `POST /api/auth/cgu/accept` with `{ version }` | 204 | Records the acceptance of the current terms of use (version and date). Accepting again keeps the first date. |
| | 400 `The terms of use have changed: accept the current version` | `version` is not the current one. |
| `POST /api/auth/logout` | 204 | The session is revoked. The other sessions of the account stay open. |
| Every protected route | 401 `Authentication required` | Missing, malformed, unknown, revoked or expired token, or account deactivated or deleted since login: always the same answer. |

- The token is 32 random bytes (base64url). The API returns it once and stores only its SHA-256 hash in `user_session`, so a database leak does not give working tokens.
- Every request checks the session in the database, so a logout or a deactivated account takes effect at once.
- A session lasts `SESSION_TTL_HOURS` (7 days by default) and is not extended by use.
- A logout keeps the row with `revoked_at` set, so the session history stays readable.
- An unknown email is checked against a dummy Argon2 hash, so both failures take the same time and the response time does not reveal which emails have an account.
- A route is protected with `@UseGuards(SessionGuard)`; `@CurrentAccount()` reads the account, `@CurrentSessionId()` the session and `@CurrentUserId()` the internal account id (never returned to the client).
- When the terms of use change (`CGU_VERSION`), an account that has not accepted the new version gets 403 `The current terms of use must be accepted` on every protected route, except those marked `@AllowPendingCgu()`: `GET /api/auth/me`, `POST /api/auth/cgu/accept` and `POST /api/auth/logout`. Login still works, so the client can show the new terms (EPI-490).

### Known limits

- The token is sent in a header. A cookie for the web client (`HttpOnly`, `Secure`, `SameSite`) may come later with the front team.
- `last_used_at`, `ip_address` and `user_agent` of `user_session` are not filled yet. They will be needed for a list of active sessions.
- No route revokes all the sessions of an account yet (for a password change or a stolen device).
- Expired and revoked rows are never deleted; a cleanup job will be needed.

## Paths

After registration, the user chooses a path (Soumia's workflow, EPI-42). A new account has no role until then.

| Route | Response | When |
|---|---|---|
| `POST /api/me/paths/student` | 200 with the account as `GET /api/auth/me` shows it | Gives the `student` role and an empty `student_profile`, without approval. Choosing it again changes nothing and keeps the profile. |
| | 401 / 403 | No valid session, or current terms of use not accepted (see Sessions). |

- The `student` role is seeded by the fixtures; the API creates it if a fresh database does not have it.
- The role, the link, the profile and the school (see Student profile) are written in one transaction.

### Known limits

- Mentor and organization paths need an approval and wait for role requests in the schema (EPI-41). A pending applicant must then see only a waiting page (Soumia).
- Nothing stops a student from also requesting another path; how roles combine is EPI-93.
- Two simultaneous first calls on a database without the `student` role could make one of them fail with 500 (unique role name). The fixtures seed the role, so it only concerns an empty database.

## Student profile

Module `src/profiles/` (#201). The profile is created empty by the student path; these routes read and fill it.

| Route | Response | When |
|---|---|---|
| `GET /api/me/student-profile` | 200 `{ yearLevel, graduationYear, city, bio, school, program, visibility }` | Fields are `null` until filled. `school` is `{ id, name, verified }`. |
| `PATCH /api/me/student-profile` | 200 with the saved profile | Saves only the fields sent; `null` or blank text clears a field. `programId` takes the public id of a program; `visibility` takes `public`, `school` or `private`. |
| | 400 | Year level outside 1 to 8, graduation year outside 2000 to 2100, city over 100 or bio over 2000 characters, unknown field; a program that is unknown, closed or of another school, or an account without school. Nothing is saved. |
| | 404 | The student path was not chosen. |
| | 401 / 403 | No valid session, or current terms of use not accepted (see Sessions). |

### Interests

| Route | Response | When |
|---|---|---|
| `GET /api/interests` | 200 `[{ id, label }]` sorted by label | The interests one can choose; they come from the seed data (`data/fixtures`). |
| `GET /api/me/interests` | 200 `[{ id, label }]` | The interests of the account, any role. |
| `PUT /api/me/interests` | 200 with the saved list | `{ interestIds: [4, 7] }` replaces the whole list; `[]` clears it. |
| | 400 | Not a list of unique whole numbers, more than 20 ids, or an id that does not exist (`Unknown interest: 99`); nothing changes. |
| | 401 / 403 | No valid session, or current terms of use not accepted. |

### School and program (#155)

| Route | Response | When |
|---|---|---|
| `GET /api/schools` | 200 `[{ id, name }]` sorted by name | `id` is the public UUID of the school. |
| `GET /api/schools/{id}/programs` | 200 `[{ id, name }]` sorted by name | Open programs only. 404 for an unknown school, 400 if the id is not a UUID. |

- **Membership.** When the student path is chosen, the account is attached to the school whose `school.domain` is the domain of its e-mail (whole domain, case ignored: `a.epitech.eu` does not match `epitech.eu`). A school already set is kept.
- **Verified** (`school.verified`) means the e-mail address is verified, which proves the account owns an address of that domain.
- A student chooses a program only among the open programs of their own school (`student_profile.program_id`, checked by the API as the schema asks).

### Visibility (FR-PRO-002)

| Route | Response | When |
|---|---|---|
| `GET /api/students/{id}` | 200 `{ id, firstName, lastName, yearLevel, graduationYear, city, bio, school, program, interests }` | Another student's profile, never with the e-mail. |
| | 404 `Unknown student` | Unknown account, not a student, or a profile this account may not see: the same answer, so nothing can be inferred from an id. |

- **Private by default** (`users.visibility`, as the requirement asks: no outside view unless the owner allows it). The owner always sees their own profile.
- `public`: every logged-in user. `school`: members of the same school whose e-mail is verified, so typing an address of the domain is not enough. `private`: nobody else.
- One setting covers the whole profile; per-category settings would need new columns (data team).

### Not done yet

- Skills, experiences and projects: waiting for their tables (data team).

## Mentoring

Module `src/mentoring/` (#161, requirements FR-MEN-001 to 003). Becoming a mentor is voluntary: no approval (FR-MEN-001).

| Route | Response | When |
|---|---|---|
| `PUT /api/me/mentor-profile` | 200 `{ headline, bio, isAvailable, maxMentees }` | Creates or replaces the sheet and gives the `mentor` role. A theme (`headline`, up to 255) and a description (`bio`, up to 2000) are required. |
| `GET /api/me/mentor-profile` | 200, or 404 `No mentor profile` | |
| `DELETE /api/me/mentor-profile` | 204 | Deletes the sheet, its requests and the `mentor` role. To stop for a while, set `isAvailable: false`. |
| `GET /api/mentors?q=` | 200 `[{ id, firstName, lastName, headline, bio }]` | Available mentors with room left, sorted by last then first name; `q` searches the theme and description (first 100 characters). No e-mail. Publishing a sheet makes the name visible to logged-in users. |
| `GET /api/mentors/{id}` | 200, or 404 `Unknown mentor` | Paused, full or unknown mentors answer 404. |
| `POST /api/mentors/{id}/requests` | 201 with the request | `{ message? }` up to 1000. 403 if the account is not a student, 400 to oneself, 409 if a request is already open or the mentor is full. |
| `GET /api/me/mentoring-requests` | 200 `{ sent, received }` | Newest first. |
| `POST /api/mentoring-requests/{id}/accept` or `/decline` | 200 | The mentor only. |
| `POST /api/mentoring-requests/{id}/cancel` | 200 | The student only. |
| | 404 / 409 | Not a request of this account in that role; not pending any more. |

- **Contact details.** E-mail addresses of both sides are returned only once the request is accepted.
- **Traced.** Creating, accepting, declining and withdrawing write `mentoring_request.<status>` to `audit_log`, with the account that acted.
- **Capacity.** `maxMentees` counts accepted requests; a full mentor is hidden and refuses new requests.

### Known limits

- Two requests sent at the same instant could both pass the open-request check; the risk is a duplicate pending request, not a data leak.
- Notifications to the mentor and the student are not sent yet (notification centre, #174).

## Administration

Module `src/admin/` (#73, requirement FR-ADM-001). Every route needs the `admin` role: `@RequireRole('admin')` with `@UseGuards(SessionGuard, RolesGuard)` (`src/auth/roles.guard.ts`); other accounts get 403 `This action needs the admin role`.

| Route | Response | When |
|---|---|---|
| `GET /api/admin/users?q=&page=` | 200 `{ items, page, pageSize, total }` | 50 accounts per page (page 1 to 10 000); `q` searches the e-mail and names (first 100 characters). Each item: `{ id, email, firstName, lastName, roles, isActive, createdAt }`. |
| `POST /api/admin/users/{id}/roles` | 200 with the account | `{ role }` gives a role. Already there: nothing changes. |
| `DELETE /api/admin/users/{id}/roles/{role}` | 200 with the account | Takes a role. Not there: nothing changes. |
| | 400 | Unknown role; `student` / `mentor`, which follow the user's own choices; `company_rep`, given by approving a recruiter request (see Recruiters). |
| | 403 | Not admin, or a change of one's own roles: no account gives itself a privilege. |
| | 404 | Unknown account. |

- **Audit.** Each real change writes `role.granted` or `role.revoked` to `audit_log`: author (`user_id`), date (`created_at`), account (`entity_id`) and `payload: { role, before, after }`.
- **First admin.** No route creates it. After registering the account, give it the role once in the database. The `admin` role comes with the seed data (`data/fixtures`); on an empty database, add it first with `INSERT INTO role (name) VALUES ('admin');`.

```bash
docker compose exec postgres psql -U epiverse -d epiverse -c \
  "INSERT INTO user_role (user_id, role_id) SELECT u.id, r.id FROM users u, role r WHERE lower(u.email) = 'you@example.com' AND r.name = 'admin';"
```

## Recruiters

Modules `src/recruiters/` and `src/admin/` (#163). A recruiter account is validated by hand: it has no recruiter right until an admin approves it.

| Route | Response | When |
|---|---|---|
| `GET /api/companies` | 200 `[{ id, name }]` sorted by name | |
| `POST /api/me/paths/recruiter` | 200 `{ status: 'pending', company }` | `{ companyId }`. Attaches the account to the company (`users.company_id`) and waits for an admin. The e-mail address must be verified (403 otherwise), so its domain is proven. |
| `GET /api/me/paths/recruiter` | 200 `{ status, company }` | `none`, `pending` or `approved`. |
| | 400 | Unknown company, or an e-mail outside `company.domain` when the company has one. |
| | 409 | A request is already pending or approved. |
| `GET /api/admin/recruiter-requests` | 200 `[{ user, company }]` | Admin only; oldest first. |
| `POST /api/admin/recruiter-requests/{userId}/approve` | 200 | Admin only. Gives `company_rep`. |
| `POST /api/admin/recruiter-requests/{userId}/reject` | 200 | Admin only. Detaches the company; the account can ask again. |
| | 403 / 404 | Not admin or one's own request; no pending request for that account. |

- **Inactive until approved.** Pending means attached to a company without the `company_rep` role, so routes that need that role refuse the account.
- **Audit.** `recruiter.requested` (by the account), `recruiter.approved` and `recruiter.rejected` (by the admin, with `payload: { companyId, before, after }`).
- `company_rep` is never given through `POST /api/admin/users/{id}/roles`: only by approving a request, so a recruiter always has a company.

## Rate limiting

- Every route accepts `RATE_LIMIT_MAX` requests per client and per route during a window of `RATE_LIMIT_TTL_SECONDS`.
- Beyond the limit, the API answers 429 with a `Retry-After` header, in the usual error format. Access returns once the client's block has expired.
- Every login, account recovery and registration route must carry `@AuthRateLimit()`, which applies the stricter `AUTH_RATE_LIMIT_MAX`. Nothing applies it automatically: such a route without the decorator only gets the general limit.
- `GET /api/health` is excluded with `@SkipThrottle()`, because Docker health checks and deployments rely on it.
- Login also counts failed attempts per account and client address: beyond `LOGIN_FAILURE_MAX` failures within `LOGIN_FAILURE_WINDOW_MINUTES` (5 per 15 minutes, NFR-SEC-003), that pair gets 429 with `Retry-After` until the window ends, even with the right password. A successful login clears the count. Unknown emails are counted too, so a 429 does not reveal which accounts exist. Students behind one address each have their own count.

### Client address

Clients are identified by IP address, so the API must know how many proxies stand in front of it. Set `TRUST_PROXY_HOPS` to that number:

| In front of the API | Value |
|---|---|
| Nothing (local development, tests) | `0` |
| Caddy (staging, production) | `1` |

- Too low: every client shares the proxy's address, and so a single limit.
- Too high, or above 0 on an API reachable without the proxy: clients can forge their address through `X-Forwarded-For` and get around the limit.

### Known limits

- Registration and login carry the decorator; account recovery routes do not exist yet and must carry it too.
- The address limit still applies to login and registration: more than `AUTH_RATE_LIMIT_MAX` (30) students logging in or registering within one minute from the school Wi-Fi would be blocked, whatever their own count. It is set high on purpose: guessing one account is already capped by the account limit, so the address limit only slows down trying many accounts from one address. Raise it if a larger group connects at once. An attacker with many addresses is not stopped by it.
- Counters live in the memory of each API process: a restart resets them and several instances do not share them. Redis will be needed before running more than one instance.

## Testing approach

The API is developed test-first (TDD): a failing test describes the behaviour, then the code makes it pass, then it is cleaned up.

- **Unit tests** sit next to the code (`*.spec.ts`) and cover pure logic such as configuration rules, permissions and validation.
- **End-to-end tests** (`test/`) send real HTTP requests with Supertest. They call `configureApp()` so they exercise the same application as production.
- Acceptance criteria of a ticket become test cases.

## API contracts

Rules shared by every route, set up in `configureApp()` (`src/app.setup.ts`) and covered by the e2e tests.

### Documentation

- Interactive docs: `http://localhost:3000/api/docs`. OpenAPI spec (JSON): `/api/docs-json`; clients can generate their types from it. **These endpoints are disabled when `NODE_ENV=production`**, unless `API_DOCS_ENABLED=true` is set deliberately after access review. Server errors log only HTTP status/method, not exception stacks or credentials.
- Every route is documented: `@ApiTags('<domain>')` on the controller, a response DTO (`@ApiOkResponse({ type: … })`, `@ApiCreatedResponse`, …) and `@ApiProperty` on each DTO field. `src/health/` is the reference example.

### Errors

Every error, expected or not, has the same shape (`ErrorResponseDto`):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["email must be an email"],
  "path": "/api/auth/register",
  "timestamp": "2026-10-31T10:00:00.000Z"
}
```

- `message` is a string, or a list of strings for validation errors.
- Throw Nest exceptions (`NotFoundException`, `ConflictException`, …); `AllExceptionsFilter` formats them.
- Any other error becomes a generic 500: its details are logged on the server and never sent to the client.
- `path` never includes the query string.

### Validation

- Each request body is a DTO class decorated with `class-validator`; the global `ValidationPipe` checks it before the controller runs.
- Invalid fields are rejected with a 400 that lists every problem.
- Unknown fields are rejected too (`property role should not exist`), so a client cannot slip in fields such as `role`.
- The body reaches the controller as a DTO instance, and route parameters are converted to their declared types.

## Contract with the infrastructure

Defined in `infra/README.md`, section 2:

- Listens on `PORT` (default 3000), with every route under `/api`.
- `GET /api/health` returns 200; Docker health checks and deployments rely on it.
- `npm run build` produces `dist/main.js`.
- Prisma schema and migrations live in `prisma/`; the container entrypoint runs `prisma migrate deploy`.
- `TRUST_PROXY_HOPS` is set to `1` wherever the API runs behind Caddy.

## Conventions

- Code, tests, comments, error messages and commit messages are written in English.
- Branches `feature/<ticket>-<topic>`, `fix/…`, `docs/…`; commits `type(scope): message`; pull requests to `develop` with a green CI and a review (DOC-013).

## Politique de mots de passe

Pour un mot de passe utilisé comme facteur unique, la validation exige **15 à 128 caractères** et accepte les espaces et phrases de passe, sans règle obligatoire de majuscule ou de chiffre (NIST SP 800-63B-4). **Attention :** cette validation ne remplace pas la comparaison à une liste de mots de passe compromis/fréquents, ni l'anti-abus et l'authentification multifacteur : ces contrôles doivent être ajoutés avec les flux d'inscription/connexion (issue #18). Les mots de passe existants ne sont pas modifiés par ce changement de DTO.
