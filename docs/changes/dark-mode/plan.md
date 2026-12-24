# Plan: dark mode

This plan builds what `docs/spec.md` describes (FR36, FR37, D36 to D38, section 6.7) for the intent in `intent.md`. Where they disagree, the intent comes first, then the spec, then this plan. No new dependencies, no backend or database change, and no commits unless the product owner asks.

## 1. Files that change

**What stays the same:** `backend/`, migrations, `package.json`, `playwright.config.ts` and every page's markup apart from the rail. No new package is needed. Contrast is checked with a small function in the tests, and screenshots come from Playwright, which is already installed.

### Frontend

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | Adds the tokens the spec's table lists that don't exist yet (`midnight`, `action`, `on-action`, `on-won`, `cerulean-fill`, `raspberry-fill`, `stage-won`), plus tokens for the literals found in `global.css` (hover shades, tints, scrim, ring around dots, shadows). Light values equal what the app uses today. Then adds a `[data-theme="dark"]` block with the dark values and `color-scheme: dark`. |
| `frontend/src/styles/global.css` | About 45 literal colors (`#fff`, `#0a4c61`, `#ad1d41`, `#f7fafa`, `#e6eced`, many `rgba(...)`) become tokens. Every `var(--ink)` used as a fill (the rail, main button, toast, chart tooltip, Midnight chip, Won stage card) moves to `--midnight` or `--action`, because `--ink` becomes Sea Mist in dark mode. Adds the toggle's style, next to the rail links. |
| `frontend/index.html` | A short inline script in `<head>` reads `accountable-theme` from localStorage and sets `data-theme` on `<html>` before the first paint (S33). |
| `frontend/src/lib/theme.ts` (new) | `readTheme`, `saveTheme`, `applyTheme`. Light unless the stored value is exactly `dark`. Survives a browser that refuses localStorage. |
| `frontend/src/components/ThemeToggle.tsx` (new) | The rail button: Moon above "Dark" in light mode, Sun above "Light" in dark mode (S31), `aria-pressed`, keyboard operable. |
| `frontend/src/components/Rail.tsx` | Renders the toggle at the bottom. The mark's hard-coded `#073B4C` stroke becomes a token. |
| `frontend/src/lib/stages.ts` | `STAGE_COLORS` returns token references such as `var(--stage-new)` in place of hex. |
| `frontend/src/components/Timeline.tsx` | `ACTIVITY_COLORS` and the inline `#fff` and `#073B4C` become tokens. |
| `frontend/src/pages/dashboard/RevenuePanel.tsx` | The chart's colors (`SEA`, `MARIGOLD`, `CERULEAN`, `INK_MUTED`, grid, cursor, dot fill, "Next 6 months" label) become tokens. |
| `frontend/src/pages/dashboard/PipelinePanel.tsx` | The inline `#fff` on the Negotiation part becomes a token. |

### Tests and docs

| File | Change |
|---|---|
| `frontend/src/lib/theme.test.ts` (new) | Theme logic, see Proof. |
| `frontend/src/lib/themeBoot.test.ts` (new) | Runs the inline script from `index.html` in jsdom. |
| `frontend/src/components/ThemeToggle.test.tsx` (new) | The toggle's behavior. |
| `frontend/src/styles/tokens.test.ts` (new) | No colors outside `tokens.css`, dark overrides match real tokens, contrast of every pair in both modes. |
| `frontend/src/test/contrast.ts` (new) | A small contrast-ratio helper for that test. |
| `frontend/src/components/Rail.test.tsx`, `frontend/src/lib/stages.test.ts` | Updated for the toggle and the token colors. |
| `e2e/theme.spec.ts` (new) | The toggle, remembering it, and dark mode reaching dialogs, messages, the chart and the board. |
| `docs/changes/dark-mode/*.png` (new) | The four screenshots from success criterion 3. |
| `docs/spec.md` | Small touch-ups listed in Phase 5. |
| `docs/STATUS.md` | Updated when the work is done. |

## 2. Order of work

Each phase ends with `npm run check:quick` passing.

### Phase 0: Baseline

1. Run `npm run check` on the clean branch, to know it starts green.
2. Before touching code, save a record of light mode as it is today, in the scratchpad and not in the repo. A throwaway Playwright script visits the dashboard, the five lists, one record page of each kind, the board, an open dialog, a toast and the empty CRM, against the e2e servers. For each it saves a screenshot and a dump of the computed color, background, border, shadow, fill and stroke of every element. The dump is what proves "light mode looks exactly as it does today" (a screenshot comparison would be thrown off by relative dates).

### Phase 1: Put every color in tokens, with no visible change

1. Add the new tokens to `tokens.css` with light values equal to today's.
2. Replace the literals in `global.css`, `Rail.tsx`, `stages.ts`, `Timeline.tsx`, `RevenuePanel.tsx` and `PipelinePanel.tsx`. Split `--ink` as in section 1.
3. Chart colors: first try `var(--token)` strings directly in Recharts props, since Chrome accepts `var()` in SVG presentation attributes. If a prop doesn't work, read the computed value of the token instead (Risk 2).
4. Add `tokens.test.ts` with the "no colors outside `tokens.css`" check only. It fails first, and passes when this phase is done.
5. Re-run the Phase 0 script. The dump must match exactly.

### Phase 2: Theme logic and the toggle

1. `theme.ts` and its test, then the inline script in `index.html` and its test.
2. `ThemeToggle.tsx` and its test, added to `Rail.tsx`, with its CSS. At this point it flips the attribute but dark tokens don't exist, so only the toggle visibly changes.

### Phase 3: Dark tokens

1. Add the `[data-theme="dark"]` block with the spec's values. Light still matches the baseline.
2. Go through the places where dark needs a decision, not just a value:
   - toast and chart tooltip: stay Midnight in both modes, with light text (Risk 3)
   - the modal scrim and dialog shadow
   - the ring drawn around dots and avatars in the panel color
   - hover shades on white buttons and table rows
   - the dragged card's shadow
   - focus rings
   - the chart: grid, axis text, cursor, dot fill and the "Next 6 months" label
   - the Lost chip and the Won stage color
3. Walk every screen in dark mode in Chrome, in the order of the baseline list, fixing what looks wrong. Add the contrast test to `tokens.test.ts` as soon as the values settle.

### Phase 4: Tests

1. Finish the unit tests and update `Rail.test.tsx` and `stages.test.ts`.
2. Write `e2e/theme.spec.ts`.
3. Run `npm test` in full.

### Phase 5: Proof, docs and gate

1. Take the four screenshots into `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`, at 1440px wide. They come from a scratch copy of the sample data, never `data/accountable.db`.
2. Re-run the Phase 0 script in light mode one last time to confirm nothing drifted.
3. Update `docs/spec.md`:
   - The `midnight` token row also covers the toast and chart tooltip (Risk 3), with a new S34 saying so.
   - Any ratio that moved while tuning.
4. Update `docs/STATUS.md`.
5. Run `npm run check`. Fix what it finds, without weakening a rule.
6. At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`. Claude's walk-through in Chrome comes first, then the product owner's own check (NFR10, D21, D32).

## 3. Risks

1. **`--ink` is both text and fill today.** It is the rail, main button, toast, tooltip, Midnight chip and Won card background as well as the text color. Flipping it for dark mode without splitting the uses would turn those into pale Sea Mist with white text. Phase 1 splits them while nothing visibly changes, so a mistake shows up in the baseline comparison and not in dark mode.
2. **Chart colors may not accept `var()`.** Recharts passes some props as SVG attributes, and a few (for example the dot `fill` or label props) may be read in JavaScript. If one fails, the fallback is a small hook that reads the computed token and re-renders when `data-theme` changes. That adds code, so it's only used if needed.
3. **Spec gap: toast and chart tooltip.** The spec doesn't say what they look like in dark mode. The plan keeps them Midnight with light text in both modes. They read as raised surfaces on black, and the text keeps its contrast. It's recorded as S34 in Phase 5. If the product owner prefers them to flip, it's a token change.
4. **Light mode could drift.** About 45 literals change in `global.css`, and a rounded or mistyped value would be easy to miss by eye. The computed-style comparison in Phases 0, 1 and 5 is there for that.
5. **The inline script and `theme.ts` can disagree.** The script can't import the module, so the key and the accepted value are written twice. `themeBoot.test.ts` runs the real script, so a change to one without the other fails.
6. **Dark layers are hard to tell apart (C14).** Black panels on `#04232E` are 1.29:1 apart. Nothing in a test can say whether it looks right, so Phase 3 includes the by-eye pass, and the product owner's check follows.
7. **Won and New look alike in dark mode (C15).** The Won stage dot uses Sea Mist to avoid it. The chip is still Sea Green by decision (D37).
8. **Dragging, dialogs and native controls.** The date picker in the forms, the select lists and the scrollbars follow `color-scheme: dark`, but only the by-eye pass in Chrome shows whether they do in practice.
9. **The e2e servers share one database.** The toggle test changes only browser state, so it can't leave data behind. Each Playwright test starts a fresh browser context, so a stored `dark` can't leak into the next test.

## 4. Proof

`npm run check` passes, which includes 80% unit coverage on the frontend. The new files below are fully covered by their own tests.

### Unit tests (Vitest)

**`lib/theme.test.ts`**

- With nothing stored, the theme is light.
- A stored `dark` gives dark, and a stored `light` gives light.
- Any other stored value, such as `blue` or an empty string, gives light.
- If reading localStorage throws, the theme is light and nothing crashes.
- If saving throws, applying the theme still works for the current page.
- `applyTheme("dark")` sets `data-theme="dark"` on `<html>`, and `applyTheme("light")` sets `light`.
- `saveTheme` writes under `accountable-theme`.

**`lib/themeBoot.test.ts`**

- The script from `index.html`, run with `dark` stored, sets `data-theme="dark"`.
- Run with nothing stored, or junk, it leaves light.
- Run with localStorage throwing, it doesn't throw.

**`components/ThemeToggle.test.tsx`**

- In light mode it's a button labelled "Dark", with `aria-pressed` false.
- Clicking it sets `data-theme="dark"`, saves the choice, and the label becomes "Light" with `aria-pressed` true.
- Clicking again goes back to light.
- With `dark` already stored, it starts as "Light".
- It can be used from the keyboard (Enter and Space).

**`components/Rail.test.tsx`**

- The toggle is the last item in the rail and is a button, so the link list is still the five pages.
- It never gets the current-page class.

**`lib/stages.test.ts`**

- Every stage color is a token reference, and Won and Lost point at `stage-won` and `lost`.

**`styles/tokens.test.ts`**

- No color literals (`#hex`, `rgb(`, `rgba(`, `hsl(`) in any `.css`, `.ts` or `.tsx` under `frontend/src` other than `tokens.css` and test files. This is what enforces "colors stay in one place".
- Every token redefined in the dark block exists in `:root`, so a typo can't silently do nothing.
- Every token in the spec's table exists in both modes.
- Contrast, computed from the real token values in each mode:
  - at least 4.5:1: `ink`, `ink-muted`, `sea-green-text`, `marigold-text`, `coral-text`, `cerulean-strong` and `raspberry-strong`, each on both `page` and `panel`; `on-action` on `action`; `on-won` on the Won chip fill; white on `cerulean-fill` and on `raspberry-fill`; `sea-mist` on `midnight`
  - at least 3:1: the chart series colors and the stage dots on `panel`
- The values in the spec's table match: a test reads the dark values and the ratios the spec quotes (for example `ink` on `page` is 11.24:1) so the spec can't drift from the tokens.

**Existing tests**

The `RevenuePanel`, `PipelinePanel`, `Timeline` and `Chip` tests don't assert color values today, so they should pass unchanged. If one fails after Phase 1, the change is a bug and the test isn't to be edited to match.

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

Each test uses the shared `test` from `helpers.ts`, so it also fails on any console error or failed request.

1. **The toggle is on every page.** Visits `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline` and one record page of each kind, and checks the toggle in the rail is visible on each.
2. **It starts light and switches on click.** On a fresh browser the page background is `rgb(240, 244, 245)` and the toggle says "Dark". After one click `<html>` has `data-theme="dark"`, the background is `rgb(4, 35, 46)`, a panel is `rgb(0, 0, 0)`, and the toggle says "Light".
3. **It's remembered after a reload** (success criterion 2). After switching to dark and reloading, the page is still dark, and so is the toggle. Switching back to light and reloading stays light.
4. **It stays on while moving around.** Switch to dark on the dashboard, click through the rail to Pipeline and Deals, and open a deal. Each is still dark.
5. **It works from the keyboard.** Tab to the toggle, press Enter, and the page goes dark.
6. **Dark mode reaches dialogs, messages, the chart and the board.** In dark mode:
   - "New deal" opens a dialog with the panel's black background.
   - Saving a deal shows a toast, and its background is Midnight `rgb(7, 59, 76)`.
   - On the dashboard, the chart's axis text color is the dark one and not the light one.
   - On the pipeline, a card's background is black.
   - A main button is Sea Green `rgb(6, 214, 160)` with Midnight text.
7. **The Won chip follows D37.** On a won deal, the chip is Sea Green with Midnight text in dark mode and Midnight with Sea Mist text in light mode.
8. **Light mode is the default on the empty CRM too.** On the empty-CRM server the page opens light and the toggle works there.

### Other proof

- **Light mode unchanged:** the computed-style comparison from Phase 0 matches after Phase 1 and again at the end of Phase 5, with zero differences.
- **Screenshots:** the four PNGs in `docs/changes/dark-mode/` (success criterion 3).
- **By eye:** Claude has walked every screen and the dialogs in dark mode in Chrome (NFR10), and then the product owner confirms.
- **`npm run check`** passes (success criterion 1).
