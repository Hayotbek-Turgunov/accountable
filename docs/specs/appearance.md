# Spec: Appearance

Light and dark mode, colors, fonts, chips and wording. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 3 Worth knowing

- **The theme is per browser, not per person.** The choice (Light, Dark or System) is saved in the browser, not the database or the account. A different browser, or cleared site data, starts in light mode (C22). Two people sharing one browser share the choice.

## 4 Decisions

### 4.1 Made by the product owner

- **D27.** Pipeline stages use the brand palette, with no new colors.
- **D28.** Chip sizes stay as they are.
- **D35.** The look follows mockup B, Midnight rail (6.13).
- **D36.** The choice is saved in the browser, so the backend and database don't change. The first version had a dark mode toggle at the bottom of the rail and ignored the device's own setting. D44 replaced both.
- **D37.** In dark mode the main buttons and the Won chip are Sea Green with Midnight text. In light mode they stay Midnight.
- **D38.** In dark mode the page is `#04232E` with black panels and cards, as in the brand. Light mode looks as it did before dark mode.
- **D44.** The theme moves from the dark mode button into the user menu under the person's initials, as Light, Dark or System. System follows the device's setting.

### 4.2 Raised as concerns during the MVP, dark mode and multi-user

- **C7. Small text uses darker shades of the brand colors.** White on Cerulean `#118AB2` is 3.96:1 and on Raspberry `#EF476F` is 3.62:1, below the 4.5:1 that small text needs.
- **C9. Chips** are 22px high, with 12px text and 8px side padding.
- **C14. Dark panels sit close to the page color.** Black panels on `#04232E` are only 1.29:1 apart, and the rail's Midnight on that page is 1.35:1. Panels have no outline, so the layers read by a small difference in darkness. It follows the brand, and the product owner checks it by eye (NFR10).
- **C15. Won and New share a color in dark mode.** Midnight, the Won color, can't be seen on black, so Won follows D37 and uses Sea Green on its chip, which is also New's color. The chips still differ (Won is solid, New is a tint), and the Won stage dot uses Sea Mist instead (6.7).
- **C16. Small text in dark mode uses lighter shades of the brand colors**, as C7 does the other way round. Cerulean `#118AB2` is 4.13:1 on the dark page and Raspberry `#EF476F` is 4.51:1, so links and error text use lighter ones. Fills behind white text keep the light-mode shades (6.7).
- **C17. Light mode has small text under 4.5:1.** Secondary text (ink at 65%) is 4.25:1 on a white panel, and the Sea Green and Marigold chips are 4.36:1 and 4.24:1. This dates from the MVP, and the dark mode change left light mode as it was. Dark mode meets the rule everywhere.
- **C22. A new browser still starts in Light, not System.** The intent doesn't say which one is the default. Light keeps what people had before (FR37), and anyone who prefers System picks it once.

### 4.3 Made by Claude during the MVP, dark mode and multi-user

- **S18.** Stage colors follow the brand's order: Sea Green, Marigold, Coral, then Cerulean. Raspberry is kept for late, overdue and delete.
- **S30.** The rail stays Midnight in both modes. Its Sea Mist text and Sea Green icon already suit a dark page.
- **S31.** In the user menu, the three theme choices are named for what they are: "Light", "Dark" and "System", with a Sun, Moon and Monitor icon and a check on the current one. The menu's button is named for the person, not the theme.
- **S32.** Dark mode has no shadows on panels and cards, since they can't be seen on black. Dialogs, the user menu, the search dropdown and a card being dragged keep theirs.
- **S33.** The theme is saved under the key `accountable-theme` as `light`, `dark` or `system`. A script in `index.html` applies it before the app loads, working out System from the device's setting. `index.html` also links the stylesheets itself, so the first paint already has the right page color and a reload doesn't flash white. While System is chosen, the page follows the device's setting live, without a reload.
- **S34.** Messages and the chart's tooltip stay Midnight with white text in both modes, like the rail. A message about an error stays Raspberry.
- **S35.** In dark mode the page behind a dialog fades almost to the page color, so a black dialog stands out from the black panels under it.

## 5.1 Functional

**Appearance**

- **FR36.** The user menu in the top bar, on every page, has a Theme choice of Light, Dark or System (D44, `accounts.md`). The change applies at once to everything on screen: pages, tables, charts, the board, dialogs, forms and messages. System follows the device's light or dark setting, and keeps following it if it changes. The sign-in screen follows the saved choice too.
- **FR37.** A browser that has never chosen opens in light mode (C22). The choice is saved in the browser and applied before the first paint, so a reload shows no flash of the other mode (D36, S33).

## 5.2 Non-functional

- **NFR6. Brand:** follows the brand skill: fonts, colors, light and dark surfaces, no single-edge borders, gradients used sparingly, plain wording, and money always shown with its currency. The brand comes before general design guidance.
- **NFR7. Readability:** small text meets a 4.5:1 contrast ratio in both modes (C7, C16), apart from the light mode cases in C17.

## 6.7 Visual design

- **Fonts:**
  - Instrument Sans for headings and body.
  - Instrument Serif italic for the occasional accent, such as empty-state lines.
  - JetBrains Mono for money, percentages, counts and dates in tables and figures.
- **Themes:** light is the default (C22), and System picks light or dark from the device. The sets below are the only two, so System has no colors of its own. The colors that differ in dark mode are set twice in `frontend/src/styles/tokens.css`: on `:root` for light and on `[data-theme="dark"]` for dark. Components, charts and dialogs take every color from these tokens, with none written in by hand. The dark set also turns on `color-scheme: dark`, so scrollbars and native pickers follow.
- **Color tokens** (`frontend/src/styles/tokens.css`). Where a row has one value, it's the same in both modes. Light ratios are on a white panel. Dark ratios are the lowest of the page and a panel.

  | Token            | Light                | Dark                                    | Use                                                                 |
  | ---------------- | -------------------- | --------------------------------------- | ------------------------------------------------------------------- |
  | page             | `#F0F4F5`            | `#04232E`                               | page background, inputs, cards inside panels                        |
  | panel            | `#FFFFFF`            | `#000000`                               | panels, board cards, dialogs                                        |
  | midnight         | `#073B4C`            | `#073B4C`                               | the rail, messages, the chart's tooltip and the revenue won card (S34) |
  | ink              | `#073B4C`            | `#CDD8DB`                               | text and icons (11.24:1 in dark)                                    |
  | ink-muted        | ink at 65%           | ink at 65%                              | secondary text, table headings (5.51:1 in dark)                     |
  | ink tints        | ink at a few percent | ink at a few percent, a little stronger | hover rows, track backgrounds, chip backgrounds                     |
  | action           | `#073B4C`            | `#06D6A0`                               | main buttons and the Won chip                                       |
  | on-action        | `#FFFFFF`            | `#073B4C`                               | text on main buttons (6.40:1 in dark)                               |
  | on-won           | `#CDD8DB`            | `#073B4C`                               | text on the Won chip                                                |
  | sea-green        | `#06D6A0`            | same                                    | brand mark, active icon, chart series, fills                        |
  | sea-green-text   | `#04805F`            | `#06D6A0`                               | Sea Green as small text (4.93:1 in light, 8.66:1 in dark)           |
  | marigold         | `#FFC145`            | same                                    | second series, fills                                                |
  | marigold-text    | `#9A6A00`            | `#FFC145`                               | Marigold as small text (4.73:1 in light, 10.09:1 in dark)           |
  | coral            | `#F78C6B`            | same                                    | third series, fills                                                 |
  | coral-text       | `#A8482A`            | `#F78C6B`                               | Coral as small text (6.94:1 in dark)                                |
  | cerulean         | `#118AB2`            | same                                    | chart series, email icon                                            |
  | cerulean-strong  | `#0B6E8F`            | `#4DB8DB`                               | links, small text and focus rings (5.77:1 in light, 7.16:1 in dark) |
  | cerulean-fill    | `#0B6E8F`            | `#0B6E8F`                               | fills behind white text (5.77:1)                                    |
  | raspberry        | `#EF476F`            | same                                    | the brand's alert color, used as a tint                             |
  | raspberry-strong | `#C9244D`            | `#FF6B8A`                               | error messages and alert text (5.46:1 in light, 6.01:1 in dark)     |
  | raspberry-fill   | `#C9244D`            | `#C9244D`                               | delete buttons, with white text (5.46:1)                            |
  | sea-mist         | `#CDD8DB`            | same                                    | text on Midnight                                                    |
  | lost             | `#C3CED2`            | `#6B7D84`                               | the Lost stage's dot (3.81:1 in dark)                               |
  | stage-won        | `#073B4C`            | `#CDD8DB`                               | the Won stage's dot and accents                                     |

- **Stage colors** (S18, C15): New Sea Green, Qualified Marigold, Proposal Coral, Negotiation strong Cerulean, Won Midnight (Sea Mist in dark mode), Lost light grey (a darker grey in dark mode).
- **Status colors:** Lead Marigold, Qualified Cerulean, Customer Sea Green.
- **Activity colors:** Note Marigold, Call Sea Green, Email Cerulean, Stage change in the ink color.
- **Shapes:** panels and dialogs have a 16px radius, cards 12px, and buttons and inputs 8px. Panels have no outline and, in light mode, a very soft shadow (S32). There are no borders on one edge of a panel, no line across the top of the page and no gradient fills.
- **Top bar:** the search box is a panel-colored input with an 8px radius. The user menu button is a 40px circle in the action color with the on-action color for the initials. The menu and the search dropdown are panels with a 16px radius and a soft shadow in both modes. None of them use new colors or outlines.
- **Spacing:** an 8px grid. Panels have 28px padding and 24px gaps between them.

## 6.8 Chips

Chips are pills with a light tint of their color, sized as in C9. The text is a darkened shade of the color in light mode and a lightened one in dark mode (the `-text` tokens). They're used for stage, status, Late and follow-up states. The Won chip is solid, in the action color: Midnight with Sea Mist text in light mode and Sea Green with Midnight text in dark mode (D37). The Lost chip is light grey with Midnight text in light mode and a tint of the dark grey with Sea Mist text in dark mode.

## 6.9 Wording

- Money always shows its currency: `$48,200` everywhere, and short forms such as `$1.2M` only on chart axes.
- Dates read "23 Dec 2026".
- Labels are short and plain: "New deal", "Log activity", "Mark done".
- No exclamation marks and no jargon.

## 6.13 Where the look comes from

The look follows mockup B, Midnight rail: `docs/mockups/mockup-b-midnight-rail.html`, with a screenshot beside it taken at 1440px wide. It only drew the dashboard, in light mode. The other screens follow its style, and dark mode follows the brand's dark surfaces (D38), since there's no mockup of it. Where the mockup and this spec differ, this spec is right. Mockups A and C weren't chosen and are kept for reference only.
