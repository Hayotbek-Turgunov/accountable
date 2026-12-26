# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It summarizes the whole product as it stands today and indexes the area files
- `docs/specs/<area>.md`: the detail, one file per product area (deals, contacts, dashboard and so on). After `docs/spec.md`, read only the area files the current change touches, not all of them
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. Only read the current change's folder, the one named after the current branch. The others are history
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read it before writing or changing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## When the build differs from the plan

Keep the spec up to date in the same change: every area file in `docs/specs/` that the change affects, and `docs/spec.md` if the summary or the index no longer matches.

If what you build differs from the current change's `plan.md`, from `docs/spec.md` or from an area file, even for the better, update that document in the same change and say so in your reply. If it goes against `intent.md`, such as touching a part it says won't change, ask the user first.

Two things keep getting missed, so check for them before you finish:

- Behavior nobody asked for, including what a library gives by default (FastAPI's `/docs` routes, raw SQL such as a `PRAGMA`) and a backend fix inside a frontend change. Describe it in the spec and plan, or remove it.
- Leftovers of what the change moved or renamed. Search the whole repo, `.claude/`, `docs/` and the tests included, for the old name, path or control, and fix each hit.

## Testing

`npm test` runs every test suite — backend (pytest), frontend (Vitest) and end-to-end (Playwright) — in that order with `&&`, so it stops and fails at the first suite with a failure. Run it before considering any change done. It uses its own database (`ACCOUNTABLE_DB`), so it never touches `data/accountable.db`.

## Checks

`npm run check` is the gate for every change. It runs, in order, and stops at the first failure: Prettier and `ruff format --check`, ESLint (TypeScript, React Hooks, accessibility) and `ruff check`, both with a cyclomatic complexity limit of 15 per function, `tsc` and `ty`, `gitleaks` over the history and the working tree (the git-ignored `.env` is allowed), then `npm test` with at least 80% unit test coverage on the backend and the frontend. Run it before considering any change done, and fix what it finds. Do not weaken a rule or add an ignore to get past it; ask the user first if a rule doesn't suit.

`npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes the formatting. `gitleaks` must be installed (`brew install gitleaks`).

CI (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push, so GitHub never runs the end-to-end tests. Run `npm run check` yourself before you push to cover them.

## Hooks

- Git, `lefthook.yml` (installed by `npm install`): the pre-commit hook formats the staged files, then runs lint, types and gitleaks on what is staged. It skips the tests, so run `npm run check` yourself before you push.
- Claude Code, `.claude/settings.json`: when a turn ends, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick` and sends a failure back to the agent. It blocks once per turn, then lets the agent stop. It skips the run if nothing changed since the last pass.
- Claude Code: `.claude/hooks/block-env-edits.mjs` refuses edits to `.env` and `.env.*` (not `.env.example`), through the edit tools and, as a best effort, through Bash commands that write to them.

## Improving the harness

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
