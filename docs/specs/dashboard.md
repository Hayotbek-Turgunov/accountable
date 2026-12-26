# Spec: Dashboard

How sales are going at a glance. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.2 Raised as concerns during the MVP and dark mode

- **C1. Win rate dates a lost deal by its latest "Moved to Lost" entry.** Only Won sets the close date, so a lost deal still has its old expected one. A deal created as Lost has no entry, so its creation date is used.
- **C3. The pipeline visual shows the value now at each stage**, so it agrees with the board. It doesn't measure how deals flowed through the stages.
- **C12. The line chart and bar chart share one chart**, with dollars on the left axis and deal counts on the right.
- **C13. The chart has a "12 months / 6 months" switch** for the past period. The figures beside it don't change.

### 4.3 Made by Claude during the MVP and dark mode

- **S14.** The expected revenue line starts at this month, from the revenue won so far plus the expected revenue of open deals due to close from today to the end of the month. That way those deals are on the chart too.

## 5.1 Functional

**Dashboard**

- **FR27.** It shows revenue won in the last 12 months with the number of deals, and four figures: open pipeline (value and count), expected revenue, won this month (revenue and count), and win rate over the last 12 months (C1).
- **FR28.** A line shows revenue won per month for the last 12 months, with a dashed line for expected revenue over the next 6 months (S14).
- **FR29.** Bars show deals won per month for the last 12 months.
- **FR30.** A visual of the pipeline shows the value now at each open stage, plus revenue won in the last 12 months (C3).
- **FR31.** It lists follow-ups (overdue first, then upcoming) and the 10 latest activities, including stage changes.
- **FR32.** All figures match the data and reflect changes as soon as the dashboard is shown again.

"The last 12 months" means this month so far and the 11 calendar months before it. "This month", "today" and the follow-up labels all use the date in the team time zone, so they change over at the team's midnight, not the server's (`platform.md`, 6.3). Recent activity entries show who they're by, as timelines do.

## 6.3 Business rules

- **Win rate:** won / (won + lost) over the last 12 months, as a whole percentage. Won deals count by `close_date` and lost deals by C1. With none of either, it shows "No data".

## 6.4 API

| Method and path      | Purpose                                |
| -------------------- | -------------------------------------- |
| `GET /api/dashboard` | every dashboard figure in one response |

## 6.6 Screens

**Dashboard**

The header has "Log activity" (hidden when the CRM is empty) and "New deal". From top to bottom:

1. **Revenue panel**, full width, in two parts.
   - **Left, 300px:** revenue won in the last 12 months as a large figure, with the number of deals under it, then the four figures from FR27 in a two-by-two grid, each with a short line under it.
   - **Right, the combined chart (C12):** its colors are the same in both modes, and its axes, grid and tooltip follow the mode.
     - Marigold bars for deals won, a solid Sea Green line with dots for revenue won, and a dashed Cerulean line for expected revenue. The months ahead have a light Cerulean tint labelled "Next 6 months".
     - A legend and the "12 months / 6 months" switch above it (C13).
     - Hovering a past month shows its revenue and deals won. This month adds "Still expected" when open deals are due to close in it. A month ahead shows expected revenue.
   - With no deals, "No deals yet" and a "New deal" button replace the chart.
2. **Pipeline panel**, full width.
   - A split bar with one part per open stage that has value, in stage colors, sized by value and labelled with its percentage of the open pipeline. Parts under 5% have no label.
   - A card for each open stage: color dot, name, value, deal count and expected revenue. A last, Midnight card shows revenue won over the last 12 months.
   - The cards and "Open the board" link to the pipeline.
3. **Bottom row:**
   - **Follow-ups**, about a third of the row. The header shows "2 overdue · 3 upcoming". Each item has a checkbox that marks it done, the description, the linked record and when it's due ("4 days late", "Today", "Tomorrow" or the date). Overdue items have a light Raspberry tint.
   - **Recent activity**, the rest of the row: the 10 latest entries in two columns of five. Each has a dot in the activity's color, the description, the linked record and a relative time.

The dashboard refetches every time it's shown. With an empty CRM, a panel at the top links to Organizations to add the first one, and each panel below shows a short line and a button.
