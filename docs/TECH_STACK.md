This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript 6.0 for the frontend (typescript-eslint doesn't support TypeScript 7 yet), using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a SQLite file when running locally and in Postgres on Supabase when deployed, using SQLAlchemy Core with no raw SQL (apart from the connection settings and row level security, see spec 6.2), and fills it with the sample data when the database is new.

Alembic migrations in `backend/migrations/` create and change the database schema. The backend applies any missing migrations when it starts, so an existing database keeps its data when the schema changes. Every schema change is a new migration.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

It runs in two ways, with separate data:

- **Locally**, for development and the tests: a SQLite file, and a fixed local account to sign in with. No Supabase.
- **Deployed**, for the team: Supabase provides sign-in (email and password, Supabase Auth) and the Postgres database, and Render hosts the app as one web service, described in `render.yaml`. FastAPI serves the built frontend and the API together.

The two ways are two entry points to the same code, both made by `create_app(local)` in `backend/app/main.py`: `app.local:app` for local and `app.main:app` for deployed. It's the entry point that decides, never a setting, so nothing in `.env` or on Render can turn the local account on. The local one reads only `ACCOUNTABLE_DB`, the deployed one only `DATABASE_URL`.

Supabase and Render needed four new dependencies:

- `@supabase/supabase-js` (frontend): signs people in against Supabase Auth. It's loaded only in the deployed app.
- `psycopg[binary]` (backend): the Postgres driver SQLAlchemy needs.
- `PyJWT[crypto]` (backend): checks a sign-in token's signature against Supabase's public keys.
- `tzdata` (backend, Windows only): Python's `zoneinfo` has no time zone data on Windows, and "today" is the date in the team's time zone.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the local backend and the frontend together
- `npm run start` builds the frontend and runs the deployed backend on this computer, reading `.env`, to try the Supabase sign-in
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs every quality check and fails if any fails: Prettier and ruff format, ESLint and ruff check (complexity limit 15), tsc and ty, gitleaks, then `npm test` with at least 80% unit test coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data
- `npm run empty` deletes all the data, leaving an empty CRM

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
