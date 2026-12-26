The MVP is built, following `docs/changes/mvp/plan.md`. Claude has walked through the app end to end in Chrome. The dashboard has been measured against mockup B at 1440px and lines up with it. Screenshots are in `.playwright-mcp/compare/`. It's waiting for the product owner's own check (D21).

## Multi-user (branch `multi-user`)

Built, following `docs/changes/multi-user/plan.md`, but not finished: it hasn't been run against the real Supabase or deployed to Render yet (see "Still open" below). People sign in with an email and password, everyone works on the same records, and each record shows who added it and who last changed it. There's a search box and a user menu in a new top bar, and the theme choice moved into that menu. Locally the app still runs on a SQLite file with a fixed local account, and the deployed app uses Postgres on Supabase.

What's in it:

- **Two entry points.** `app.local:app` (`npm run dev`, the tests, ui-check) and `app.main:app` (Render, `npm run start`). The entry point decides, not a setting, so the local account can't be switched on by a mistake in `.env` or on Render. `app.main` stops at start and names any missing setting.
- **Database.** Migration 0002 adds the `users` table and `created_by` and `updated_by` on the four record tables, widens `deals.value` on Postgres, and turns on row level security for all six tables on Postgres. SQLite migrations run with foreign keys off, because the table copy would otherwise delete activities.
- **Sign-in.** The deployed app checks Supabase tokens signed with ES256 or RS256 against the project's public keys. The local app has its own sign-in route and token.
- **Time zone.** "Today" is the date in `TEAM_TIME_ZONE` (default `America/New_York`), in the backend and the browser.
- **Search.** `GET /api/search` and the dropdown in the top bar.
- **Tests.** The end-to-end tests sign in with the local account, with saved logins in the system's temp folder. `npm run check` passes (240 backend tests at 97% coverage, 454 frontend, 65 end-to-end).

Spec corrections made with the build: `docs/specs/accounts.md` and `docs/specs/platform.md` now describe the two entry points, the local sign-in route, the settings check, the Postgres engine and migration details, how the deployed app checks a token (S43), and the sign-in and menu wording as built. `docs/spec.md` has S43 in its index.

### Still open

- **Phase 0 answers from the product owner**, not given yet: which signing key the Supabase project uses (Risk 3; `auth.py` assumes a key pair, ES256 or RS256, and refuses a shared secret), which Postgres address to use from Render (Risk 7; `.env.example` says the session pooler), one Supabase account with a name and one without (the name is read from `user_metadata`: `name`, then `full_name`, then `display_name`, which hasn't been checked against the real project), and that a Render account exists.
- **The real-Supabase run**, at the end of Phase 1 and again in Phase 4: sign in, add a record, see the author, and ask Supabase's own data address for a table with the publishable key and no token (nothing should come back). Postgres has never been run by the tests.
- **The Render deploy and its check**: enter `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Render, deploy `render.yaml`, and try the onrender.com address. If Render's Python build has no Node or won't install uv, switch to a Dockerfile (Risk 8). The first deploy (commit 295d4cd) failed in the build: Render sets `UV_NO_MANAGED_PYTHON` itself, and `render.yaml`'s `UV_PYTHON_PREFERENCE` conflicted with it, so uv refused to run. The setting is removed from `render.yaml`, but Render doesn't delete a variable that is removed from the file, so the service kept it and the next deploy (156e0b6) failed the same way. It was deleted by hand in the service's Environment page, and the deploy after that built, started and passed the `/api/health` check (app at https://accountable-rhnm.onrender.com). So the build, the migrations and the sample data on Supabase's Postgres worked at start. Still to do: the sign-in and the checks listed here, in the browser.
- **The walk in Chrome**, by eye, in light, dark and System, in both modes (local and built against Supabase), plus ui-check. ui-check expects `npm run dev` already running.
- **Part 9's System theme** check on a real device.
- **Review nits**, listed in "Review of multi-user" below. The Important finding is fixed.
- **Known flake:** Toast's 4 second timer isn't cleared when it unmounts, which can raise an unhandled "window is not defined" in Vitest under heavy load. It was there before this change, and this change doesn't touch those files.

## Review of multi-user (2026-12-26)

A review against `docs/REVIEW.md` found one Important issue and five nits.

**Important, fixed.** When the deployed app couldn't fetch Supabase's public keys, it answered 401, and the frontend takes every 401 as "the session ended", so a network blip signed a valid user out. It now answers 503 and the frontend keeps the session. S43 in `docs/specs/accounts.md` and the error list in `docs/specs/platform.md` say so, and a backend test and a frontend test cover it.

**Nits, still open.**

1. The deployed app serves `/docs`, `/redoc` and `/openapi.json` with no token (`backend/app/main.py`). They hold no data but list the whole API, and the spec doesn't mention them. Turn them off in the deployed app, or add them to C19.
2. If sign-in works but `/api/me` answers 401, the sign-in screen says "Can't reach the sign-in service" (`AuthProvider.tsx`). That is likely what a project signing with a shared secret would show (Risk 3), and the message would mislead.
3. Dropping a deal card back where it was still marks the deal as last changed by that person (`services/deals.py`). It matches 6.3 in `accounts.md`, so only change it if a no-op drop should leave the record alone.
4. The "now" clock in `frontend/src/lib/clock.ts` shifts by an hour once a year, when the team's clock reads a time that doesn't exist in the browser's time zone. It only affects the default activity time and "x minutes ago".

The fifth nit, a stale note about ui-check in this file, is removed.

## Dark mode (branch `dark-mode`)

Built, following `docs/changes/dark-mode/plan.md`, and waiting for the product owner's own check (D21). A toggle at the bottom of the rail switches between light and dark, and the browser remembers the choice (on `multi-user` the choice moved into the user menu). `npm run check` passes (103 backend, 321 frontend, 42 end-to-end).

- Light mode is unchanged: the colors and position of every element matched the version before, across 42 screens and states.
- Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.
- Also fixed, from the MVP: a save was committed just after its response was sent, so the refetch that follows could miss it and leave the screen out of date. `backend/tests/test_commit.py` covers it.
- Reviewed against `docs/REVIEW.md`: nothing Important. Still open:
  - To decide: the save fix above changes the backend, which `intent.md` and `plan.md` rule out, and `spec.md` doesn't mention it. Keep it and update the documents, or move it to its own branch.
  - `test_a_refused_change_leaves_nothing_behind` fails validation before anything is written, so it doesn't test a rollback.
  - The Negotiation dot is under 3:1 in dark mode on pipeline columns (2.54:1) and stage cards (2.83:1). `tokens.test.ts` only checks dots on black panels.
  - The toggle has no `aria-pressed`, which `plan.md` asks for. Its label says which mode is on instead.
  - S34 in the spec leaves out the revenue won card, though the table in 6.7 cites it.
- To decide: light mode has a few small texts just under the 4.5:1 contrast rule, dating from the MVP (C17 in the spec).

## How to run it

1. Install [Node.js](https://nodejs.org) (20 or later) and [uv](https://docs.astral.sh/uv/).
2. From the repo root, run `npm run dev`. The first run needs an internet connection, to install the npm and Python packages; every run after that works offline.
3. Open `http://localhost:5173` in Google Chrome. It shows the sign-in screen. Sign in with the local account: email `local@accountable.test`, password `local-password`. The dashboard appears with sample data already loaded. This account exists only in the local app, which never talks to Supabase.

Other commands:

- `npm run seed` resets the local database to fresh sample data.
- `npm run empty` empties the local database, leaving an empty CRM.
- `npm test` runs the backend, frontend and end-to-end tests. It uses its own databases and the local account, so it never touches your data or Supabase.
- `npm run start` builds the frontend and runs the deployed app on this computer (`app.main:app`, at `http://localhost:8000`), the way Render runs it, signing in against Supabase. It needs a `.env` with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (copy `.env.example`, which lists the names only). It's the only command that reaches the shared database, and it stops at start with a message naming any setting that's missing. `.env` is git-ignored.

Your local data lives in `data/accountable.db` (git-ignored). To keep a copy, copy that file; there's no export. It isn't moved to Supabase, which starts with the sample data.

## Review of the build (2026-12-23)

A review against `docs/REVIEW.md` found these. All are fixed (see `docs/changes/mvp/plan.md` section 5), and `npm test` passes. New tests cover 1, 2, 5 and the board's rollback in 4. The error messages in 3 and the end of the flicker in 4 have no automated test.

**Important**

1. A deal left without an organization (its organization was deleted) can't be edited while it still has a main contact: the save fails with "The main contact must work at the deal's organization", under a disabled dropdown. The same 422 hits a deal whose main contact has moved to another organization, while the form shows "No main contact". This breaks C6.

**Minor**

2. Some bad input gives a 500 instead of a 422: a name that isn't text, a value of "inf", or a value too big for the database.
3. "Mark done" and deleting an activity show nothing if the save fails, and the dashboard checkbox stays ticked.
4. After a drop on the board, the card can jump back to where it was for a moment before moving. Two quick drags where the first save fails also undo the second on screen.
5. With an empty CRM, the revenue panel shows $0 and an empty chart instead of a short line and an add button (spec 6.6).

**Nits**

6. `plan.md` says dashboard month names use `en-US`, but the code uses `en-GB`.
7. `plan.md` lists a `Panel` component that doesn't exist (panels are a CSS class).
8. `.mcp.json` runs `@playwright/mcp@latest` rather than a pinned version.
9. Contacts search also matches the full name, which spec 6.4 doesn't mention.

How each was settled: 6 by switching the code to `en-US`; 7 and 9 by recording them in `docs/changes/mvp/plan.md` (and spec 6.4 for 9) rather than changing the code; 8 by pinning `@playwright/mcp@0.0.88`.

A rerun of `npm test` also turned up a flaky end-to-end check in `pipeline.spec.ts`: it read the board's cards straight after loading the page, before they had arrived. It now waits for them.

## Second review of the build (2026-12-24)

A second review against `docs/REVIEW.md` found no Important issues. It found these. All are fixed (see `docs/changes/mvp/plan.md` section 5), and `npm test` passes. New tests cover 1 (`test_ids.py`), 2 (`test_dashboard.py`) and 3 (`Modal.test.tsx`). 4 and 5 were settled in the docs: spec 6.2 now allows the two `PRAGMA` statements, and spec FR19 and 6.6 now describe the Won and Lost headers as built.

**Minor**

1. A record ID too big for SQLite gives a 500 instead of a 422, in the URL (`GET /api/deals/1000000000000000000000000000000`) or in a body (`organization_id`, `contact_id`, `deal_id`). The first review's fix for bad input covered deal values but not IDs.
2. The revenue chart leaves out open deals expected to close later this month. The forecast starts next month and the past months only count won deals, so those deals are on no part of the chart, while the "Expected revenue" figure includes them (FR32).
3. Clicking outside a form closes it and loses what was typed. Spec 6.5 only has Escape and Cancel close a form, and there's no undo.

**Nits**

4. `backend/app/db.py` turns on SQLite foreign keys and WAL with `PRAGMA` strings, which is raw SQL. TECH_STACK.md and spec 6.2 say no raw SQL, and this exception isn't written down.
5. The Won and Lost column headers on the board show "won" or "lost" where spec 6.6 says each column shows its expected revenue.

## Docs reorganized (2026-12-24)

`docs/spec.md` now describes the whole product as it stands and is the authority on it. The MVP's intent and plan moved to `docs/changes/mvp/`, and each later change gets its own folder in `docs/changes/`. The spec kept its requirement IDs and the numbers of sections 5 and 6, since code comments cite them. No code changed.

## Quality checks (2026-12-24)

`npm run check` runs formatting (Prettier, ruff format), linting (ESLint with TypeScript, React Hooks and accessibility rules, ruff check, complexity limit 15), types (tsc, ty), gitleaks and `npm test` with at least 80% unit test coverage (backend 94%, frontend 99%). `npm run check:quick` skips the end-to-end tests and `npm run format` fixes the formatting. The code was brought up to the rules without weakening any: the over-complex `ActivityForm`, `ContactForm`, `DealForm` and the seed function were split up, FastAPI dependencies use `Annotated` aliases, and about 230 frontend unit tests were added. The frontend moved from TypeScript 7.1 to 6.0 because typescript-eslint doesn't support 7. Coverage leaves out `src/main.tsx` (it only mounts the app) and `src/api/types.ts`. `gitleaks` has to be installed (`brew install gitleaks`).

## Hooks (2026-12-24)

A lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks (about 10 seconds, no tests). Two Claude Code hooks live in `.claude/hooks/`: one runs `npm run check:quick` when the agent finishes a turn and blocks once if it fails, the other blocks edits to `.env`. Details are in AGENTS.md.

## CI (2026-12-26)

The GitHub Actions workflow in `.github/workflows/ci.yml` runs `npm run check:quick` on every push, so it leaves out the end-to-end tests. Nothing in CI needs a browser now, and the step that uploaded the Playwright report is gone. The end-to-end tests run only on a developer's machine, through `npm run check` or `npm test`.

## Spec split by area (2026-12-26)

`docs/spec.md` is now a short summary of the product (problem, product, what's left out) with an index, and the detail moved to one file per area in `docs/specs/`: navigation, organizations, contacts, deals, pipeline, activities, dashboard, appearance and platform. The text moved unchanged, with every requirement, decision and section number kept, so code comments still point to the right place. `AGENTS.md` and `docs/REVIEW.md` now cover the area files. No code changed.


## Ideas for later

- Show only recent deals in the Won and Lost columns, since they keep growing (spec C2).
- Add a data export. Today the only copy is the `data/accountable.db` file.
- Let someone be cut off at once. A removed person keeps access until their token expires, about an hour (C21).
