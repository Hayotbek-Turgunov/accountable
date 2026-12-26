# Spec: Pipeline

The deals as cards on a board, one column per stage. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.2 Raised as concerns during the MVP and dark mode

- **C2. The Won and Lost columns show every deal.** They keep growing. Showing only recent ones could come later.

### 4.3 Made by Claude during the MVP and dark mode

- **S11.** A new deal goes to the top of its column.

## 5.1 Functional

**Pipeline**

- **FR19.** The board has one column per stage, New to Lost. Each column shows its deal count and total value, and the open columns also show their expected revenue. Won and Lost show "won" or "lost" in its place, since it would only repeat the value (Won) or be $0 (Lost). The board shows the value, expected revenue and count of all open deals.
- **FR20.** Dragging a card to another column changes the deal's stage (with FR13 to FR15). Dragging within a column changes its place. A card can be dropped at any position, and the order survives a refresh.
- **FR21.** The totals update as soon as a card is dropped.
- **FR22.** Each column has an add button that creates a deal at that stage.
- **FR23.** Clicking a card opens the deal.

## 6.3 Business rules

- **Pipeline order:** each column is ordered by `position`. A move takes a stage and an index, places the card there and renumbers both columns with no gaps.

## 6.4 API

| Method and path             | Purpose                                                     |
| --------------------------- | ----------------------------------------------------------- |
| `POST /api/deals/{id}/move` | body `{stage, index}`; applies the stage rules and reorders |

## 6.6 Screens

**Pipeline**

- **Board figures:** value, expected revenue and count of open deals, in a panel above the board.
- **Columns:** six, from New to Lost, at least 170px wide so all fit at 1440px. The header has a color dot, the stage name, the count, a "+" button and the figures in FR19. An empty column says "Drop a deal here".
- **Cards:** panel color (white, or black in dark mode), rounded, with a soft shadow in light mode (S32). Each shows the deal name, organization, value, close date and the "Late" tag when late.
- **Dragging:** the board and its totals update when the card is dropped, and then the move is saved. If the save fails, only that card goes back and a message says so. dnd-kit's keyboard support is on as well as the mouse.
- **Scrolling:** a column that's taller than the screen scrolls on its own. A narrow window scrolls the board sideways.
- With no deals, a short message and an add button replace the board.
