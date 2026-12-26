# Independent review of `multi-user` against `main`

Against `docs/REVIEW.md`, reading the whole branch diff (7 commits, 140 files) and the area files `accounts.md` and `platform.md`. Style was skipped. I didn't run the test suites. I ran two read-only probes in a scratch folder outside the repo, which are named below. Nothing else in the repo was changed.

## Important

None found. The earlier review's Important finding (a failed key fetch answering 401 and signing people out) is fixed: `auth.py` now raises `Unavailable`, which answers 503, and the frontend only signs out on a 401.

## Nits

1. **A path with a null byte gives a 500.**
   - Where: `backend/app/main.py:54`. Pass: Bugs.
   - Failure: `GET /%00` or `GET /a%00b` on the deployed app. The 404 handler calls `Path.resolve()` on the path, and Python raises `ValueError: embedded null byte`.
   - Seen: I ran it against `create_app(local=True, frontend_dir=<a folder with an index.html>)` with Starlette's test client. Both addresses answered `500 Internal Server Error`. `/deals/3` and `/api/nope` answered as expected, and `..` paths stayed inside the folder and fell back to `index.html`.
   - Effect: a plain-text 500 and a logged traceback. No data is exposed, but anything that scans the site will fill the logs.
   - Fix: treat a path containing `\x00` as not a file, or catch `ValueError` and `OSError` around the `resolve()` and `is_file()` calls.

2. **The deployed app publishes its API description with no token, and no document mentions it.**
   - Where: `backend/app/main.py:64` (`FastAPI(title="Accountable", ...)` with default settings). Pass: Not in spec.md.
   - Failure: `GET /docs` and `GET /openapi.json` answer 200 with no token (seen in the same probe). They sit outside `/api`, so the route walk in `test_auth.py` doesn't see them. C19 in `docs/specs/accounts.md` says exactly two routes answer without a token.
   - Effect: signed-out visitors can read every route and request body. There is no data in it.
   - Fix: pass `docs_url=None, redoc_url=None, openapi_url=None` when `local` is false, or add the three routes to C19.
   - The earlier review reported the same thing. I confirmed it.

3. **Two sign-in failures show "Can't reach the sign-in service" when the service answered.**
   - Where: `frontend/src/auth/AuthProvider.tsx:106` and `frontend/src/auth/supabaseClient.ts:23`. Pass: Bugs.
   - Failure A: sign-in works, then `/api/me` answers 401, which `loadUser` returns as "unauthorized" and `signIn` turns into "unreachable". This is what a Supabase project signing with a shared secret would show, which Risk 3 and S43 say hasn't been checked. Every person would see a connection message, with nothing in it pointing at the real cause.
   - Failure B: `REFUSED_BY_SUPABASE` is `[400, 401, 422]`. Supabase's "too many attempts" answer (429) falls through to "unreachable".
   - Fix: return a third result for A (for example "not accepted") with its own message, and map 429 to a "try again in a minute" message.
   - A is also in the earlier review. B is new.

4. **A first start that fails between the migration and the seeding leaves the shared database permanently empty.**
   - Where: `backend/app/main.py:25-29`. Pass: Bugs.
   - Failure: `database_is_new` is read first, then `migrate` commits the tables, then `seed` runs in its own transaction. If the process stops or the seed fails after the migration (Render restarting the free service, a Postgres error in the sample data), the next start sees our tables, decides the database isn't new, and never loads the sample data.
   - Effect: the team starts with an empty CRM and no error. That contradicts S38 ("Supabase gets the sample data once"), though only in this failure case.
   - Fix: decide on an empty `organizations`, `contacts` and `deals` plus no migration history, or record that the seed finished, or log a clear line when a new database was migrated but not seeded.

## Not verified

These aren't findings. They are things the code and tests can't show, and they are the biggest risks on this branch.

- **Nothing has run against Postgres.** The tests compile the SQL for Postgres and check the migration text, but `psycopg`, `prepare_threshold: None` behind the pooler, row level security, the `BigInteger` change and `whole()` have only been read. The branch's own STATUS says the same. The real-Supabase run is the check that matters.
- **The signing key type of the real project** (`auth.py` accepts only ES256 and RS256). A project on the older shared-secret setup would refuse every sign-in, and nit 3A would hide why.
- **Render's build** (curl-installed uv, Node in the Python runtime) is described in `render.yaml` and has never run.

## Passes with nothing found

- **Security:**
  - Every router except `public` is mounted with `current_user`, and the user comes only from the token.
  - `LocalVerifier` and the local sign-in route exist only when `app.local:app` started the app. The deployed app has neither.
  - `/api/config` returns only the project address and the publishable key.
  - The migration enables row level security on all six tables, including `alembic_version`.
  - The local sign-in compares both fields before answering.
- **Tests and fixes:** the new tests I sampled would fail without their change (the 503 test expects 503 where the old code gave 401, and the route walk covers every `/api` route in both entry points). I didn't undo any change to check.
- **Matches spec.md and plan.md:** `accounts.md` and `platform.md` match the code on S43 (503), the two entry points, `MAX_ID` and the Postgres engine settings. `plan.md` lists `timeline.py` and `dashboard.py` as changed, but they are untouched. They didn't need changes, since timelines go through `labelled_activities` and the dashboard sums Python integers.
- **Coding standards:** skipped as asked.

## Also in the earlier review, not repeated

Dropping a card where it was still marks the deal as last changed by that person (`change_stage`, consistent with 6.3), and the team clock in `frontend/src/lib/clock.ts` shifts by an hour once a year in a spring-forward gap. Both are listed in `docs/STATUS.md`.
