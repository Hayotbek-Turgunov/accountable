# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs every test suite — backend (pytest), frontend (Vitest) and end-to-end (Playwright) — in that order with `&&`, so it stops and fails at the first suite with a failure. Run it before considering any change done. It uses its own database (`ACCOUNTABLE_DB`), so it never touches `data/accountable.db`.
