# Spec: Platform

How the app runs and is built, plus the rules that apply to every kind of record: architecture, schema changes, deleting, errors, sample data, commands and testing. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 3 Worth knowing

- **Works offline after the first run.** The first `npm run dev` downloads the npm and Python packages. After that nothing needs the internet, and the fonts are served with the app.
- **One user, no locking.** If the same record is edited in two tabs, the last save wins.
- **Deletes are permanent.** There's no undo or trash. To keep a copy of the data, stop the app and copy `data/accountable.db`.
- **Built for hundreds of records.** Lists aren't paginated, and the board shows every won and lost deal (C2). Many thousands of records would need changes.
- **"Today" is the computer's local date.** Late deals, overdue follow-ups and "this month" all use it.
- **Sample data ages.** Its dates are relative to the day it was loaded, so upcoming follow-ups become overdue over time. `npm run seed` refreshes it.
- **Fixed ports.** The backend uses 8000 and the frontend 5173. If either is taken, `npm run dev` stops with a clear message.
- **Chrome only.** Google Chrome is the only browser supported and tested.

## 4 Decisions

### 4.1 Made by the product owner

- **D21, D32.** Passing tests isn't enough to call the app done. Claude uses it end to end in a real browser, and then the product owner does the same and confirms.
- **D29.** No undo. A delete is final once confirmed.
- **D30.** No data export.
- **D31.** Google Chrome is the only supported browser.
- **D34.** The database schema is managed by migrations, so schema changes keep existing data.

### 4.2 Raised as concerns during the MVP and dark mode

- **C8. The first run needs the internet.** `predev` installs what's missing, so `npm run dev` is still the only command.

## 5.1 Functional

**Data and commands**

- **FR33.** On first start, the app fills itself with realistic sample data (6.10).
- **FR34.** `npm run seed` resets to fresh sample data. `npm run empty` leaves an empty CRM.
- **FR35.** With an empty CRM, every section shows a short empty message and a way to add the first record.

## 5.2 Non-functional

- **NFR1. Startup:** `npm run dev` starts everything on Mac, Linux and Windows, given Node.js and uv. Once the first run has finished, no internet is needed (C8).
- **NFR2. Persistence:** every change is saved straight away and survives a browser refresh and an app restart.
- **NFR3. Schema changes:** every schema change is an Alembic migration that runs on startup and keeps existing data (D34).
- **NFR4. Scale:** stays responsive with hundreds of records of each kind. Every screen should load in under a second on a normal laptop.
- **NFR5. Browser and screen:** Google Chrome, in light and dark mode, designed for laptop and desktop screens from 1280px wide and still usable at 1024px.
- **NFR8. Quality:** no errors in the browser console on any screen. `npm test` passes.
- **NFR9. Test isolation:** tests use their own databases and never change the user's data.
- **NFR10. Acceptance:** Claude checks the app end to end in Chrome, screen by screen and in both modes, and the product owner then confirms (D21, D32).

## 6.1 Architecture

```
Chrome  ->  Vite dev server :5173 (React app)  --/api proxy-->  FastAPI :8000  ->  SQLAlchemy Core  ->  data/accountable.db (SQLite)
```

- **Frontend** (`frontend/`): React and TypeScript, with React Router for pages, TanStack Query for fetching, TanStack Table for tables, Recharts for charts, dnd-kit for the board, Lucide for icons and Fontsource for fonts.
- **Backend** (`backend/`): FastAPI with Pydantic models for request bodies, SQLAlchemy Core tables and Alembic migrations. The business rules (6.3) live here. The frontend repeats only the stage probabilities, expected revenue and late rule, so that forms and the board can update before the server answers.
- **Database:** `data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable points elsewhere.
- **Startup:**
  1. `predev` runs `npm install` if `node_modules` is missing, runs `uv sync`, and checks that both ports are free.
  2. `npm run dev` starts both servers with concurrently.
  3. The backend applies any missing migrations, and fills the database with sample data if the file didn't exist.
- **After a change**, the frontend refetches everything it's showing, so counts, timelines and totals agree. It cancels fetches already in flight first, so an old response can't bring back old data.

## 6.2 Data model

Every table has `id` (integer primary key), `created_at` and `updated_at`. Dates are `YYYY-MM-DD` and timestamps are ISO date-times in local time.

There are indexes on every foreign key, on `deals.stage` and on `activities.follow_up_date`. The enums and ranges are checked by the backend, not by the database.

**Migrations**

- The schema only changes through Alembic migrations in `backend/migrations/`, each with `upgrade` and `downgrade`. It's never changed by hand or with `metadata.create_all()`.
- Migrations change the schema only. Sample data comes from the seed code.
- Batch mode (`render_as_batch=True`) is on, since SQLite can't change most columns in place. Migrations avoid anything SQLite-only, ready for Postgres later.
- There's no raw SQL, with one exception: the two `PRAGMA` statements in `db.py` that turn on foreign keys and WAL for each SQLite connection. SQLAlchemy Core has no construct for them, and they're connection settings, not schema.

## 6.3 Business rules

- **Deleting:** every delete asks first, names the record, says what happens to linked records and adds "This can't be undone."

  | Record deleted | Dialog text                                                                           | What happens                                                          |
  | -------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
  | Organization   | "Its 4 contacts and 3 deals will be kept, no longer linked to an organization."       | Their `organization_id` becomes null.                                 |
  | Contact        | "Their 6 activities will be deleted. 2 deals will keep going without a main contact." | The activities are deleted, and the deals' `contact_id` becomes null. |
  | Deal           | "Its 5 activities will be deleted."                                                   | The activities are deleted, and its column closes the gap.            |
  | Activity       | "This activity will be deleted."                                                      |                                                                       |

  With nothing linked, the text says so, such as "It has no contacts or deals."

## 6.4 API

FastAPI under `/api`, JSON in and out.

| Method and path                                              | Purpose                      |
| ------------------------------------------------------------ | ---------------------------- |
| `GET /api/health`                                            | says the backend is up       |
| `GET /api/{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog |

- **Search** (`q`) is case-insensitive and matches any part of:
  - organizations: name, website and industry
  - contacts: first name, last name, full name ("Ada Lovelace"), email and job title
  - deals: name
- **PATCH** changes only the fields it's sent.
- **Errors:**
  - 422 for invalid input, with a message for each field, shown under that field in the form.
  - 404 for a missing record, including an ID too big for the database. A bad ID in a body is a 422.
  - 409 for changing or deleting a stage change entry.
- The app filters contacts by status in the browser, so it can show the counts. It doesn't use the `status` and `stage` parameters.

## 6.10 Sample data and commands

**Sample data** is loaded into a new database, with dates relative to that day:

- 12 organizations, in software, manufacturing, healthcare, retail, logistics and finance.
- 40 contacts across all three statuses.
- 35 deals: 16 open, with 3 running late and the rest due over the next 6 months, and 13 won and 6 lost over the past 12 months.
- About 130 activities over the past year, including stage change entries, with follow-ups overdue, upcoming and done.

**Commands**

| Command         | What it does                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`   | installs what's missing (C8), then starts the backend on 8000 and the frontend on 5173         |
| `npm run seed`  | applies missing migrations, then replaces all data with fresh sample data                      |
| `npm run empty` | applies missing migrations, then deletes every record                                          |
| `npm test`      | runs the pytest, Vitest and Playwright suites in that order, and stops at the first that fails |

`npm run seed` and `npm run empty` don't ask before they delete.

## 6.11 Testing

- **Backend (pytest):** migrations, validation, the business rules in 6.3, move ordering, timelines, deletes, the dashboard figures and the sample data. Each test gets its own temporary database and a fixed date.
- **Frontend (Vitest):** formatting, stage rules and totals, and the shared components with logic, such as the table, the dialogs and the board's rollback. Also the theme setting (reading, saving and applying it) and the contrast of the small-text token pairs in both modes (NFR7, C17). It also checks that no color is written outside `tokens.css`, and that the table in 6.7 matches it.
- **End to end (Playwright with the installed Google Chrome):** what a user does in each section, including dragging, refreshing and starting from an empty CRM. One test switches to dark mode with the toggle, checks that the page changes, reloads, and checks that dark mode is still on. Another holds the app back during a reload, to check that the first paint is already dark. Every test fails if the browser console shows an error.
- **Isolation:** the end-to-end tests start their own servers, on ports 8100 and 5180, and 8101 and 5181 for the empty CRM. Their databases are set with `ACCOUNTABLE_DB`, so they never touch the user's data or a running `npm run dev`.

## 6.12 Done means

- The app does what sections 5 and 6 say.
- `npm test` passes.
- Claude has used the app in Chrome, in both modes, checking the screens by eye against this spec and the brand.
- The product owner has then done the same and confirmed.
