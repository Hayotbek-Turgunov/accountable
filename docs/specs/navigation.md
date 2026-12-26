# Spec: Navigation and layout

The rail, the page header, routes, forms and messages, and what the three tables and the record pages share. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.1 Made by the product owner

- **D45.** A search box in the top bar finds any organization, contact or deal, and shows its results in a dropdown under it, grouped as Organizations, Contacts and Deals. Clicking a result opens that record.

### 4.3 Made by Claude during the MVP, dark mode and multi-user

- **S20.** Default sort: organizations and contacts by name, deals by close date, earliest first.
- **S29.** Search in a table runs on the server and sorting in the browser.
- **S37. The top bar search shows up to 5 results in each group**, starting from the first character typed, and matches the same fields as the table search (`platform.md`, 6.4). A group with no matches is left out. 5 keeps the dropdown short enough to see without scrolling. A person who wants more uses the table's own search box.

## 5.1 Functional

**Navigation and search**

- **FR1.** The app opens on the dashboard. A navigation rail on the left links to Dashboard, Organizations, Contacts, Deals and Pipeline, and a top bar above every page holds the search box and the user menu (FR41). An unknown address, or a record that doesn't exist, shows a short message and a way back.
- **FR42.** Typing in the top bar's search box shows matching organizations, contacts and deals in a dropdown under it, grouped under those three headings (D45, S37). Picking one opens that record. The search ignores case, matches any part of a name, and works the same on SQLite and Postgres.

## 6.4 API

| Method and path       | Purpose                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/search?q=`  | up to 5 organizations, 5 contacts and 5 deals matching `q`, as three lists; each item has what the dropdown shows and the record's `id`     |

Organizations and deals are ordered by lowercase name, then `id`. Contacts are ordered by lowercase first name, then lowercase last name, then `id`. A contact or deal with no organization still shows, with `organization_name` null. An empty or blank `q` gives three empty lists.

## 6.5 Layout and navigation

- **Rail:** a fixed left rail, 96px wide, in Midnight `#073B4C`.
  - The Accountable mark sits at the top in a Sea Green square.
  - Each link has a Lucide icon above a small Sea Mist label. Organizations is shortened to "Orgs".
  - The current page's link has a light Sea Mist tint behind it, white text and a Sea Green icon.
  - Nothing sits at the bottom. The theme choice that used to be there is in the user menu (FR36).
  - The rail looks the same in both modes (S30).
- **Top bar:** across the main area, 64px tall, on the page color, with no line under it. The search box is on the left and the user menu button (`accounts.md`) is at the right end. It scrolls away with the page.
- **Main area:** on the page color (6.7), with 32px by 40px padding. The top bar uses the same side padding, and the page header sits under it.
- **Page header:** a small context line above the title on the left, and buttons on the right.
  - The context line is the date on the dashboard, a count or short description on the tables and the pipeline, and a link back to the table on record pages.
  - The main button is Midnight with white text, and any others beside it are white. In dark mode the main button is Sea Green with Midnight text (D37) and the others are black.
  - The dashboard's title has an Instrument Serif italic accent: "Sales at a _glance_".
- **Routes:** `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a "Page not found" page for anything else. Signed out, every address shows the sign-in screen instead, and signing in shows the address that was asked for (FR38).
- **Forms:** open in a dialog. Saving closes it, updates the screen and shows a short message ("Deal saved"). Escape, Cancel or the close button closes it without saving. A click outside doesn't, so a stray click can't lose what was typed.
- **Messages:** appear briefly at the bottom right. A failed action shows its error there, or in the form if one is open.

## 6.6 Screens

**Top bar search**

- **The box:** 420px wide at most, panel color (white, or black in dark mode) with an 8px radius and no outline, a Search icon at its left and the placeholder "Search organizations, contacts and deals".
- **The dropdown:** opens under the box once something is typed, 200ms after typing stops, as wide as the box. It's a panel with a 16px radius and a soft shadow in both modes (S32). Each group has a small muted heading, "Organizations", "Contacts" or "Deals", and up to 5 rows (S37).
- **Rows:** 48px tall with the usual hover tint. The name is on the left, and a muted line under it says more: the industry for an organization, "Organization · Job title" for a contact, and "Organization · Stage" for a deal. A part the record doesn't have is left out, with its separator.
- **No matches:** the dropdown says `No results for "xyz"`.
- **Picking:** clicking a row, or Enter on the highlighted one, opens the record, closes the dropdown and clears the box. Up and Down move the highlight through all three groups in order and wrap around, so Down on the last row goes to the first and Up on the first goes to the last, and Escape closes the dropdown. A click outside closes it and keeps what was typed.
- It's a combobox for screen readers, with the groups announced.
- **A failed search** shows "Search isn't working. Try again." in the dropdown.

**Tables (Organizations, Contacts, Deals)**

- **Table search:** a box above the table that filters that table 200ms after typing stops. The top bar's search finds records anywhere. This one narrows the table that's on screen.
- **Sorting:** click a heading to sort, and again to reverse. An arrow shows the direction. Empty values go last, and stage and status sort in their natural order, not by letter. The defaults are in S20.
- **Rows:** 48px tall, with a soft hover tint and no zebra striping. Edit and delete icons are at the right end. Clicking a link in the row follows it, and clicking anywhere else opens the record.
- **Columns:** as in FR2, FR6 and FR11. The contacts status filter is a segmented control above the table.

**Record pages**

Details take the left third and the timeline the right two thirds. The header has Edit and Delete, plus "Log activity" on contacts and deals. After a delete, the app goes back to the table. Empty details show "Not set". Under the details, a muted line says who added the record and who last changed it (FR40, `accounts.md`).
