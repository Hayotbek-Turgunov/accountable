# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Tests and fixes:** each new test would fail without the change it covers. Undo the change in a scratch copy to check any you doubt. A fix or a check covers every place the problem can occur, not only the one where it was found.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `plan.md` and the spec say, with nothing missing and nothing extra. The spec is `docs/spec.md` plus the area files in `docs/specs/` that the change touches, found through the index in `docs/spec.md`. Check the requirements, decisions, business rules, API and screens in each of those files. Also check that the area files the change affects were updated in the same change, and that `docs/spec.md` still matches if its summary or index changed. Also check that nothing still points at what the change moved or renamed, in `.claude/`, `docs/` and the tests.
- **Not in spec.md:** flag any code that does something neither `docs/spec.md` nor the area files in `docs/specs/` describe. That includes what a library does by default, such as routes FastAPI adds.
- **Coding standards:** the change follows `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
