# Plan: multi-user

This plan builds what `docs/spec.md` and `docs/specs/accounts.md` describe (FR38 to FR42, FR36 and FR37, D39 to D45, C18 to C23, NFR11 to NFR13) for the intent in `intent.md`. Where they disagree, the intent comes first, then the spec, then this plan. No code is written yet, and nothing is committed unless the product owner asks.

**New dependencies, and why each is needed** (the intent asks for the case to be made):

- `psycopg[binary]` (backend): SQLAlchemy can't talk to Postgres without a driver.
- `PyJWT[crypto]` (backend): checks the token's signature against Supabase's public keys. Hand-rolling signature checks is the wrong place to save a dependency.
- `tzdata` (backend, Windows only): Python's `zoneinfo` has no time zone data on Windows, and NFR1 promises Windows.
- `@supabase/supabase-js` (frontend): sign-in, keeping the session, refreshing it and signing out. `docs/TECH_STACK.md` says not to hand-roll what a mature library does well.

Nothing else is added: no HTTP client (the keys are fetched with the standard library), no Postgres test container, no test timeout plugin.

## 1. Files that change

The files are grouped into parts. **No file appears in more than one part**, so each part can go to a different agent. Parts that depend on each other agree on the contracts at the end of this section, so they can be built at the same time and joined at the end of their phase.

**What stays the same:** the business rules in `rules.py`, the pipeline and the dashboard's screens, the three tables and their search boxes (`SearchBox.tsx`), `Modal`, `Toast`, `DataTable`, `.github/workflows/ci.yml` (CI needs no secrets, so it doesn't change), `README.md` (the course's own guide) and `docs/mockups/`.

### Phase 1 parts: sign-in and the database

**Part 1. Database and deployment (backend and root)**

| File                                                                         | Change                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pyproject.toml`, `uv.lock`                                                  | Adds the three backend dependencies above.                                                                                                                                                                                                                                                                                                              |
| `backend/app/config.py`                                                      | Reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `TEAM_TIME_ZONE` (default `America/New_York`, checked against the time zone database so a typo stops the start with a clear message). Keeps `ACCOUNTABLE_DB`.                                                                                                                    |
| `backend/app/db.py`                                                          | Builds a SQLite or a Postgres engine. The `PRAGMA` listener is attached to SQLite only. A `postgresql://` address from Supabase is rewritten to the psycopg driver, with `pool_pre_ping` on because a sleeping free plan drops connections. Adds a check for "this database has no tables yet" (S38).                                                    |
| `backend/app/tables.py`                                                      | Adds `users`. Adds `created_by` and `updated_by` (nullable, foreign key to `users`) to the four record tables. `deals.value` becomes a big integer, since Postgres integers stop at about 2.1 billion and a deal can be worth $1 trillion.                                                                                                              |
| `backend/migrations/env.py`                                                  | Uses the engine from `db.py` for either database.                                                                                                                                                                                                                                                                                                       |
| `backend/migrations/versions/0002_users_and_authors.py` (new)                | Creates `users`, adds the author columns, widens `deals.value`, and on Postgres only turns on row level security for every table, `alembic_version` included (C20). Has a `downgrade`.                                                                                                                                                                  |
| `backend/app/main.py`                                                        | Becomes `create_app(local)`. Chooses the database, runs migrations, seeds a new one (S38), mounts the routers from the other parts with the sign-in check on every one, mounts the two public routes, and when a built frontend exists serves it with `index.html` for any other address that isn't under `/api`. An unknown `/api` address stays a JSON 404. |
| `backend/app/local.py` (new)                                                 | `app = create_app(local=True)`. The entry point for `npm run dev`, the tests and ui-check. It reads only `ACCOUNTABLE_DB`, never `DATABASE_URL`, and signs in with the local account (C18).                                                                                                                                                              |
| `backend/app/cli.py`                                                         | Only if `config.py`'s names change. `seed` and `empty` keep acting on the local file alone (D40).                                                                                                                                                                                                                                                       |
| `package.json` (root)                                                        | `dev` starts `app.local:app`. New `start` builds the frontend and runs `app.main:app` with `.env` loaded, the way Render does (S42).                                                                                                                                                                                                                    |
| `render.yaml` (new)                                                          | One free web service. The build installs uv, runs `uv sync` and builds the frontend. The start command runs `uvicorn app.main:app`. The health check is `/api/health`. `TEAM_TIME_ZONE` has a value. The three Supabase settings are marked as entered in Render, with no value in the file (D43).                                                       |
| `.env.example` (new)                                                         | The setting names, with no values.                                                                                                                                                                                                                                                                                                                      |
| `backend/tests/test_database.py` (new), `test_migrations.py`, `test_static.py` (new) | See Proof.                                                                                                                                                                                                                                                                                                                                              |

**Part 2. Sign-in (backend)**

| File                                                         | Change                                                                                                                                                                                                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/app/auth.py` (new)                                  | Checks a token's signature against Supabase's public keys (fetched once and cached), its expiry, audience and issuer. Finds or creates the person's `users` row, and updates it when the name or email changed. Exposes the `current_user` dependency. A 401 for anything else. |
| `backend/app/local_auth.py` (new)                            | The local account's fixed email, password and name, and `POST /api/local/sign-in`, which gives the local token. Mounted only by `create_app(local=True)`.                                                                                  |
| `backend/app/public.py` (new)                                | `GET /api/health` (moved out of `main.py`) and `GET /api/config`. The only routes with no sign-in check (C19).                                                                                                                              |
| `backend/app/routers/session.py` (new)                       | `GET /api/me`.                                                                                                                                                                                                                            |
| `backend/app/deps.py`                                            | Adds `CurrentUser`. `get_today` and `get_now` use the team time zone, not the computer's clock (D42).                                                                                                                                       |
| `backend/app/errors.py`                                          | Adds the 401 error.                                                                                                                                                                                                                       |
| `backend/tests/conftest.py`                                      | The `client` is signed in as a fixed person and has a way to act as a second one. Time zone and clock are fixed as they are now. A deployed-mode client with test keys is added for the auth tests.                                         |
| `backend/tests/test_auth.py` (new), `test_session.py` (new), `test_health.py` | See Proof.                                                                                                                                                                                                                                |

**Part 3. Authors and the time zone in the records (backend)**

| File                                                                                                                  | Change                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/app/services/records.py`                                                                                     | Creates and changes take the person and set `created_by` and `updated_by` (6.3 of `accounts.md`). Every record and activity comes back with both as `{id, name}` or null. `MAX_ID` drops to the largest Postgres integer, so a huge ID is still a 404. `_search` becomes the public `search_condition`, which Part 7 uses. |
| `backend/app/services/deals.py`                                                                                       | Same for deals, moves and stage change entries. A contact made a customer by a won deal gets `updated_by` too (S41). Renumbering other cards doesn't.                                                                                                                                                         |
| `backend/app/services/timeline.py`, `dashboard.py`                                                                     | Entries carry the author. Totals are turned into whole numbers, because Postgres `SUM` returns a decimal.                                                                                                                                                                                                       |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`                                    | Pass `CurrentUser` to the services.                                                                                                                                                                                                                                                                             |
| `backend/app/seed.py`                                                                                                 | "Today" is the date in the team time zone. Sample records have no author.                                                                                                                                                                                                                                       |
| `backend/tests/test_authors.py` (new), `test_timezone.py` (new), `test_ids.py`, `test_seed.py`, and the existing record tests | Updated where they compare a whole record, since records now carry the two author fields.                                                                                                                                                                                                                       |

**Part 4. Sign-in (frontend)**

| File                                                                                                                              | Change                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/package.json`, `package-lock.json` (root)                                                                               | Adds `@supabase/supabase-js`.                                                                                                                                                                                                               |
| `frontend/src/auth/` (new): `AuthProvider.tsx`, `AuthGate.tsx`, `SignIn.tsx`, `signIn.css`, `supabaseClient.ts`, `localSession.ts`, `types.ts` | Asks `/api/config` which mode it's in. Holds the session (Supabase's, or the local one). Loads `/api/me` before showing anything else, so the first requests don't race to create the person's row. Shows the page color until it knows, then the sign-in screen or the app. `signOut` clears everything loaded. Styles live beside the component, so no other part edits `global.css`. |
| `frontend/src/api/client.ts`                                                                                                      | Sends the token. A 401 signs out locally and shows the sign-in screen, once.                                                                                                                                                                |
| `frontend/src/main.tsx`                                                                                                           | Wraps the app in the provider and the gate, and clears the query cache on sign-out.                                                                                                                                                         |
| `frontend/src/auth/*.test.tsx`, `frontend/src/api/client.test.ts`                                                                 | See Proof.                                                                                                                                                                                                                                  |

**Part 5. Authors and the time zone on screen (frontend)**

| File                                                                                                                                       | Change                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/lib/clock.ts` (new)                                                                                                          | `today()` and `now()` in the team time zone, and `setTimeZone()`, which Part 4 calls after `/api/me`.                                                                         |
| `frontend/src/lib/format.ts`, `stages.ts`, `components/ActivityForm.tsx`, `pages/Dashboard.tsx`                                            | The places that read `new Date()` use the clock instead.                                                                                                                      |
| `frontend/src/api/types.ts`                                                                                                                | `created_by` and `updated_by` on records and activities.                                                                                                                      |
| `frontend/src/components/Authorship.tsx` (new)                                                                                             | The "Added by" and "Last changed by" lines (6.6 of `accounts.md`), in the muted style that already exists.                                                                    |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx`                                                               | Show `Authorship` under the details.                                                                                                                                          |
| `frontend/src/components/Timeline.tsx`, `pages/dashboard/RecentActivity.tsx`                                                               | Show who an entry is by.                                                                                                                                                      |
| `frontend/src/test/factories.ts`, `test/records.ts`                                                                                        | Records in tests get the two author fields.                                                                                                                                   |
| Tests beside each file above, and `frontend/src/lib/clock.test.ts`, `components/Authorship.test.tsx` (new)                                 | See Proof.                                                                                                                                                                    |

**Part 6. End-to-end setup and ui-check**

| File                                                    | Change                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `playwright.config.ts`                                  | The four test servers start `app.local:app`. Every test starts signed in through a saved login for each of the two test sites, except the ones that say otherwise.                                                                                                                                       |
| `e2e/global-setup.ts`                                   | After seeding, signs in once per site with the local account and saves the logins and the token.                                                                                                                                                                                                         |
| `e2e/helpers.ts`                                        | `api()` and `apiPost()` send the saved token. No spec calls the API any other way, so the eleven existing specs need no change in Phase 1.                                                                                                                                                                         |
| `e2e/sign-in.spec.ts` (new), `e2e/authors.spec.ts` (new) | See Proof.                                                                                                                                                                                                                                                                                              |
| `.claude/agents/ui-check.md`                            | Starts the app with `npm run dev`, which is local mode, and signs in with the local account first.                                                                                                                                                                                                      |

### Phase 2 parts: search

**Part 7. Search (backend)**

| File                                                  | Change                                                                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `backend/app/services/search.py` (new)                | Up to 5 organizations, 5 contacts and 5 deals, using `search_condition` from Part 3 and the same fields as the tables (6.4 of `platform.md`). |
| `backend/app/routers/search.py` (new)                 | `GET /api/search?q=`. It gets the sign-in check like every other router.                                             |
| `backend/tests/test_search.py` (new)                  | See Proof.                                                                                                           |

Part 1's `main.py` gets one line to mount the router. Part 1's agent adds it, so Part 7 never edits `main.py`.

**Part 8. Search (frontend)**

| File                                                                                                                             | Change                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/components/search/` (new): `GlobalSearch.tsx`, `useGlobalSearch.ts`, `types.ts`, `search.css`, and tests          | The box and its dropdown (6.6 of `navigation.md`). The query hook lives here and not in `api/hooks.ts`, so Part 8 touches no shared file. It's a combobox, and uses its own style file. |
| `e2e/search.spec.ts` (new)                                                                                                       | See Proof.                                                                                                                                                                    |

### Phase 3 parts: the user menu

**Part 9. User menu and theme**

| File                                                                                                            | Change                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontend/src/lib/theme.ts`                                                                                     | Light, Dark or System. Reads and saves the choice under `accountable-theme`. Works out System from the device and follows it live, only while System is chosen (S33).                                         |
| `frontend/index.html`                                                                                           | The first-paint script accepts `system` too, and picks from the device's setting.                                                                                                                            |
| `frontend/src/lib/initials.ts` (new)                                                                            | The initials rule, S39.                                                                                                                                                                                      |
| `frontend/src/components/UserMenu.tsx` (new), `userMenu.css` (new)                                              | The initials button and its panel: name, email, Theme with three choices, "Sign out" (6.6 of `accounts.md`). Calls `signOut` from Part 4.                                                                     |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx`                                               | Deleted.                                                                                                                                                                                                     |
| `frontend/src/test/setup.ts`                                                                                    | A `matchMedia` stand-in, since jsdom has none.                                                                                                                                                               |
| Tests: `lib/theme.test.ts`, `lib/themeBoot.test.ts`, `lib/initials.test.ts` (new), `components/UserMenu.test.tsx` (new) | See Proof.                                                                                                                                                                                                   |
| `e2e/theme.spec.ts`, `e2e/user-menu.spec.ts` (new)                                                              | The toggle tests move to the menu. See Proof.                                                                                                                                                                |

### Across the phases

**Part 10. App shell (frontend)**: the one part that is touched in more than one phase, by one agent, because it only joins the other parts together.

| File                                                                  | Change                                                                                                                                                                                  |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/components/TopBar.tsx` (new), `topBar.css` (new)        | Phase 2: the bar, 64px tall, with the search box. Phase 3: the user menu at the right end.                                                                                              |
| `frontend/src/App.tsx`                                                | Phase 2: renders the top bar above the routes, inside `main`.                                                                                                                           |
| `frontend/src/components/Rail.tsx`                                    | Phase 3: drops the theme toggle.                                                                                                                                                        |
| `frontend/src/styles/global.css`                                      | Phase 3: removes the `.theme-toggle` rules.                                                                                                                                             |
| `frontend/src/App.test.tsx`, `TopBar.test.tsx` (new), `Rail.test.tsx` | Updated with each phase.                                                                                                                                                                |

**Part 11. Docs**

| File                                                         | Change                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/STATUS.md`                                             | What's done, how to run locally (the local account's email and password), how to run `npm run start`, and what's still open.                                                                                                                                 |
| `docs/TECH_STACK.md`                                         | Supabase, Render, Postgres, the four dependencies and the two entry points. Replaces "Later, Supabase will provide...".                                                                                                                                       |
| `docs/specs/accounts.md`, `platform.md`                      | Only where the build differs from them (see Risk 12): the local sign-in route, the two entry points.                                                                                                                                                         |

### What the parts agree on

| Contract                                                                                                                              | Made by | Used by          |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------- | ---------------- |
| `create_app(local: bool)`. `app.main:app` is deployed, `app.local:app` is local. Neither can be switched by a setting.                | 1       | 2, 6             |
| The routers and routes mounted by `create_app`: `public.router` and `local_auth.router` (Part 2), `session.router` (Part 2), the record routers (3), `search.router` (7). Every route but the public ones is mounted with the sign-in check. | 1       | 2, 3, 7          |
| `CurrentUser`: `id`, `email`, `name`, and `display_name` (the name, else the email).                                                  | 2       | 3                |
| `GET /api/me` gives `{id, name, email, time_zone}`. `GET /api/config` gives `{mode, supabase_url, supabase_publishable_key}`, where `mode` is `local` or `supabase`. | 2       | 4                |
| `POST /api/local/sign-in` with `{email, password}` gives `{access_token}`. The local account is fixed and lives in one place.          | 2       | 4, 6             |
| Test helper: `client` is signed in as person A, and `client_as(...)` acts as another one.                                             | 2       | 3, 7             |
| Records and activities have `created_by` and `updated_by`, each `{id, name}` or null.                                                 | 3       | 5                |
| `records.search_condition(columns, q)`.                                                                                               | 3       | 7                |
| `GET /api/search` gives `{organizations: [{id, name, industry}], contacts: [{id, name, organization_name, job_title}], deals: [{id, name, organization_name, stage}]}`, each list at most 5 and ordered by name. | 7       | 8                |
| `useAuth()` gives `{user, signOut}`. `getAccessToken()` gives the current token or nothing.                                           | 4       | 9, `client.ts`   |
| `lib/clock.ts`: `setTimeZone(zone)`, `today()`, `now()`.                                                                              | 5       | 4                |
| The saved login and token files from `global-setup`.                                                                                  | 6       | every e2e spec   |

## 2. Order of work

Each phase ends with `npm run check:quick` passing, and with `npm run check` before the last one. A phase's parts run at the same time where the table above allows, and are joined at the end of the phase.

### Phase 0: Before any code

1. Run `npm run check` on the clean branch, to know it starts green.
2. The product owner confirms in Supabase and Render, since `.env` is closed to Claude (Risk 11):
   - which signing key the Supabase project uses for sign-in tokens (Risk 3);
   - the Postgres address to use from Render (Risk 7);
   - one account with a name, and a second without one, to try the name rule;
   - that a Render account exists.
3. Record the answers in the notes at the top of `STATUS.md`, so the build uses them.

### Phase 1: Sign-in and the database

1. **Foundations, Parts 1 and 2 together.** Write the failing tests first, then the code: configuration, the database, the new tables and migration, `create_app`, the two entry points, token checking, the public routes and `/api/me`. The sign-in check is on every router from the start, so a route can't be added unprotected. Gate: `pytest` for these files passes.
2. **Records, Part 3.** Authors, the team time zone, the decimal and ID fixes, and the updated old tests. Gate: the whole backend suite passes, and `pytest --durations=20` shows nothing near a second.
3. **Screens, Parts 4 and 5 together,** from the contracts. Part 4 builds against a fake API with the same shapes. Gate: Vitest passes, with the new files covered.
4. **End to end, Part 6.** The saved logins, the token helper, and the sign-in and author specs. All eleven existing specs must pass unchanged (`theme.spec.ts` still finds the rail's toggle until Phase 3), which proves "signed in, everything works as before" (success criterion 2).
5. **Join and try it.**
   - `npm run check:quick`, then `npm run check`.
   - `npm run dev`: the sign-in screen appears, the local account gets in, and the data is the local file's.
   - `npm run start` against Supabase, by the product owner (Risk 11): sign in with their own account, add a record, see their name on it. This is the first time anything reaches Postgres, so it comes before search and the menu are built on top.

At the end of Phase 1 there is no sign-out button and no System theme. Both arrive in Phase 3.

### Phase 2: Search

1. Parts 7 and 8 together, tests first. Part 1's agent adds the router line to `main.py`, and Part 10 adds the top bar to `App.tsx`.
2. **Join.** `npm run check:quick`, then `e2e/search.spec.ts` against the sample data. Try it by eye in Chrome, in both modes, with a long name and a name with no match.

### Phase 3: The user menu

1. Part 9, tests first, and Part 10 adds the menu to the top bar, removes the toggle from the rail and its CSS.
2. **Join.** `npm run check:quick`, then the theme and menu specs. Try it by eye in Chrome: all three choices in the menu, System with the device in light and in dark, and signing out and back in.

### Phase 4: Finish

1. Part 11: `STATUS.md`, `TECH_STACK.md`, and the spec where the build differs from it, said so in the reply (AGENTS.md).
2. `npm run check` in full. Fix what it finds without weakening a rule.
3. Deploy: the product owner enters the three Supabase settings in Render, deploys `render.yaml`, and tries the onrender.com address (success criterion 6, NFR10).
4. Review against `docs/REVIEW.md`, then follow `docs/IMPROVE.md` after the review fixes and before the merge.

## 3. Risks

1. **Postgres is never run by the tests.** CI has no Postgres and no secrets, so every difference between SQLite and Postgres is a bug that only the real Supabase shows. The ones found so far are all in the plan: integers stop at 2.1 billion (deal values, and the 404 for a huge ID), `SUM` returns a decimal, `PRAGMA` is SQLite-only, and sort order for names can differ between the two. Mitigation: tests that compile every table and the migration for the Postgres dialect, a test that totals come out as whole numbers, and Phase 1's real run. Anything the real run shows gets a test that would have caught it.
2. **Four new dependencies.** Each one is argued above. `@supabase/supabase-js` is big, and importing it in every test would slow them, so the unit tests replace the module and never load it.
3. **The project's token signing key isn't known.** New Supabase projects sign with a key pair, and the public half is published, which is what `auth.py` assumes. An older project signs with a shared secret, which the intent's three settings don't include. If that's the case, there are two choices for the product owner: add a fourth setting for the secret, or ask Supabase about each token, which makes removal immediate (it would change C21) but adds a network call to every request. Phase 0 settles it before any code depends on it.
4. **Local mode must never run on the internet.** Local sign-in accepts a fixed password. It's kept out of the deployed app by having two entry points and not a setting, so no mistake in Render's settings can switch it on. A test checks that `app.main` has no local sign-in route and refuses the local token, and that `app.local` never reads `DATABASE_URL`.
5. **Row level security is the only thing between the browser's key and the data.** If the migration misses a table, or a later one adds a table without it, the whole CRM is readable by anyone. The migration test lists every table in the metadata, so a new table without the statement fails. Phase 4 also asks Supabase's own data address for a table with the publishable key and no token, and expects nothing back.
6. **The first sign-in can race.** A new person's first page load makes several requests at once, and two of them could both try to create their row. The frontend waits for `/api/me` before sending any others, and the backend handles a duplicate by reading the row that won. Both have tests.
7. **Getting from Render to Supabase.** Supabase's direct database address may be IPv6-only, which a free Render service may not reach, and its transaction pooler doesn't allow what psycopg does by default. The session pooler address is the likely one to use. Phase 0 settles it, and the first deploy confirms it. Idle connections are also dropped when the free plan sleeps, hence `pool_pre_ping`.
8. **Render's build needs Node, Python and uv together.** If Render's Python build has no Node, or won't install uv, the fallback is a short Dockerfile and `runtime: docker` in `render.yaml`. That's a small change, and it's found at the first deploy, not before.
9. **Tests must each stay under a second.** Likely culprits: making keys (an elliptic curve key is instant, an RSA one is not, so tests use the first), the migration run in every backend test (now two migrations), and loading the Supabase module (replaced in tests). Phase 1 checks `pytest --durations` and Vitest's per-test times, and Phases 2 and 3 do again.
10. **Time zones need care.** Browser dates now come from `Intl` with the team zone, and the server's from `zoneinfo`. They have to agree around midnight, around the end of a month, and on the days the clocks change. Tests fix the instant and the zone, and include a late evening in New York, which is already the next day in UTC. Times already in someone's local file were written in that computer's zone, so they read as team time after the change. That's only development data.
11. **Claude can't read `.env`.** The auto-mode rules deny it, and the plan doesn't work around that. Claude never needs the file: the Supabase settings are entered by the product owner, and the real run in Phases 1 and 4 is started by the owner, or by Claude only with their go-ahead since it uses the shared database. Everything else uses the local account.
12. **The spec will need small corrections.** The build adds things the spec doesn't name: two entry points, the local sign-in route, `create_app`, the new dependencies. Part 11 records them in `accounts.md` and `platform.md` in the same change. Nothing here goes against `intent.md`.
13. **Search folds case differently.** SQLite's `lower()` only handles plain English letters, while Postgres's handles accented ones. "Works the same on SQLite and Postgres" holds for English letters, which is what the tests check. A name with an accented capital might match on one and not the other.
14. **One part touched in three phases.** The shell (Part 10) is edited in Phases 2 and 3 so the others never share a file. Its edits are small, and a merge between them can't conflict because nobody else touches its files.
15. **The e2e logins live on two sites.** The empty CRM runs on its own address, and a login saved for one site is no good on the other. Global setup saves both. A stale saved login (the database was reseeded, so the person's row is gone) is harmless, since the backend creates the row again on the next request.

## 4. Proof

`npm run check` passes, which includes 80% unit coverage on the backend and the frontend, and `npm run check` never touches Supabase, with or without the settings in `.env` (success criterion 1). Every unit test runs in under a second (NFR13).

### Unit tests, backend (pytest)

**`test_database.py` (new)**

- The local app builds a SQLite engine from `ACCOUNTABLE_DB`, and a `DATABASE_URL` set to a made-up Postgres address changes nothing.
- The deployed app builds a Postgres engine from `DATABASE_URL`, with `postgresql://` rewritten to the driver. Building it connects to nothing.
- The deployed app with no `DATABASE_URL`, `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` stops with a message naming the setting.
- A `TEAM_TIME_ZONE` that isn't a real zone stops the start with a clear message. The default is `America/New_York`.
- Foreign keys and WAL are turned on for SQLite, and nothing SQLite-only is sent to Postgres.
- A database with no tables is new. One that has been migrated isn't, even if every record was deleted, so it's never seeded twice (S38).
- Every table compiles for the Postgres dialect, `deals.value` is a big integer, and `users.id` is text.
- The row level security statements are made for every table, `users` and `alembic_version` included, and for none on SQLite (C20, Risk 5).

**`test_migrations.py`**

- A new database gets `users`, the author columns (empty) and the indexes.
- An existing database with records keeps every row, and the new columns are null.
- Upgrading again changes nothing, and `downgrade` removes what `upgrade` added.

**`test_static.py` (new)**

- With a built frontend folder, `/` and `/deals/3` return `index.html`, and an asset is returned as itself.
- `/api/nothing` is a JSON 404, not the page.
- With no built frontend, the API still works.

**`test_auth.py` (new)** (uses test keys, never the network)

- A good token gives the person, and creates their `users` row on the first request.
- A changed name or email is updated on the next request. A person with no name is shown by their email.
- A missing token, a wrong signature, an expired token, a wrong audience and a wrong issuer each give a 401.
- Two first requests at the same time both succeed (Risk 6).
- Every route under `/api`, found by walking the app's routes, gives a 401 with no token, except `GET /api/health` and `GET /api/config`. A route added later without the check fails this test.
- `/api/config` gives the Supabase address and key in the deployed app and `local` in the local one, and never anything secret.
- The local app accepts the local token and gives it for the right password only. The deployed app has no local sign-in route and refuses the local token (Risk 4).

**`test_session.py` (new):** `/api/me` gives the person and the team time zone.

**`test_health.py`:** still answers with no token.

**`test_authors.py` (new)**

- Creating an organization, a contact, a deal and an activity sets both author fields to the person.
- Editing sets `updated_by` and leaves `created_by`. A second person's edit shows them as last changed by, with the first still the author.
- A body that tries to set `created_by` or `updated_by` is ignored.
- Moving a deal by drag and by the form, and marking a follow-up done, set `updated_by`. A stage change entry is by whoever moved the deal.
- Winning a deal sets `updated_by` on the contact who becomes a customer (S41). Renumbering the other cards in a column doesn't.
- Records from before sign-in, and the sample data, have no author, and the first edit sets only `updated_by`.
- Timelines, the organization's combined timeline and the dashboard's recent activity all carry the author.

**`test_timezone.py` (new)** (fixes the instant and the zone)

- At 02:30 UTC on 16 June, "today" is 15 June in New York, and a deal due 15 June isn't late.
- The same instant in `Pacific/Auckland` gives a different "today" than in New York.
- Winning a deal sets today's date in the team zone.
- Follow-up states, the dashboard's months and "this month" change over at the team's midnight, including on the last day of a month.
- A new activity's time defaults to now in the team zone.
- The sample data is dated from the team's today.

**`test_ids.py`:** an ID above the largest Postgres integer is still a 404 in the URL and a 422 in a body. A deal value of $1,000,000,000,000 is saved and read back unchanged.

**Totals:** organizations' open value, the dashboard's figures and the board's totals come back as whole numbers (Risk 1).

**`test_seed.py`:** the sample data still has the counts in 6.10, no author, and dates from the team's today.

**`test_search.py` (new)**

- Matches an organization by part of its name, website and industry, a contact by first name, last name, full name, email and job title, and a deal by name, in any case.
- At most 5 in each group, ordered by name. A group with no matches is an empty list. No query gives three empty lists.
- `%` and `_` are searched for as themselves.
- Items carry what the dropdown shows and nothing else, such as no notes or phone numbers.
- Refused with no token (covered by the walk in `test_auth.py`).

### Unit tests, frontend (Vitest)

**Part 4**

- `SignIn.test.tsx`: the fields and button; Enter submits; "Signing in" and disabled while waiting; "Wrong email or password"; "Can't reach the sign-in service. Check your connection."; empty fields marked under the field.
- `AuthGate.test.tsx`: the page color alone while unknown; the sign-in screen when signed out; the app after `/api/me` answers, and no other request before it; a saved session is picked up.
- `AuthProvider.test.tsx`: local mode when `/api/config` says so, Supabase otherwise; sign-out clears the query cache and the stored session; the team time zone from `/api/me` reaches the clock.
- `client.test.ts`: sends the token when there is one and nothing when there isn't; a 401 signs out once even if several fail together; other errors are as before.

**Part 5**

- `clock.test.ts`: today and now in the zone, a late evening in New York, the day clocks change, the last day of a month.
- `format.test.ts`, `stages.test.ts`: defaults come from the team clock, so Late and the won date follow it.
- `Authorship.test.tsx`: "Added by X, date"; "Author not recorded"; the last-changed line only when someone changed it, and none for a record with no author.
- `Timeline.test.tsx`, `RecentActivity.test.tsx`: the name shows, and nothing shows for no author.
- `OrganizationPage`, `ContactPage` and `DealPage` tests: the line is there. `ActivityForm.test.tsx`: the default time is in the team zone. `Dashboard.test.tsx`: uses the team's today.

**Part 8, `GlobalSearch.test.tsx`** (fake timers)

- Nothing is requested while the box is empty.
- One request, 200ms after typing stops, and a slower earlier answer can't replace a newer one.
- The headings appear in order, a group with no matches is left out, and each row shows its detail line.
- "No results for ..." and "Search isn't working. Try again." appear when they should.
- Clicking a row, or Enter on the highlighted one, opens the record, closes the dropdown and clears the box. Enter with nothing highlighted does nothing.
- Down and Up move through all three groups in order. Escape closes. A click outside closes and keeps the text.
- It's a combobox: the roles, `aria-expanded` and the active option are right.

**Part 9**

- `theme.test.ts`: light, dark and system are read and saved under `accountable-theme`; nothing or junk gives light; a browser that refuses storage gives light and doesn't crash; System follows the device's setting and keeps following it, and stops once another choice is made.
- `themeBoot.test.ts`: the real script from `index.html` handles all three, junk, a storage that throws and a missing `matchMedia`.
- `initials.test.ts`: "Ada Lovelace" is AL, "Ada" is A, three words give the first and last, extra spaces, and an email alone gives its first letter in capitals.
- `UserMenu.test.tsx`: the button is named for the person and shows their initials; the panel shows name, email and the three choices with a check on the current one; picking one applies it and closes; Escape closes and gives focus back; a click outside closes; arrow keys move; "Sign out" calls `signOut`.

**Part 10:** `TopBar.test.tsx` shows the search and the menu. `Rail.test.tsx` shows the five links and nothing else. `App.test.tsx` shows the bar above the routes. `tokens.test.ts` is unchanged, since the colors are the same, and it still has to pass (it reads the table in `appearance.md`).

### End-to-end tests (Playwright)

All specs use the shared `test` from `helpers.ts`, so each also fails on any console error or failed request. The eleven existing specs run signed in as the local account and need no change until Phase 3, when `theme.spec.ts` moves to the menu.

**`sign-in.spec.ts` (new)** (starts signed out)

1. Every address, `/`, the five sections, a record page and an address that doesn't exist, shows the sign-in screen and no rail.
2. `/api/organizations` with no token gives 401, while `/api/health` gives 200.
3. A wrong password shows "Wrong email or password" and stays on the screen.
4. The local account gets in, lands on the address that was asked for, and is still signed in after a reload.
5. A junk token saved in the browser shows the sign-in screen, and not an error page.
6. With `/api/me` held back, a signed-in browser shows only the page color, never the sign-in form.

**`authors.spec.ts` (new)**

1. Adding an organization, a contact, a deal and an activity through the forms shows "Added by Local user, <today>" on the record, and the activity's name in the timeline.
2. Editing one adds "Last changed by Local user".
3. A sample record shows "Author not recorded".
4. Dragging a deal to another column puts the person's name on the stage change entry.

**`search.spec.ts` (new)** (Phase 2)

1. A lowercase part of an organization's name, a contact's and a deal's each find it under the right heading, and clicking it opens that record.
2. Several matches show three groups in order, and 6 organizations with one name show only 5.
3. A search with no match says "No results for ...".
4. The whole flow works from the keyboard: type, Down, Enter.
5. The box is on every page, and picking a result clears it.

**`theme.spec.ts` and `user-menu.spec.ts` (Phase 3)**

1. The menu button is on every page, with the person's initials and name.
2. Opening it shows name, email, the three theme choices and "Sign out".
3. Dark makes the page dark, a panel black and the main button Sea Green with Midnight text. Light brings it back.
4. The choice survives a reload, both ways, and a held-back reload is dark before the app loads (the old first-paint test, kept).
5. System with the browser set to dark is dark, and switching the browser to light switches the page with no reload.
6. Dark mode still reaches dialogs, messages, the chart and the board, and the Won chip (the old tests, using the menu).
7. The menu works from the keyboard and Escape closes it.
8. "Sign out" shows the sign-in screen, the back button doesn't show data, and an API request now gives 401.
9. On the empty CRM, the top bar and menu work.

### Other proof

- **Speed:** `uv run pytest --durations=20` and Vitest's slowest tests are checked at the end of each phase, and nothing is near a second.
- **Real Supabase** (by the product owner, Risk 11), at the end of Phases 1 and 4:
  - `npm run start` on this computer, signed in with their own account and again with an account that has no name; their name and email are shown correctly.
  - Added and changed records show the right person, with a second person signed in at the same time on another browser.
  - The sample data is there once, and not again after a restart.
  - Asking Supabase's own data address for a table with only the publishable key gives nothing back (success criterion 6 and Risk 5).
  - The Render address works after the free plan has slept, and a refresh on a record page works.
- **Time zone:** a deal due today, viewed in the evening in New York on Render, isn't Late.
- **Looks:** ui-check against the brand and `docs/spec.md`, then Claude's walk through every screen in Chrome in light, dark and System (NFR10), and then the product owner's own check (D21, D32).
- **`npm run check`** passes (success criterion 1).
