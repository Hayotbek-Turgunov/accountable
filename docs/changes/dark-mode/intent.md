# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Decisions

- **Toggle:** at the bottom of the left rail, so it shows on every page without changing the page headers.
- **Remembering:** the choice is saved in the browser (localStorage) and applied before the first paint, so a reload doesn't flash light mode. It doesn't follow the user to another browser, and the backend and database don't change.
- **Surfaces:** the brand's dark values: page `#04232E`, black panels and cards. Sea Mist for text on them.
- **Main buttons and the Won chip:** Sea Green with Midnight text in dark mode, in place of Midnight with white text. Light mode keeps Midnight.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Spec updates this change will need

spec.md currently lists dark mode under "Not in the product" (section 2) and says "light mode" in NFR5. Both change when this ships, along with the tokens table in 6.7 and the rail description in 6.5.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
