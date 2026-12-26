# Spec: Navigation and layout

The rail, the page header, routes, forms and messages, and what the three tables and the record pages share. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.3 Made by Claude during the MVP and dark mode

- **S20.** Default sort: organizations and contacts by name, deals by close date, earliest first.
- **S29.** Search runs on the server and sorting in the browser.

## 5.1 Functional

**Navigation**

- **FR1.** The app opens on the dashboard. A navigation rail on the left links to Dashboard, Organizations, Contacts, Deals and Pipeline. An unknown address, or a record that doesn't exist, shows a short message and a way back.

## 6.5 Layout and navigation

- **Rail:** a fixed left rail, 96px wide, in Midnight `#073B4C`.
  - The Accountable mark sits at the top in a Sea Green square.
  - Each link has a Lucide icon above a small Sea Mist label. Organizations is shortened to "Orgs".
  - The current page's link has a light Sea Mist tint behind it, white text and a Sea Green icon.
  - The theme toggle (FR36) sits at the bottom, built like a link: a Moon icon above "Dark" in light mode, and a Sun icon above "Light" in dark mode (S31). It's a button that tells screen readers which mode is on, and it never shows the current-page tint.
  - The rail looks the same in both modes (S30).
- **Main area:** on the page color (6.7), with 32px by 40px padding.
- **Page header:** a small context line above the title on the left, and buttons on the right.
  - The context line is the date on the dashboard, a count or short description on the tables and the pipeline, and a link back to the table on record pages.
  - The main button is Midnight with white text, and any others beside it are white. In dark mode the main button is Sea Green with Midnight text (D37) and the others are black.
  - The dashboard's title has an Instrument Serif italic accent: "Sales at a _glance_".
- **Routes:** `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a "Page not found" page for anything else.
- **Forms:** open in a dialog. Saving closes it, updates the screen and shows a short message ("Deal saved"). Escape, Cancel or the close button closes it without saving. A click outside doesn't, so a stray click can't lose what was typed.
- **Messages:** appear briefly at the bottom right. A failed action shows its error there, or in the form if one is open.

## 6.6 Screens

**Tables (Organizations, Contacts, Deals)**

- **Search:** a box above the table that filters 200ms after typing stops.
- **Sorting:** click a heading to sort, and again to reverse. An arrow shows the direction. Empty values go last, and stage and status sort in their natural order, not by letter. The defaults are in S20.
- **Rows:** 48px tall, with a soft hover tint and no zebra striping. Edit and delete icons are at the right end. Clicking a link in the row follows it, and clicking anywhere else opens the record.
- **Columns:** as in FR2, FR6 and FR11. The contacts status filter is a segmented control above the table.

**Record pages**

Details take the left third and the timeline the right two thirds. The header has Edit and Delete, plus "Log activity" on contacts and deals. After a delete, the app goes back to the table. Empty details show "Not set".
