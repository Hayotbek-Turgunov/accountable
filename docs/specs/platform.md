# Spec: Platform

How the app runs and is built, plus the rules that apply to every kind of record: architecture, schema changes, deleting, errors, sample data, commands and testing. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 3 Worth knowing

- **Two ways to run it, with separate data.** Local development (`npm run dev`) uses a SQLite file on the computer and never touches Supabase (D40). The deployed app, on Render, uses Postgres on Supabase and is the one the team shares. Data in the local file isn't moved to Supabase, which starts with the sample data (S38).
- **Local development works offline after the first run.** The first `npm run dev` downloads the npm and Python packages. After that nothing needs the internet, and the fonts are served with the app. The deployed app needs an internet connection for Supabase (NFR11).
- **Several users, no locking.** If the same record is edited in two tabs or by two people, the last save wins.
- **Deletes are permanent.** There's no undo or trash. To keep a copy of local data, stop the app and copy `data/accountable.db`. Backing up the shared data is up to whoever runs the Supabase project.
- **Built for hundreds of records.** Lists aren't paginated, and the board shows every won and lost deal (C2). Many thousands of records would need changes.
- **"Today" is the date in the team time zone**, not the server's or the computer's clock (D42). Late deals, overdue follow-ups and "this month" all use it.
- **Sample data ages.** Its dates are relative to the day it was loaded, so upcoming follow-ups become overdue over time. `npm run seed` refreshes the local copy. The sample data in Supabase was loaded once and can't be refreshed from the app.
- **The free plan sleeps.** Render's free plan stops the service when it's been idle, so the first request after a quiet spell is slow.
- **Fixed ports.** Locally, the backend uses 8000 and the frontend 5173. If either is taken, `npm run dev` stops with a clear message.
- **Chrome only.** Google Chrome is the only browser supported and tested.

## 4 Decisions

### 4.1 Made by the product owner

- **D21, D32.** Passing tests isn't enough to call the app done. Claude uses it end to end in a real browser, and then the product owner does the same and confirms.
- **D29.** No undo. A delete is final once confirmed.
- **D30.** No data export.
- **D31.** Google Chrome is the only supported browser.
- **D34.** The database schema is managed by migrations, so schema changes keep existing data.
- **D40.** The shared data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases. `npm run dev`, `npm run seed` and `npm run empty` use a local SQLite file, as before, and never touch Supabase, so the shared data can't be wiped by accident. Only the built app uses Supabase.
- **D42.** "Today" means today in one team time zone, set as a setting with a default, not the server's clock. Render runs in UTC, so without this, late deals, overdue follow-ups and "this month" would flip on the wrong day.
- **D43.** The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A `render.yaml` describes it, with the Supabase settings entered in Render, not written in the file.

### 4.2 Raised as concerns during the MVP, dark mode and multi-user

- **C8. The first run needs the internet.** `predev` installs what's missing, so `npm run dev` is still the only command.
- **C20. Supabase's own data API must not expose the tables.** The browser holds the publishable key (D39), and Supabase lets that key read and change any table in the public schema unless row level security is on. So the migrations turn it on for every table on Postgres, with no policies. The backend connects with the database's owner role, which row level security doesn't apply to, so the app still works. Without this, anyone with the key, which is in every browser, could read the whole CRM without signing in.
- **C23. Dates and times are in the team time zone.** Timestamps are stored and shown in it, for everyone, which keeps what the MVP did (local time) and makes it the same on every computer. The setting is `TEAM_TIME_ZONE`, and its default is `America/New_York`, since money is in US dollars (the product owner may want another).

### 4.3 Made by Claude during the multi-user change

- **S38. Supabase gets the sample data once.** It's loaded when the migrations create the database's tables for the first time, the same rule as the local file (FR33). The app decides the database is new when it has none of our tables and no `alembic_version`, not when it has no tables at all, since a Supabase project can hold other tables. After that it's never reloaded, even if the team deletes every record. `npm run seed` and `npm run empty` only work on the local file.
- **S42. `npm run start` rehearses the deployed app.** It builds the frontend and runs the backend the way Render does, serving the built frontend and reading `.env`, so the Supabase sign-in can be tried on this computer (6.10).

## 5.1 Functional

**Data and commands**

- **FR33.** On first start, the app fills a new database with realistic sample data (6.10, S38).
- **FR34.** `npm run seed` resets the local file to fresh sample data. `npm run empty` leaves it an empty CRM. Neither can reach Supabase (D40).
- **FR35.** With an empty CRM, every section shows a short empty message and a way to add the first record.

## 5.2 Non-functional

- **NFR1. Startup:** `npm run dev` starts everything on Mac, Linux and Windows, given Node.js and uv. Once the first run has finished, no internet is needed (C8).
- **NFR2. Persistence:** every change is saved straight away and survives a browser refresh and an app restart.
- **NFR3. Schema changes:** every schema change is an Alembic migration that runs on startup, on SQLite and on Postgres, and keeps existing data (D34).
- **NFR4. Scale:** stays responsive with hundreds of records of each kind. Every screen should load in under a second on a normal laptop.
- **NFR5. Browser and screen:** Google Chrome, in light and dark mode, designed for laptop and desktop screens from 1280px wide and still usable at 1024px.
- **NFR8. Quality:** no errors in the browser console on any screen. `npm test` passes.
- **NFR9. Test isolation:** tests use their own SQLite databases and never change the user's data or touch Supabase.
- **NFR10. Acceptance:** Claude checks the app end to end in Chrome, screen by screen and in both modes, and the product owner then confirms (D21, D32). That includes the built app signed in against Supabase (6.12).
- **NFR11. Deployment:** the built app runs as one Render web service (D43). It needs an internet connection, for Supabase. The shared data is only reached by the backend, which is the only thing that holds the database address.
- **NFR12. Isolation from Supabase:** `npm run check`, `npm run dev` and the tests never touch Supabase, whether or not `.env` holds its settings. CI needs no secrets.
- **NFR13. Speed of unit tests:** every unit test, old and new, runs in under a second on a development computer, because CI runs on a much slower machine.

## 6.1 Architecture

Local development:

```
Chrome  ->  Vite dev server :5173 (React app)  --/api proxy-->  FastAPI :8000  ->  SQLAlchemy Core  ->  data/accountable.db (SQLite)
```

Deployed on Render (and `npm run start`):

```
Chrome  ->  Render web service (FastAPI: the built React app and /api)  ->  SQLAlchemy Core  ->  Postgres on Supabase
Chrome  ->  Supabase Auth (sign-in, with the publishable key)
```

- **Frontend** (`frontend/`): React and TypeScript, with React Router for pages, TanStack Query for fetching, TanStack Table for tables, Recharts for charts, dnd-kit for the board, Lucide for icons and Fontsource for fonts. The Supabase sign-in library (`@supabase/supabase-js`) is loaded only when `GET /api/config` says the app is in Supabase mode, so the local app and most unit tests never load it. In local mode the token is kept in the browser's local storage under `accountable-local-token`.
- **Backend** (`backend/`): FastAPI with Pydantic models for request bodies, SQLAlchemy Core tables and Alembic migrations. The business rules (6.3) live here. The frontend repeats only the stage probabilities, expected revenue and late rule, so that forms and the board can update before the server answers.
- **Two entry points:** `app.local:app` is the local app, used by `npm run dev`, the tests and ui-check, and `app.main:app` is the deployed one, used by Render and `npm run start`. Both are made by `create_app(local, frontend_dir=None)` in `backend/app/main.py`. Which one runs is decided by the command that starts it, never by a setting, so nothing in `.env` or on Render can turn the local sign-in on (C18). `create_app` mounts every route except the public ones (`GET /api/health`, `GET /api/config`, and the local app's `POST /api/local/sign-in`) behind the token check, so a new router can't be added without it.
- **Database:** locally, `data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable points elsewhere. Deployed, Postgres on Supabase, at `DATABASE_URL`, through the psycopg driver (a `postgresql://` address is accepted and rewritten). The local app reads only `ACCOUNTABLE_DB` and the deployed one reads only `DATABASE_URL`, so a `DATABASE_URL` in `.env` can't send development or the tests to Supabase (NFR12). On Postgres, each connection is checked before use, since Supabase drops idle ones, and statements aren't prepared, so the same address also works behind Supabase's transaction pooler.
- **Serving the frontend:** deployed, FastAPI serves the built frontend, and any address that isn't under `/api` and isn't a file gets `index.html`, so a refresh on `/deals/3` works. An unknown `/api` address is a 404 in JSON, not a page.
- **Settings:** in `.env`, which git ignores, and in Render's settings when deployed. `.env.example` lists the names with no values. At start, the deployed app checks that `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are set, and refuses to start with a message naming every one that isn't. A blank value counts as not set. Both apps check that `TEAM_TIME_ZONE` is a real time zone. The local app needs no Supabase settings.

  | Setting                    | What it is                                                                                          |
  | -------------------------- | --------------------------------------------------------------------------------------------------- |
  | `DATABASE_URL`             | the Postgres address on Supabase, for the built app only                                            |
  | `SUPABASE_URL`             | the project's address, for sign-in                                                                  |
  | `SUPABASE_PUBLISHABLE_KEY` | the key the browser uses to sign in. It's meant to be public (D39)                                  |
  | `TEAM_TIME_ZONE`           | the team's time zone as an IANA name, such as `America/New_York`; the default is that one (D42, C23) |
  | `ACCOUNTABLE_DB`           | the local SQLite file, for development and the tests                                                |

- **`render.yaml`:** describes one web service on the free plan. The build installs uv with its official installer, then installs the Python packages (`uv sync --frozen --no-dev`) and builds the frontend (`npm ci`, `npm run build`). The start command runs `.venv/bin/uvicorn --app-dir backend app.main:app` on Render's port, and `/api/health` is the health check. It asks uv to use Render's own Python, since the virtual environment is used when the service starts. `TEAM_TIME_ZONE` is written in the file. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are marked as entered in Render and have no value in it (D43).
- **Startup:**
  1. `predev` runs `npm install` if `node_modules` is missing, runs `uv sync`, and checks that both ports are free.
  2. `npm run dev` starts both servers with concurrently.
  3. The backend checks its settings (and stops, naming what's wrong), then applies any missing migrations, and fills a new database with sample data (S38). Deployed, this is how the schema reaches Supabase: nothing else runs migrations.
- **After a change**, the frontend refetches everything it's showing, so counts, timelines and totals agree. It cancels fetches already in flight first, so an old response can't bring back old data.

## 6.2 Data model

Every table has `id` (integer primary key, except `users`, see `accounts.md`), `created_at` and `updated_at`. Dates are `YYYY-MM-DD` and timestamps are ISO date-times in the team time zone (C23). Organizations, contacts, deals and activities also have `created_by` and `updated_by`, who added and last changed them (`accounts.md`).

There are indexes on every foreign key, on `deals.stage` and on `activities.follow_up_date`. The enums and ranges are checked by the backend, not by the database.

**Migrations**

- The schema only changes through Alembic migrations in `backend/migrations/`, each with `upgrade` and `downgrade`. It's never changed by hand or with `metadata.create_all()`.
- Migrations change the schema only. Sample data comes from the seed code.
- They run on both SQLite and Postgres, and a migration that behaves differently on the two says so in a comment. Batch mode (`render_as_batch=True`) is on, since SQLite can't change most columns in place.
- On Postgres, a migration also turns on row level security for every table it creates (C20). Migration 0002 does it for all six tables, `alembic_version` included, since Supabase would otherwise expose that one too.
- On SQLite, migrations run on their own connection with foreign keys off. Batch mode copies a table, and with foreign keys on, dropping the old copy would delete the rows that point at it (migration 0002 deleted every activity this way, which a test now covers). The app's own connections keep foreign keys on.
- `deals.value` is widened to a big integer on Postgres only, where integers stop at about 2.1 billion. SQLite's already hold 64 bits.
- There's no raw SQL, with two exceptions. The two `PRAGMA` statements in `db.py` turn on foreign keys and WAL for each SQLite connection: SQLAlchemy Core has no construct for them, and they're connection settings, not schema. And the statement that turns on row level security, which Alembic has no operation for, runs only on Postgres.

## 6.3 Business rules

- **Today:** the date in the team time zone (D42). Everything that says "today" or "this month" uses it, in the backend and in the browser, which gets the zone from `GET /api/me`: Late, follow-up states, the date a deal is won, the dashboard's months, "Today" and "Tomorrow" labels, and the dates in the sample data. A new activity's "when it happened" defaults to now in the same zone.
- **Deleting:** every delete asks first, names the record, says what happens to linked records and adds "This can't be undone."

  | Record deleted | Dialog text                                                                           | What happens                                                          |
  | -------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
  | Organization   | "Its 4 contacts and 3 deals will be kept, no longer linked to an organization."       | Their `organization_id` becomes null.                                 |
  | Contact        | "Their 6 activities will be deleted. 2 deals will keep going without a main contact." | The activities are deleted, and the deals' `contact_id` becomes null. |
  | Deal           | "Its 5 activities will be deleted."                                                   | The activities are deleted, and its column closes the gap.            |
  | Activity       | "This activity will be deleted."                                                      |                                                                       |

  With nothing linked, the text says so, such as "It has no contacts or deals."

## 6.4 API

FastAPI under `/api`, JSON in and out. Every route needs a valid token, sent as `Authorization: Bearer <token>`, except `GET /api/health` and `GET /api/config` (C19, `accounts.md`).

| Method and path                                              | Purpose                                     |
| ------------------------------------------------------------ | ------------------------------------------- |
| `GET /api/health`                                            | says the backend is up; needs no token      |
| `GET /api/{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog                |

- **Search** (`q`) is case-insensitive, gives the same results on SQLite and Postgres, and matches any part of:
  - organizations: name, website and industry
  - contacts: first name, last name, full name ("Ada Lovelace"), email and job title
  - deals: name
- **PATCH** changes only the fields it's sent.
- **Errors:**
  - 401 for a missing, invalid or expired token (FR39).
  - 503 when the deployed app can't fetch the public keys it checks tokens with (S43). The frontend keeps the session, so the person isn't signed out by a network blip.
  - 422 for invalid input, with a message for each field, shown under that field in the form.
  - 404 for a missing record, including an ID too big for the database. A bad ID in a body is a 422.
  - 409 for changing or deleting a stage change entry.
- The app filters contacts by status in the browser, so it can show the counts. It doesn't use the `status` and `stage` parameters.

## 6.10 Sample data and commands

**Sample data** is loaded into a new database, with dates relative to that day in the team time zone. It has no author (`accounts.md`):

- 12 organizations, in software, manufacturing, healthcare, retail, logistics and finance.
- 40 contacts across all three statuses.
- 35 deals: 16 open, with 3 running late and the rest due over the next 6 months, and 13 won and 6 lost over the past 12 months.
- About 130 activities over the past year, including stage change entries, with follow-ups overdue, upcoming and done.

**Commands**

| Command         | What it does                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run dev`   | installs what's missing (C8), then starts the local app (`app.local:app`) on 8000 and the frontend on 5173, on the local SQLite file |
| `npm run seed`  | applies missing migrations, then replaces all data in the local file with fresh sample data                       |
| `npm run empty` | applies missing migrations, then deletes every record in the local file                                           |
| `npm run start` | builds the frontend and runs the deployed app (`app.main:app`) the way Render does, on 8000, with the settings in `.env` (S42) |
| `npm test`      | runs the pytest, Vitest and Playwright suites in that order, and stops at the first that fails                    |

`npm run seed` and `npm run empty` don't ask before they delete, and only ever act on the local file (D40). `npm run start` is the only command on this computer that reaches Supabase.

## 6.11 Testing

- **Backend (pytest):** migrations, validation, the business rules in 6.3, move ordering, timelines, deletes, the dashboard figures and the sample data. Also sign-in: every route but the two in C19 refuses a missing, bad or expired token, the user comes from the token and not the body, and authors are set and kept as `accounts.md` says. Also search (case, part of a name, the same fields as the tables, the cap per group) and the team time zone (a late evening in New York is still that day with the clock in UTC). Each test gets its own temporary SQLite database and a fixed date and time zone.
- **Frontend (Vitest):** formatting, stage rules and totals, and the shared components with logic, such as the table, the dialogs and the board's rollback. Also the theme setting (reading, saving and applying all three choices, and System following the device) and the contrast of the small-text token pairs in both modes (NFR7, C17). It also checks that no color is written outside `tokens.css`, and that the table in 6.7 matches it. The sign-in screen's messages, the user menu, the initials (S39) and the search dropdown's keyboard handling are tested too.
- **End to end (Playwright with the installed Google Chrome):** what a user does in each section, including dragging, refreshing and starting from an empty CRM. Every test signs in with the local account (C18) and never touches Supabase. One test shows that, signed out, an address shows the sign-in screen and an API request is refused, and that signing out clears the page. One picks Dark in the user menu, checks that the page changes, reloads, and checks that dark mode is still on. Another picks System with the browser set to dark, then to light. Another holds the app back during a reload, to check that the first paint is already dark. Another searches for an organization, a contact and a deal and opens each from the dropdown. Every test fails if the browser console shows an error, except a test that expects a 401 and says so. The saved logins are kept in the system's temp folder, not in the project, because gitleaks also scans git-ignored files. The test servers run with `TEAM_TIME_ZONE=America/New_York`, whatever the shell has.
- **Isolation:** the end-to-end tests start their own servers, on ports 8100 and 5180, and 8101 and 5181 for the empty CRM. Their databases are set with `ACCOUNTABLE_DB`, so they never touch the user's data, a running `npm run dev` or Supabase (NFR12).
- **Speed:** each unit test finishes in under a second (NFR13). The tests don't wait on real time or the network, and share the database setup they can.
- **ui-check:** expects the app to be running already from `npm run dev` (the agent can't start it), and signs in with the local account (C18), so it needs no one's password.

## 6.12 Done means

- The app does what sections 5 and 6 say.
- `npm run check` passes, and doesn't touch Supabase with or without its settings in `.env` (NFR12).
- The built app runs on this computer the way Render runs it (`npm run start`), signed in against Supabase.
- Claude has used the app in Chrome, in both modes, checking the screens by eye against this spec and the brand.
- The product owner has then done the same and confirmed.
