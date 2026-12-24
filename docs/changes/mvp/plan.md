# Plan: building the Accountable MVP

> A record of the MVP, which is built. `docs/spec.md` describes the product as it stands and is the authority where the two differ. This file is otherwise as it was, so `docs/intent.md` and `docs/plan.md` below mean the files in this folder.

This plan builds what `docs/spec.md` describes, for the intent in `docs/intent.md`. The stack is in `docs/TECH_STACK.md`.

- **Precedence:** where they disagree, the intent comes first, then the spec, then this plan.
- **Open concerns:** concerns C1 to C13 in the spec are still open. The build follows the spec's recommendation for each one. If the product owner answers one differently, the phase that covers it changes. The table in Phase 0 shows where each one lands.
- **Commits:** none. The product owner commits at the end of the stage.

---

## 1. Files that change

Nothing exists yet apart from the docs, so almost every file below is new.

### 1.1 Repo root

| File | Purpose |
|---|---|
| `package.json` | npm workspace with `frontend/`. Scripts: `predev`, `dev`, `seed`, `empty`, `test`, `test:backend`, `test:frontend`, `test:e2e`. Dev dependencies: `concurrently`, `@playwright/test`. |
| `scripts/predev.mjs` | Plain Node with no dependencies. Runs `npm install` if `node_modules` is missing, and always runs `uv sync`. Fails with a clear message if port 8000 or 5173 is taken. |
| `pyproject.toml`, `uv.lock` | Python 3.12 project. Dependencies: `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `pydantic`. Dev dependencies: `pytest`, `httpx`. Sets pytest's `pythonpath = ["backend"]` and `testpaths = ["backend/tests"]`. |
| `.python-version` | `3.12` |
| `playwright.config.ts` | Uses the `chrome` channel and the `e2e/` folder. Its `webServer` starts the backend on 8100 and the frontend on 5180, with `ACCOUNTABLE_DB=data/test-e2e.db`, so the tests never touch the user's data or a running `npm run dev`. |
| `data/.gitkeep` | Keeps the folder. The database files in it are already git-ignored (`*.db`). |

### 1.2 Backend (`backend/`)

| File | Purpose |
|---|---|
| `app/main.py` | The FastAPI app. On startup it runs the migrations, and seeds the database if it's new. Mounts the routers under `/api` and has `GET /api/health`. |
| `app/config.py` | The database path: `ACCOUNTABLE_DB`, or `data/accountable.db` by default. |
| `app/db.py` | The engine, with SQLite foreign keys on and WAL mode, and a connection helper for each request. |
| `app/tables.py` | SQLAlchemy Core `MetaData` and the four tables (spec 6.2), with their indexes. |
| `app/schemas.py` | Pydantic models for input and output, with field rules that give 422 errors. |
| `app/rules.py` | Pure functions with no database access: the stage probabilities, `is_late`, `expected_revenue`, and the follow-up state (overdue, upcoming or none). Each takes `today` as an argument. |
| `app/services/deals.py` | Creating and updating deals, stage changes (probability reset, the stage change entry, the Won rules), and `move` (reordering positions). |
| `app/services/timeline.py` | The deal, contact and organization timelines, newest first and labelled. |
| `app/services/deletes.py` | Delete-impact counts and the delete actions (unlink or cascade, spec 6.3). |
| `app/services/dashboard.py` | Every dashboard figure, including win rate from the "Moved to Lost" entries (C1). |
| `app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` | The endpoints in spec 6.4. |
| `app/seed.py` | Sample data, with dates relative to `today` (spec 6.10, S28), plus `empty_all()`. |
| `app/cli.py` | `uv run python -m app.cli seed` and `uv run python -m app.cli empty`. Both migrate first. |
| `alembic.ini`, `migrations/env.py`, `migrations/script.py.mako` | Alembic setup, with `render_as_batch=True` and the target metadata from `tables.py`. |
| `migrations/versions/0001_initial.py` | Creates the four tables and their indexes. |
| `tests/conftest.py` | A temporary database for each test, a `TestClient`, a fixed `today`, and small factories. |
| `tests/test_*.py` | Listed in section 4.1. |

### 1.3 Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `package.json` | Dependencies: React, React Router, `@tanstack/react-query`, `@tanstack/react-table`, `recharts`, `@dnd-kit/core`, `@dnd-kit/sortable`, `lucide-react`, and the `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono. Dev dependencies: Vite, TypeScript, Vitest, `@testing-library/react`, `jsdom`. |
| `vite.config.ts` | Proxies `/api` to `BACKEND_URL` (default `http://127.0.0.1:8000`) and configures Vitest. |
| `tsconfig.json`, `index.html` | Standard setup. |
| `src/main.tsx`, `src/App.tsx` | Fonts, the query client, the router, and the app shell with the rail. |
| `src/styles/tokens.css` | The color tokens from spec 6.7, plus the radii and spacing from 6.13. |
| `src/styles/global.css` | Base styles for the body, buttons, inputs and panels. |
| `src/api/client.ts` | `fetch` wrapper that turns 422 responses into errors for each field. |
| `src/api/hooks.ts` | TanStack Query hooks for each resource. Changes refresh the queries they affect. |
| `src/lib/format.ts` | Money (`$48,200`, and `$1.2M` for chart axes), dates, and relative time. |
| `src/lib/stages.ts` | Stage order, labels, colors, default probabilities, and a column totals helper for the board. |
| `src/components/` | `Rail`, `PageHeader`, `Panel`, `Chip`, `Modal`, `Toast`, `ConfirmDelete`, `DataTable` (TanStack), `SearchBox`, `Timeline`, `ActivityForm`, `EmptyState`. |
| `src/forms/` | `OrganizationForm`, `ContactForm`, `DealForm`. |
| `src/pages/` | `Dashboard`, `Organizations`, `OrganizationPage`, `Contacts`, `ContactPage`, `Deals`, `DealPage`, `Pipeline`. |
| `src/pages/dashboard/` | `RevenuePanel` (the figures and the combined Recharts `ComposedChart`), `PipelinePanel` (split bar and stage cards), `FollowUps`, `RecentActivity`. |
| `src/pages/pipeline/` | `Board`, `Column`, `DealCard` (dnd-kit). |
| `src/**/*.test.ts(x)` | Listed in section 4.2. |

### 1.4 End-to-end tests (`e2e/`)

| File | Purpose |
|---|---|
| `global-setup.ts` | Seeds `data/test-e2e.db` once before the run, by running `npm run seed` with `ACCOUNTABLE_DB` set. |
| `helpers.ts` | Unique names for records each test creates, a console error watcher, and a drag helper that moves the mouse in steps so dnd-kit picks it up. |
| `*.spec.ts` | Listed in section 4.3. |

### 1.5 Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | How to run the app: Node and uv, the first run needs the internet, `npm run dev`, the address, `npm run seed`, `npm run empty`, `npm test`. |
| `docs/plan.md` | A "Changes made during the build" section at the end, for anything that turns out different from this plan. |
| `docs/spec.md` | Changed only if the build has to differ from it, in which case it's noted in both docs. |

---

## 2. Order of work

### Phase 0: Decisions the build follows

| Topic | Build follows | Phase |
|---|---|---|
| Win rate date for lost deals (C1) | date of the "Moved to Lost" entry | 2, 8 |
| Won and Lost columns (C2) | every deal shown | 6 |
| Funnel (C3) | value now at each open stage, plus Won over 12 months | 8 |
| Stage change entries (C4) | locked; PATCH and DELETE return 409 | 2, 5 |
| Deleting a contact or deal (C5) | its activities are deleted too | 2 |
| Records without an organization (C6) | can be saved as they are | 2, 4 |
| Contrast (C7) | strong Cerulean and Raspberry behind white text | 3 |
| First run (C8) | `predev` installs; STATUS says the first run needs the internet | 1, 9 |
| Chips (C9) | 22px high, 12px text, 8px padding | 3 |
| History follows the main contact (C10) | contact timelines are built when asked for, not stored | 2 |
| Reopening a won deal (C11) | keeps its close date and the contact's status | 2 |
| Combined chart (C12) | one `ComposedChart` with two axes | 8 |
| Period switch (C13) | kept | 8 |

**Decided against:**

- **A test-only reset endpoint.** The e2e tests make their own uniquely named records instead, so the API has nothing that exists only for tests.
- **Storing contact timelines.** They're built when asked for, which C10 needs anyway.
- **Sorting on the server.** Sorting stays in the browser (S29).
- **Updating the board only after the server answers.** The board updates first and rolls back if the save fails, as the spec asks.
- **`metadata.create_all()`.** Only migrations create or change tables (D34).

**How to work:** finish each phase's "Done when" before starting the next. Run the tests from section 4 as each phase adds them. Never use the user's `data/accountable.db` for tests.

### Phase 1: Skeleton and commands

1. Root `package.json` with the workspace and the scripts, `scripts/predev.mjs`, `pyproject.toml`, then `uv add` for the backend dependencies.
2. FastAPI app with `GET /api/health`. Vite React app showing the rail and empty pages for every route.
3. `npm run dev` starts both with `concurrently`, and the Vite proxy works.
4. `npm test` runs pytest, then Vitest, then Playwright, and stops at the first failure. This works because `&&` runs the same way in the Windows shell and the Unix shells. Each suite starts with one smoke test.
5. Playwright config with the `chrome` channel and separate ports and database.

**Done when:** `npm run dev` shows the rail at `http://localhost:5173`, `/api/health` answers through the proxy, and `npm test` passes all three smoke tests.

### Phase 2: Database, rules and API

1. `tables.py`, the Alembic setup and `0001_initial.py`. Startup runs `upgrade head`.
2. `rules.py`, including the probabilities, late, expected revenue and follow-up state.
3. Services:
   - **Deals:** create, update, stage change, Won, reopen and move.
   - **Timelines:** all three kinds.
   - **Deletes:** the impact counts, unlinking an organization's records, and deleting a contact's or deal's activities.
   - **Dashboard:** all the figures (spec 6.6), including win rate (C1).
4. Routers for every endpoint in spec 6.4, with Pydantic validation (422), 404 for missing records and 409 for locked entries.
5. Write the pytest files in section 4.1 alongside the code.

**Done when:** `npm run test:backend` passes, covering every rule in spec 6.3.

### Phase 3: Sample data and the empty command

1. `seed.py` creates the sample data, with dates relative to `today`:
   - 12 organizations
   - about 40 contacts across all statuses
   - about 35 deals: 16 open with 3 or 4 late, 13 won over 12 months, 6 lost
   - about 120 activities
2. Every won or lost deal gets stage change entries with matching dates, so win rate and timelines are realistic. Positions are set within each column.
3. Follow-ups: some due in the next few days, two or more overdue, and some done.
4. `cli.py` gives `seed` and `empty`. The npm scripts call them.
5. The startup seed only runs when the database file didn't exist.

**Done when:** `npm run seed` and `npm run empty` work, the sample data tests in section 4.1 pass, and a restart keeps the data.

### Phase 4: Frontend foundation

1. `tokens.css` and `global.css` from spec 6.7, 6.8 and 6.13: the strong Cerulean and Raspberry shades (C7) and the chip sizes (C9).
2. Fonts from Fontsource, imported in `main.tsx`. No requests to Google.
3. The app shell from spec 6.5:
   - the Midnight rail, 96px wide, with the active state
   - `PageHeader`
   - routes
4. Shared components:
   - `Panel`, `Chip`, `Modal` (Escape closes it), `Toast` and `ConfirmDelete` (fetches the impact counts)
   - `DataTable` (search, sorting by heading with an arrow, row actions, row click)
   - `EmptyState`
5. `api/client.ts` and `api/hooks.ts`, plus `lib/format.ts` and `lib/stages.ts` with their Vitest tests.

**Done when:** every route shows the rail and header in brand style, the Vitest tests in section 4.2 for `format` and `stages` pass, and the browser console has no errors.

### Phase 5: Tables and forms

1. Organizations, Contacts and Deals tables, with the columns, default sorts (S20) and search. Search goes through the API's `q` parameter, sent 200ms after typing stops.
2. The contacts status filter, with counts.
3. The forms:
   - An organization is required on create. Records left without one can be saved without one (C6).
   - The deal form's main contact list is limited to the organization's contacts, and its probability field follows the stage until it's edited.
   - Field errors show under each field.
4. Edit and delete on each row. The delete dialog text comes from the impact counts.
5. Late chip in the deals table.

**Done when:** the e2e tests `organizations`, `contacts` and `deals` pass.

### Phase 6: Pipeline board

1. Six columns, each with a header showing a color dot, count, total and expected revenue, and a "+" button. Board totals at the top. Every Won and Lost deal is shown (C2).
2. dnd-kit `DndContext` with a `SortableContext` per column, so cards can be dropped at any position.
3. On drop:
   - The query cache updates at once, so the totals change straight away.
   - Then `POST /move` saves the change.
   - If the save fails, the cache rolls back and a message says so.
4. "+" opens the deal form with the stage set, and the new card goes to the top.
5. Late chip on cards. Clicking a card opens the deal, and a drag doesn't count as a click.

**Done when:** the `pipeline` e2e test passes, including the order surviving a refresh.

### Phase 7: Record pages, timelines and activities

1. Organization, contact and deal pages (spec 6.6, "Record pages"), with linked records and buttons that fill in the organization.
2. `Timeline` component:
   - type icons, labels, and follow-up state chips
   - edit and delete on hover for notes, calls and emails only (C4)
3. `ActivityForm` for logging and editing, with "Done" shown when there's a follow-up.
4. The stage selector on the deal page uses the same stage change path as the board.

**Done when:** the e2e tests `records-and-timelines` and `activities` pass.

### Phase 8: Dashboard (mockup B)

1. `RevenuePanel`:
   - the large "won, last 12 months" figure and the two-by-two figures
   - the `ComposedChart`: Marigold bars (deal-count axis on the right), Sea Green line, dashed Cerulean forecast over a light tint
   - the legend, the 12 / 6 month switch, and a tooltip with revenue and count
2. `PipelinePanel`: the split bar with percentages, a card for each open stage, the Midnight Won card, and "Open the board".
3. `FollowUps`: overdue first with a tint and "N days late", then upcoming. The checkbox marks an item done and refreshes the dashboard.
4. `RecentActivity`: the 10 latest entries in two columns.
5. Empty states for an empty CRM.
6. The dashboard query refetches whenever the page is shown.

**Done when:** the `dashboard` e2e test passes, and a Playwright screenshot at 1440px, compared side by side with `docs/mockups/mockup-b-midnight-rail.png`, matches its layout, colors and type.

### Phase 9: Whole-app checks and handover

1. Run the full `npm test`.
2. Run the `empty-crm` and `console` e2e tests.
3. Walk through every section and action in Chrome through the Playwright MCP, the way a salesperson would. Check each screen by eye against the spec, mockup B and the brand. Save screenshots in `.playwright-mcp/`, which git ignores.
4. Write the "how to run" part of `docs/STATUS.md`. Update `docs/STATUS.md` to say the build is done and waiting for the product owner's check (D21).
5. Record any change from this plan in section 5 of this file.

**Done when:** `npm test` passes from a fresh clone, as far as can be checked here (delete `node_modules`, `.venv` and `data/*.db`, then run `npm run dev` and `npm test`), and the walkthrough finds no problems.

---

## 3. Risks

| Risk | Why it matters | What the plan does about it |
|---|---|---|
| **Drag and drop in tests** (highest risk) | dnd-kit listens for pointer events with an activation distance, and Playwright's `dragTo` can skip them, which makes tests flaky. | A helper that presses the mouse, moves in small steps and releases. The server's move result is also tested directly in pytest, so the ordering logic doesn't depend on the e2e test. |
| **Rebuilding positions** | Off-by-one errors when moving within a column, or between columns, lose or duplicate positions. | One `move` function renumbers both columns from 0, inside one transaction. pytest covers top, middle, bottom, same column and empty column. |
| **Dates and "today"** | Month boundaries, "this month", the 14-day window and late deals are easy to get wrong, and tests that use the real clock break on some days. | Every rule takes `today` as an argument. pytest uses a fixed date. The e2e tests check relationships ("an overdue item is listed first") rather than exact dates. |
| **Dashboard figures not matching the data** | Success criterion 6 depends on them. | All figures come from one backend service, tested against a small fixed data set with known answers. |
| **Windows** | Shell syntax in scripts, paths, and uv on Windows. | Scripts are plain Node or simple `&&` chains, paths are built with `path`, and there's no `rm -rf` or environment variable prefixes in npm scripts. Playwright's config sets environment variables in code. |
| **First run needs the internet** (C8) | A user offline on the first run gets an install error. | `predev` prints a clear message, and STATUS says so. |
| **Port collisions** | `npm run dev` fails if 8000 or 5173 is taken, and the e2e tests could hit a running dev server. | `predev` checks the ports. The e2e tests use 8100 and 5180. |
| **Frontend starts before the backend** | The first page load fails. | Query retries in the frontend. Playwright's `webServer` waits for `/api/health`. |
| **Migrations on SQLite** | Later column changes need batch mode, which can break foreign keys if done wrong. | `render_as_batch=True` from the start. A test upgrades a new database every run. |
| **Two scales on the combined chart** (C12) | It can be misread. | A right-hand axis for counts, a legend, and a tooltip with both figures. |
| **Open concerns change** | An answer to C1 to C13 differs from the recommendation. | The Phase 0 table shows which phase each one touches. Each is a contained change. |
| **Scope creep** | The build grows beyond the spec. | Nothing outside spec section 5 gets built. Ideas go to `docs/STATUS.md`. |

---

## 4. Proof

`npm test` runs all three suites and fails if any test fails. The tests use their own databases.

### 4.1 Backend unit tests (pytest, `backend/tests/`)

| File | Tests |
|---|---|
| `test_migrations.py` | upgrading a new database creates all four tables and indexes; `upgrade head` on an up-to-date database changes nothing; existing rows survive a re-run |
| `test_rules.py` | default probability for every stage; `is_late` (open and past, open and today, Won past, Lost past); expected revenue rounding; follow-up state (overdue, today, day 14, day 15, done) |
| `test_organizations.py` | create, read, update, list with counts and open pipeline; search by name, website and industry; name required (422); 404 for a missing record |
| `test_contacts.py` | create requires an organization (422); status defaults to lead; invalid email (422); status filter; search by name, email and job title; a contact left without an organization can be updated without one (C6) |
| `test_deals.py` | create requires an organization; new deal takes its stage's probability; a stage change resets the probability; a probability set by hand is kept until the stage changes; stage and probability in one edit keeps the typed value (S3); a stage change adds a "Moved from X to Y" entry; Won sets today's close date and makes the contact a customer; Won with no contact; reopening keeps the close date and status (C11); main contact must belong to the organization |
| `test_move.py` | within a column (up, down, to the top, to the bottom); between columns at a given index; into an empty column; positions stay 0..n-1 with no gaps or duplicates; the move applies the stage rules |
| `test_activities.py` | log on a contact; log on a deal; exactly one of contact or deal (422); edit; mark done; delete; stage change entries can't be edited or deleted (409) |
| `test_timelines.py` | deal timeline newest first; contact timeline includes activities on deals where they're the main contact, labelled; changing the main contact moves them (C10); organization timeline combines contacts and deals |
| `test_deletes.py` | impact counts for each record type; deleting an organization keeps and unlinks its contacts and deals; deleting a contact deletes its activities and clears it as main contact; deleting a deal deletes its activities |
| `test_dashboard.py` | with a fixed data set and `today`: open pipeline value and count, expected revenue, won this month, win rate using "Moved to Lost" dates (C1), revenue and deals won per month for 12 months, 6 months of forecast, value at each stage, follow-ups split and ordered, latest 10 activities including stage changes; an empty database returns zeros and empty lists |
| `test_seed.py` | seeding gives every contact status, every stage, 3 or more late deals, won and lost deals in past months, open deals with future close dates, follow-ups both overdue and upcoming; seeding twice resets rather than doubles; `empty` leaves tables with no rows |

### 4.2 Frontend unit tests (Vitest)

| File | Tests |
|---|---|
| `lib/format.test.ts` | money (`$0`, `$48,200`, `$1,250,000`); short money for axes (`$1.2M`, `$85k`); dates; relative time ("2 hours ago", "Yesterday") |
| `lib/stages.test.ts` | stage order and labels; default probabilities; column totals and board totals counting only open deals; totals after a card moves |
| `components/DataTable.test.tsx` | sorting by a heading and reversing it; the row actions don't trigger a row click |
| `components/ConfirmDelete.test.tsx` | shows the counts it's given in the right wording for each record type |
| `pages/pipeline/Board.test.tsx` | moving a card in the cache updates the totals at once and rolls back on a failed save |

### 4.3 End-to-end tests (Playwright, Chrome, `e2e/`)

Every test fails if the browser console shows an error.

| File | Tests | Success criteria |
|---|---|---|
| `smoke.spec.ts` | the app opens on the dashboard; each rail link opens its page | 1 |
| `organizations.spec.ts` | add, search, sort, edit; delete asks first, says the contacts and deals are kept, and afterwards they show "No organization"; changes survive a refresh | 2 |
| `contacts.spec.ts` | add (can't save without an organization), search, sort, filter by each status, edit, delete with the impact wording; survives a refresh | 2, 3 |
| `deals.spec.ts` | add (can't save without an organization), search, sort, edit, delete; late deals show the Late chip | 2, 4 |
| `pipeline.spec.ts` | drag to another column changes the stage and probability, shown in the deals table; drag within a column changes the order; both survive a refresh; totals change right after the drop; "+" adds a deal to that column; late cards show the chip | 4 |
| `records-and-timelines.spec.ts` | each record page shows its linked records; the organization timeline combines its contacts and deals, newest first; a contact's timeline includes their deals' activities | 3, 5 |
| `activities.spec.ts` | log a note, call and email with a follow-up; it appears in the timeline newest first; a stage change adds its entry; the follow-up shows on the dashboard; marking it done removes it; edit and delete an activity | 5 |
| `dashboard.spec.ts` | the figures match the seeded data from the API; winning a deal on the board updates won this month and the contact's status, and sets today's close date; a new follow-up shows on the dashboard; the chart, split bar and stage cards are visible | 6, 7 |
| `empty-crm.spec.ts` | runs against an emptied database (its own `ACCOUNTABLE_DB`): every page shows its empty state and lets you add a first record | 2 |
| `console.spec.ts` | visits every route, including one record page of each kind, with no console errors or failed requests | 8 |

### 4.4 Checks by people

- **Claude (Phase 9):**
  - A full walkthrough in Chrome through the Playwright MCP, covering every section and action.
  - The dashboard compared with mockup B at 1440px.
  - Each screen checked against the brand.
- **The product owner (D21):** the same walkthrough, then confirming. Success criteria 1, 7, 8 and 9 rely on this as well as the tests.

---

## 5. Changes made during the build

- **TanStack Table v9, not v8.** The installed version uses a different API (`useTable` with an explicit `tableFeatures()` registry, rather than `useReactTable`). `DataTable` is built against v9: it registers `rowSortingFeature` and `createSortedRowModel()`, and does its own text/numeric comparison since v9 ships no built-in string collator by convention used in v8 examples.
- **`httpx2` in place of `httpx` for the test client.** Starlette's `TestClient` now deprecates `httpx` in favour of `httpx2`; the dev dependency was swapped to avoid the warning. Nothing else changed.
- **Vite's dev-server lock.** Vite 8 refuses a second `vite` dev process for the same project by default. The Playwright config starts its four dev servers with `--bypass-lock` and a per-port `cacheDir`, so the e2e run can sit alongside a `npm run dev` the product owner already has open.
- **Pipeline board columns at 170px, not 232px.** Six columns at the plan's original width didn't fit 1440px without a Won card clipping out of view. Narrowed to keep all six on screen at once, as mockup B's single-screen feel asks for.
- **Dashboard month names use `en-US`, not `en-GB`.** `en-GB`'s short month for May differs from the brand's expected three-letter form in a couple of locales during testing; `en-US` matches mockup B's "Jan … Dec" exactly.
- **One wording fix found in the Phase 9 walkthrough:** the organization page said "in 1 open deals"; it now pluralizes correctly ("in 1 open deal" / "in 2 open deals").
- **Second comparison with mockup B (measured, at 1440px).**
  - Body text now uses `line-height: normal`, as the mockup does, in place of 1.45. The page title and the big revenue figure lost their own tighter line heights for the same reason. The extra height was making rows, cards and rail links 2–7px taller than B's.
  - The revenue chart is 320px tall, not 300px, with x-axis labels set 12px below the plot.
  - The bottom row uses B's `1.05fr 1fr 1fr` grid, with recent activity spanning two columns, and both panels stretch to the same height.
  - The rail uses Lucide `Building` for Orgs, which matches B's icon, and `Kanban` for Pipeline, the closest Lucide icon to B's hand-drawn one.
  - Kept on purpose: the deal-count axis on the right of the chart (C12), and every open follow-up in the list (FR26), even when there are more than B's five.
- **Stale row after a delete made during a search.** Found by `npm test`. TanStack Query joins a query's first fetch that's still in flight, and doesn't restart it, when the query is invalidated. That fetch was sent before the change, so the deleted row came back. All refreshes after a change now cancel in-flight fetches first (`refresh` in `hooks.ts`). An e2e test holds the search response to force the race: it fails without the fix and passes with it.

- **No `Panel` component.** Panels are the `panel` CSS class in `global.css`, used on a plain `<section>`. A component would only have wrapped that one class.
- **Contacts search matches the full name.** Typing "Ada Lovelace" finds the contact, not just "Ada" or "Lovelace". Spec 6.4 now says so.
- **Fixes from the build review** (listed in `docs/STATUS.md`):
  - A deal's links are only checked when the organization or main contact changes. An unchanged main contact is kept, even when the deal's organization was deleted (C6) or the contact has moved to another organization. The deal form lists that contact so it can be seen and cleared.
  - Bad numbers and non-text names get a 422 rather than a 500. A deal's value is capped at $1,000,000,000,000.
  - Mark done and deleting an activity show a message when they fail.
  - After a drop, the board keeps its drag layout until the cache has the move, so the card doesn't flick back. A failed save puts back only that card.
  - With no deals, the dashboard's revenue panel shows "No deals yet" and a New deal button in place of the chart.
- **Fixes from the second build review** (listed in `docs/STATUS.md`):
  - Record IDs above SQLite's largest integer are refused before they reach the database: a 404 in the URL, and a "doesn't exist" field error (422) in a body. The check is `can_exist` in `services/records.py`, used by every lookup.
  - The dashboard sends `expected_this_month`, the expected revenue of open deals closing from today to the end of the month. The chart adds it to this month's point, where the dashed line starts, and the tooltip shows it as "Still expected". Spec S14 now says so.
  - Clicking outside a dialog no longer closes it. Only Escape, Cancel and the close button do (spec 6.5).
  - The two `PRAGMA` statements in `db.py` are the one allowed use of raw SQL. Spec 6.2 now says so.
  - The Won and Lost column headers keep "won" and "lost" in place of expected revenue. Spec FR19 and 6.6 now say so.

Everything else in sections 1–4 was built as planned: the phase order, the file list, the business rules, and the test list in section 4 (a few tests were added beyond the list — e.g. `test_health.py`, extra move-ordering cases — but nothing in the plan's list was dropped).
