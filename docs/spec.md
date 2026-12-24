# Spec: Accountable

This describes the whole product as it stands today: what problem it solves, what it does and how it's built. It's the authority on what Accountable does. The stack is in `docs/TECH_STACK.md` and the brand is in `.claude/skills/brand/SKILL.md`.

1. **Problem**
2. **Product**: what Accountable is, who it's for and what's left out
3. **Worth knowing**: limits and trade-offs
4. **Decisions**: choices that explain why it works this way
5. **Requirements**
6. **Design**

IDs such as FR13, C6 and S3, and the section numbers in 5 and 6, are cited in code comments and other docs. Keep them the same when editing this file, and give new items new numbers.

---

## 1. Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable solves this if one person can see all of that at a glance, without spreadsheets, inboxes or memory.

---

## 2. Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one salesperson, running on their own computer. It should feel sharp, modern and professional, and be a pleasure to use.

**Five sections**

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies the business deals with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales, with their stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

**Four kinds of record**

- **Organization**: has many contacts and many deals.
- **Contact**: a person at an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale to an organization, with an optional main contact.
- **Activity**: a note, call or email on one contact or one deal, with an optional follow-up date. Stage changes are logged as activities too.

**Not in the product**

- Sign-in, several users, or a record of who did what
- A phone layout
- Following the device's own dark mode setting (the mode is the user's choice, D36)
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields or editable pipeline stages
- Import or export
- Undo

---

## 3. Worth knowing

- **Works offline after the first run.** The first `npm run dev` downloads the npm and Python packages. After that nothing needs the internet, and the fonts are served with the app.
- **One user, no locking.** If the same record is edited in two tabs, the last save wins.
- **Deletes are permanent.** There's no undo or trash. To keep a copy of the data, stop the app and copy `data/accountable.db`.
- **Built for hundreds of records.** Lists aren't paginated, and the board shows every won and lost deal (C2). Many thousands of records would need changes.
- **"Today" is the computer's local date.** Late deals, overdue follow-ups and "this month" all use it.
- **Sample data ages.** Its dates are relative to the day it was loaded, so upcoming follow-ups become overdue over time. `npm run seed` refreshes it.
- **Fixed ports.** The backend uses 8000 and the frontend 5173. If either is taken, `npm run dev` stops with a clear message.
- **Money.** Values are whole US dollars. A deal's expected revenue is rounded to the nearest dollar, and totals add up the rounded figures.
- **Chrome only.** Google Chrome is the only browser supported and tested.
- **Light or dark is per browser.** The choice is saved in the browser, not the database. A different browser, or cleared site data, starts in light mode, and the device's own dark mode setting is ignored (D36).

---

## 4. Decisions

These explain choices that aren't obvious from the requirements. The IDs come from the MVP and the dark mode change, and the gaps are choices that sections 5 and 6 now describe in full.

### 4.1 Made by the product owner

- **D21, D32.** Passing tests isn't enough to call the app done. Claude uses it end to end in a real browser, and then the product owner does the same and confirms.
- **D27.** Pipeline stages use the brand palette, with no new colors.
- **D28.** Chip sizes stay as they are.
- **D29.** No undo. A delete is final once confirmed.
- **D30.** No data export.
- **D31.** Google Chrome is the only supported browser.
- **D34.** The database schema is managed by migrations, so schema changes keep existing data.
- **D35.** The look follows mockup B, Midnight rail (6.13).
- **D36.** Dark mode is a toggle at the bottom of the rail. The choice is saved in the browser, so the backend and database don't change. Light mode is the default, and the device's own dark mode setting isn't followed.
- **D37.** In dark mode the main buttons and the Won chip are Sea Green with Midnight text. In light mode they stay Midnight.
- **D38.** In dark mode the page is `#04232E` with black panels and cards, as in the brand. Light mode looks as it did before dark mode.

### 4.2 Raised as concerns during the MVP and dark mode

The app was built on the recommendation for each of these. No separate answer from the product owner is recorded.

- **C1. Win rate dates a lost deal by its latest "Moved to Lost" entry.** Only Won sets the close date, so a lost deal still has its old expected one. A deal created as Lost has no entry, so its creation date is used.
- **C2. The Won and Lost columns show every deal.** They keep growing. Showing only recent ones could come later.
- **C3. The pipeline visual shows the value now at each stage**, so it agrees with the board. It doesn't measure how deals flowed through the stages.
- **C4. Stage change entries are locked.** They record what happened, and editing them would make the timeline wrong.
- **C5. Deleting a contact or deal deletes its activities.** The dialog says how many.
- **C6. A contact or deal left without an organization can be saved without one**, so a quick edit isn't blocked. One that has an organization can't have it removed, only changed.
- **C7. Small text uses darker shades of the brand colors.** White on Cerulean `#118AB2` is 3.96:1 and on Raspberry `#EF476F` is 3.62:1, below the 4.5:1 that small text needs.
- **C8. The first run needs the internet.** `predev` installs what's missing, so `npm run dev` is still the only command.
- **C9. Chips** are 22px high, with 12px text and 8px side padding.
- **C10. A deal's history follows its current main contact.** If the main contact changes, the deal's activities show on the new contact's timeline. The full history is always on the deal.
- **C11. Reopening a won deal** keeps its close date and its contact's customer status. The new stage's probability applies and the move is logged.
- **C12. The line chart and bar chart share one chart**, with dollars on the left axis and deal counts on the right.
- **C13. The chart has a "12 months / 6 months" switch** for the past period. The figures beside it don't change.
- **C14. Dark panels sit close to the page color.** Black panels on `#04232E` are only 1.29:1 apart, and the rail's Midnight on that page is 1.35:1. Panels have no outline, so the layers read by a small difference in darkness. It follows the brand, and the product owner checks it by eye (NFR10).
- **C15. Won and New share a color in dark mode.** Midnight, the Won color, can't be seen on black, so Won follows D37 and uses Sea Green on its chip, which is also New's color. The chips still differ (Won is solid, New is a tint), and the Won stage dot uses Sea Mist instead (6.7).
- **C16. Small text in dark mode uses lighter shades of the brand colors**, as C7 does the other way round. Cerulean `#118AB2` is 4.13:1 on the dark page and Raspberry `#EF476F` is 4.51:1, so links and error text use lighter ones. Fills behind white text keep the light-mode shades (6.7).
- **C17. Light mode has small text under 4.5:1.** Secondary text (ink at 65%) is 4.25:1 on a white panel, and the Sea Green and Marigold chips are 4.36:1 and 4.24:1. This dates from the MVP, and the dark mode change left light mode as it was. Dark mode meets the rule everywhere.

### 4.3 Made by Claude during the MVP and dark mode

- **S3.** If one edit changes both the stage and the probability, the typed probability is kept.
- **S11.** A new deal goes to the top of its column.
- **S12.** "Upcoming" follow-ups are due today or in the next 14 days.
- **S14.** The expected revenue line starts at this month, from the revenue won so far plus the expected revenue of open deals due to close from today to the end of the month. That way those deals are on the chart too.
- **S18.** Stage colors follow the brand's order: Sea Green, Marigold, Coral, then Cerulean. Raspberry is kept for late, overdue and delete.
- **S20.** Default sort: organizations and contacts by name, deals by close date, earliest first.
- **S29.** Search runs on the server and sorting in the browser.
- **S30.** The rail stays Midnight in both modes. Its Sea Mist text and Sea Green icon already suit a dark page.
- **S31.** The toggle is labelled with the mode it switches to: "Dark" in light mode and "Light" in dark mode.
- **S32.** Dark mode has no shadows on panels and cards, since they can't be seen on black. Dialogs and a card being dragged keep theirs.
- **S33.** The theme is saved under the key `accountable-theme` and a script in `index.html` applies it before the app loads. `index.html` also links the stylesheets itself, so the first paint already has the right page color and a reload doesn't flash white.
- **S34.** Messages and the chart's tooltip stay Midnight with white text in both modes, like the rail. A message about an error stays Raspberry.
- **S35.** In dark mode the page behind a dialog fades almost to the page color, so a black dialog stands out from the black panels under it.

---

## 5. Requirements

### 5.1 Functional

**Navigation**

- **FR1.** The app opens on the dashboard. A navigation rail on the left links to Dashboard, Organizations, Contacts, Deals and Pipeline. An unknown address, or a record that doesn't exist, shows a short message and a way back.

**Organizations**

- **FR2.** A table of organizations shows name, industry, website, number of contacts, number of open deals and open pipeline value. It has search, sorting by any column, a "New organization" button, and edit and delete on each row.
- **FR3.** An organization has a name (required), website, industry (free text) and notes.
- **FR4.** An organization's page shows its details, open pipeline, contacts, deals and a combined timeline of the activities on its contacts and deals, newest first. Each entry says which contact or deal it belongs to. Contacts and deals can be added from the page, with the organization filled in.
- **FR5.** Deleting an organization asks first and says how many contacts and deals will be kept, unlinked. After the delete, they show "No organization".

**Contacts**

- **FR6.** A table of contacts shows name, organization, job title, email, phone and status. It has search, sorting, "New contact", and edit and delete on each row.
- **FR7.** A filter above the table shows All, Leads, Qualified or Customers, each with a count. The counts follow the search.
- **FR8.** A contact has a first name (required), last name, email (checked for a valid format), phone, job title, organization (required when created) and status (lead by default).
- **FR9.** A contact's page shows their details, their organization (linked), the deals where they are the main contact, and a timeline of their own activities plus the activities on those deals, newest first. A deal can be added from the page if the contact has an organization, with the organization and main contact filled in.
- **FR10.** Deleting a contact asks first and says how many activities will be deleted and how many deals will lose their main contact.

**Deals**

- **FR11.** A table of deals shows name, organization, main contact, stage, value, probability, expected revenue and close date. It has search, sorting, "New deal", and edit and delete on each row.
- **FR12.** A deal has a name (required), organization (required when created), main contact (optional, from the organization's contacts), stage (New by default), value in whole US dollars (0 to $1,000,000,000,000), probability of close, and close date (optional; expected while open, actual once won).
- **FR13.** A new deal takes its stage's usual probability unless another is typed. On a stage change, the probability resets to the new stage's usual value, except as in S3. A probability edited by hand is kept until the next stage change.
- **FR14.** When a deal becomes Won, its close date is set to today and its main contact becomes a customer. This also applies to a deal created as Won.
- **FR15.** Every stage change adds a "Moved from X to Y" entry to the deal's timeline. Creating a deal doesn't add one.
- **FR16.** An open deal whose close date has passed shows a "Late" tag in the tables and lists, on its page and on its pipeline card.
- **FR17.** A deal's page shows its details, its organization and main contact (linked), a way to change its stage, and its timeline.
- **FR18.** Deleting a deal asks first and says how many activities will be deleted.

**Pipeline**

- **FR19.** The board has one column per stage, New to Lost. Each column shows its deal count and total value, and the open columns also show their expected revenue. Won and Lost show "won" or "lost" in its place, since it would only repeat the value (Won) or be $0 (Lost). The board shows the value, expected revenue and count of all open deals.
- **FR20.** Dragging a card to another column changes the deal's stage (with FR13 to FR15). Dragging within a column changes its place. A card can be dropped at any position, and the order survives a refresh.
- **FR21.** The totals update as soon as a card is dropped.
- **FR22.** Each column has an add button that creates a deal at that stage.
- **FR23.** Clicking a card opens the deal.

**Activities and follow-ups**

- **FR24.** A note, call or email can be logged from any contact or deal page, or from the dashboard, where the form also asks which contact or deal it's for. It has a description (required), when it happened (default now) and an optional follow-up date.
- **FR25.** Notes, calls and emails can be edited and deleted. Stage change entries can't (C4).
- **FR26.** A follow-up that isn't done shows on the dashboard as overdue (date passed) or upcoming (today to 14 days ahead), until it's marked done. It can be marked done from the dashboard, from any timeline it's on, or by editing the activity.

**Dashboard**

- **FR27.** It shows revenue won in the last 12 months with the number of deals, and four figures: open pipeline (value and count), expected revenue, won this month (revenue and count), and win rate over the last 12 months (C1).
- **FR28.** A line shows revenue won per month for the last 12 months, with a dashed line for expected revenue over the next 6 months (S14).
- **FR29.** Bars show deals won per month for the last 12 months.
- **FR30.** A visual of the pipeline shows the value now at each open stage, plus revenue won in the last 12 months (C3).
- **FR31.** It lists follow-ups (overdue first, then upcoming) and the 10 latest activities, including stage changes.
- **FR32.** All figures match the data and reflect changes as soon as the dashboard is shown again.

"The last 12 months" means this month so far and the 11 calendar months before it.

**Data and commands**

- **FR33.** On first start, the app fills itself with realistic sample data (6.10).
- **FR34.** `npm run seed` resets to fresh sample data. `npm run empty` leaves an empty CRM.
- **FR35.** With an empty CRM, every section shows a short empty message and a way to add the first record.

**Appearance**

- **FR36.** A toggle at the bottom of the navigation rail, on every page, switches between light and dark mode. The change applies at once to everything on screen: pages, tables, charts, the board, dialogs, forms and messages.
- **FR37.** The app opens in light mode. The choice is saved in the browser and applied before the first paint, so a reload shows no flash of the other mode (D36, S33).

### 5.2 Non-functional

- **NFR1. Startup:** `npm run dev` starts everything on Mac, Linux and Windows, given Node.js and uv. Once the first run has finished, no internet is needed (C8).
- **NFR2. Persistence:** every change is saved straight away and survives a browser refresh and an app restart.
- **NFR3. Schema changes:** every schema change is an Alembic migration that runs on startup and keeps existing data (D34).
- **NFR4. Scale:** stays responsive with hundreds of records of each kind. Every screen should load in under a second on a normal laptop.
- **NFR5. Browser and screen:** Google Chrome, in light and dark mode, designed for laptop and desktop screens from 1280px wide and still usable at 1024px.
- **NFR6. Brand:** follows the brand skill: fonts, colors, light and dark surfaces, no single-edge borders, gradients used sparingly, plain wording, and money always shown with its currency. The brand comes before general design guidance.
- **NFR7. Readability:** small text meets a 4.5:1 contrast ratio in both modes (C7, C16), apart from the light mode cases in C17.
- **NFR8. Quality:** no errors in the browser console on any screen. `npm test` passes.
- **NFR9. Test isolation:** tests use their own databases and never change the user's data.
- **NFR10. Acceptance:** Claude checks the app end to end in Chrome, screen by screen and in both modes, and the product owner then confirms (D21, D32).

---

## 6. Design

### 6.1 Architecture

```
Chrome  ->  Vite dev server :5173 (React app)  --/api proxy-->  FastAPI :8000  ->  SQLAlchemy Core  ->  data/accountable.db (SQLite)
```

- **Frontend** (`frontend/`): React and TypeScript, with React Router for pages, TanStack Query for fetching, TanStack Table for tables, Recharts for charts, dnd-kit for the board, Lucide for icons and Fontsource for fonts.
- **Backend** (`backend/`): FastAPI with Pydantic models for request bodies, SQLAlchemy Core tables and Alembic migrations. The business rules (6.3) live here. The frontend repeats only the stage probabilities, expected revenue and late rule, so that forms and the board can update before the server answers.
- **Database:** `data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable points elsewhere.
- **Startup:**
  1. `predev` runs `npm install` if `node_modules` is missing, runs `uv sync`, and checks that both ports are free.
  2. `npm run dev` starts both servers with concurrently.
  3. The backend applies any missing migrations, and fills the database with sample data if the file didn't exist.
- **After a change**, the frontend refetches everything it's showing, so counts, timelines and totals agree. It cancels fetches already in flight first, so an old response can't bring back old data.

### 6.2 Data model

Every table has `id` (integer primary key), `created_at` and `updated_at`. Dates are `YYYY-MM-DD` and timestamps are ISO date-times in local time.

**organizations**

| Field    | Type | Rules               |
| -------- | ---- | ------------------- |
| name     | text | required            |
| website  | text | optional            |
| industry | text | optional, free text |
| notes    | text | optional            |

**contacts**

| Field           | Type             | Rules                                                          |
| --------------- | ---------------- | -------------------------------------------------------------- |
| first_name      | text             | required                                                       |
| last_name       | text             | optional                                                       |
| email           | text             | optional, valid format if given                                |
| phone           | text             | optional                                                       |
| job_title       | text             | optional                                                       |
| organization_id | FK organizations | required on create; set to null if the organization is deleted |
| status          | enum             | `lead`, `qualified`, `customer`; default `lead`                |

**deals**

| Field           | Type             | Rules                                                                       |
| --------------- | ---------------- | --------------------------------------------------------------------------- |
| name            | text             | required                                                                    |
| organization_id | FK organizations | required on create; set to null if the organization is deleted              |
| contact_id      | FK contacts      | main contact, optional; set to null if the contact is deleted               |
| stage           | enum             | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`; default `new` |
| value           | integer          | whole US dollars, 0 to 1,000,000,000,000; default 0                         |
| probability     | integer          | 0 to 100                                                                    |
| close_date      | date             | optional; expected while open, actual once won                              |
| position        | integer          | order within its pipeline column, from 0                                    |

**activities**

| Field          | Type        | Rules                                                                      |
| -------------- | ----------- | -------------------------------------------------------------------------- |
| type           | enum        | `note`, `call`, `email`, or `stage_change` (system only)                   |
| contact_id     | FK contacts | exactly one of `contact_id` and `deal_id` is set; deleted with its contact |
| deal_id        | FK deals    | deleted with its deal                                                      |
| description    | text        | required                                                                   |
| occurred_at    | date-time   | default now                                                                |
| follow_up_date | date        | optional                                                                   |
| done           | boolean     | default false                                                              |

There are indexes on every foreign key, on `deals.stage` and on `activities.follow_up_date`. The enums and ranges are checked by the backend, not by the database.

**Migrations**

- The schema only changes through Alembic migrations in `backend/migrations/`, each with `upgrade` and `downgrade`. It's never changed by hand or with `metadata.create_all()`.
- Migrations change the schema only. Sample data comes from the seed code.
- Batch mode (`render_as_batch=True`) is on, since SQLite can't change most columns in place. Migrations avoid anything SQLite-only, ready for Postgres later.
- There's no raw SQL, with one exception: the two `PRAGMA` statements in `db.py` that turn on foreign keys and WAL for each SQLite connection. SQLAlchemy Core has no construct for them, and they're connection settings, not schema.

### 6.3 Business rules

- **Probabilities:** New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. FR13 says when they apply.
- **Stage changes** follow the same rules from the board, the deal page and the edit form. From the deal page or the form, the deal goes to the top of its new column.
- **Won:** FR14. Reopening a won deal changes nothing else (C11).
- **Late:** the deal is open and `close_date` is before today.
- **Open:** any stage other than Won or Lost.
- **Expected revenue:** `value x probability / 100`, rounded to the nearest dollar with halves rounded up.
- **Main contact:**
  - A new or changed main contact must belong to the deal's organization.
  - Changing a deal's organization clears a main contact who doesn't belong to the new one.
  - A main contact who hasn't changed is kept, even if the deal's organization was deleted or the contact has moved to another. The form lists them so they can be seen and cleared.
- **Pipeline order:** each column is ordered by `position`. A move takes a stage and an index, places the card there and renumbers both columns with no gaps.
- **Deleting:** every delete asks first, names the record, says what happens to linked records and adds "This can't be undone."

  | Record deleted | Dialog text                                                                           | What happens                                                          |
  | -------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
  | Organization   | "Its 4 contacts and 3 deals will be kept, no longer linked to an organization."       | Their `organization_id` becomes null.                                 |
  | Contact        | "Their 6 activities will be deleted. 2 deals will keep going without a main contact." | The activities are deleted, and the deals' `contact_id` becomes null. |
  | Deal           | "Its 5 activities will be deleted."                                                   | The activities are deleted, and its column closes the gap.            |
  | Activity       | "This activity will be deleted."                                                      |                                                                       |

  With nothing linked, the text says so, such as "It has no contacts or deals."

- **Timelines:** all newest first, by `occurred_at`, and built when asked for.
  - Deal: its own activities.
  - Contact: their own activities, plus those on deals where they're the main contact (C10).
  - Organization: the activities on its current contacts and deals.
  - Entries that belong to another record are labelled with it.
- **Follow-up states:** overdue (before today), upcoming (today to 14 days ahead), later (further ahead, not on the dashboard) and done.
- **Win rate:** won / (won + lost) over the last 12 months, as a whole percentage. Won deals count by `close_date` and lost deals by C1. With none of either, it shows "No data".

### 6.4 API

FastAPI under `/api`, JSON in and out.

| Method and path                                                          | Purpose                                                                       |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `GET /api/health`                                                        | says the backend is up                                                        |
| `GET /api/organizations?q=`                                              | list, with contact count, open deal count and open pipeline value             |
| `POST /api/organizations` and `GET/PATCH/DELETE /api/organizations/{id}` | CRUD; GET includes contacts, deals and the combined timeline                  |
| `GET /api/{organizations,contacts,deals}/{id}/delete-impact`             | counts for the delete dialog                                                  |
| `GET /api/contacts?q=&status=`                                           | list, with organization name                                                  |
| `POST /api/contacts` and `GET/PATCH/DELETE /api/contacts/{id}`           | CRUD; GET includes organization name, deals and timeline                      |
| `GET /api/deals?q=&stage=`                                               | list, with organization and contact names, expected revenue and a `late` flag |
| `POST /api/deals` and `GET/PATCH/DELETE /api/deals/{id}`                 | CRUD; GET includes the timeline                                               |
| `POST /api/deals/{id}/move`                                              | body `{stage, index}`; applies the stage rules and reorders                   |
| `POST /api/activities` and `PATCH/DELETE /api/activities/{id}`           | log, edit, mark done and delete                                               |
| `GET /api/dashboard`                                                     | every dashboard figure in one response                                        |

- **Search** (`q`) is case-insensitive and matches any part of:
  - organizations: name, website and industry
  - contacts: first name, last name, full name ("Ada Lovelace"), email and job title
  - deals: name
- **PATCH** changes only the fields it's sent.
- **Errors:**
  - 422 for invalid input, with a message for each field, shown under that field in the form.
  - 404 for a missing record, including an ID too big for the database. A bad ID in a body is a 422.
  - 409 for changing or deleting a stage change entry.
- The app filters contacts by status in the browser, so it can show the counts. It doesn't use the `status` and `stage` parameters.

### 6.5 Layout and navigation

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

### 6.6 Screens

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

**Tables (Organizations, Contacts, Deals)**

- **Search:** a box above the table that filters 200ms after typing stops.
- **Sorting:** click a heading to sort, and again to reverse. An arrow shows the direction. Empty values go last, and stage and status sort in their natural order, not by letter. The defaults are in S20.
- **Rows:** 48px tall, with a soft hover tint and no zebra striping. Edit and delete icons are at the right end. Clicking a link in the row follows it, and clicking anywhere else opens the record.
- **Columns:** as in FR2, FR6 and FR11. The contacts status filter is a segmented control above the table.

**Record pages**

Details take the left third and the timeline the right two thirds. The header has Edit and Delete, plus "Log activity" on contacts and deals. After a delete, the app goes back to the table. Empty details show "Not set".

- **Organization:** industry, website (opens in a new tab), open pipeline and notes, then its contacts and deals as short lists with "Add contact" and "Add deal", and the combined timeline.
- **Contact:** status, organization, job title, email (a `mailto:` link) and phone, then their deals with "Add deal", and the timeline.
- **Deal:** a stage selector across the top. Below it, stage, value, probability, expected revenue, close date (labelled "Closed" once won, otherwise "Expected close"), organization and main contact, and the timeline.
- **Activity form:** type as three toggle buttons, description, when, and an optional follow-up date. When editing one with a follow-up, there's also a "Done" checkbox.
- **Timeline entries:** a round icon in the type's color (stage changes are an outline in the ink color), the description, the date and time, the linked record where needed, and a chip with the follow-up's state and date. Hovering a note, call or email shows edit and delete, and "Mark done" when there's an open follow-up.

**Pipeline**

- **Board figures:** value, expected revenue and count of open deals, in a panel above the board.
- **Columns:** six, from New to Lost, at least 170px wide so all fit at 1440px. The header has a color dot, the stage name, the count, a "+" button and the figures in FR19. An empty column says "Drop a deal here".
- **Cards:** panel color (white, or black in dark mode), rounded, with a soft shadow in light mode (S32). Each shows the deal name, organization, value, close date and the "Late" tag when late.
- **Dragging:** the board and its totals update when the card is dropped, and then the move is saved. If the save fails, only that card goes back and a message says so. dnd-kit's keyboard support is on as well as the mouse.
- **Scrolling:** a column that's taller than the screen scrolls on its own. A narrow window scrolls the board sideways.
- With no deals, a short message and an add button replace the board.

### 6.7 Visual design

- **Fonts:**
  - Instrument Sans for headings and body.
  - Instrument Serif italic for the occasional accent, such as empty-state lines.
  - JetBrains Mono for money, percentages, counts and dates in tables and figures.
- **Themes:** light is the default. The colors that differ in dark mode are set twice in `frontend/src/styles/tokens.css`: on `:root` for light and on `[data-theme="dark"]` for dark. Components, charts and dialogs take every color from these tokens, with none written in by hand. The dark set also turns on `color-scheme: dark`, so scrollbars and native pickers follow.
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
- **Spacing:** an 8px grid. Panels have 28px padding and 24px gaps between them.

### 6.8 Chips

Chips are pills with a light tint of their color, sized as in C9. The text is a darkened shade of the color in light mode and a lightened one in dark mode (the `-text` tokens). They're used for stage, status, Late and follow-up states. The Won chip is solid, in the action color: Midnight with Sea Mist text in light mode and Sea Green with Midnight text in dark mode (D37). The Lost chip is light grey with Midnight text in light mode and a tint of the dark grey with Sea Mist text in dark mode.

### 6.9 Wording

- Money always shows its currency: `$48,200` everywhere, and short forms such as `$1.2M` only on chart axes.
- Dates read "23 Dec 2026".
- Labels are short and plain: "New deal", "Log activity", "Mark done".
- No exclamation marks and no jargon.

### 6.10 Sample data and commands

**Sample data** is loaded into a new database, with dates relative to that day:

- 12 organizations, in software, manufacturing, healthcare, retail, logistics and finance.
- 40 contacts across all three statuses.
- 35 deals: 16 open, with 3 running late and the rest due over the next 6 months, and 13 won and 6 lost over the past 12 months.
- About 130 activities over the past year, including stage change entries, with follow-ups overdue, upcoming and done.

**Commands**

| Command         | What it does                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`   | installs what's missing (C8), then starts the backend on 8000 and the frontend on 5173         |
| `npm run seed`  | applies missing migrations, then replaces all data with fresh sample data                      |
| `npm run empty` | applies missing migrations, then deletes every record                                          |
| `npm test`      | runs the pytest, Vitest and Playwright suites in that order, and stops at the first that fails |

`npm run seed` and `npm run empty` don't ask before they delete.

### 6.11 Testing

- **Backend (pytest):** migrations, validation, the business rules in 6.3, move ordering, timelines, deletes, the dashboard figures and the sample data. Each test gets its own temporary database and a fixed date.
- **Frontend (Vitest):** formatting, stage rules and totals, and the shared components with logic, such as the table, the dialogs and the board's rollback. Also the theme setting (reading, saving and applying it) and the contrast of the small-text token pairs in both modes (NFR7, C17). It also checks that no color is written outside `tokens.css`, and that the table in 6.7 matches it.
- **End to end (Playwright with the installed Google Chrome):** what a user does in each section, including dragging, refreshing and starting from an empty CRM. One test switches to dark mode with the toggle, checks that the page changes, reloads, and checks that dark mode is still on. Another holds the app back during a reload, to check that the first paint is already dark. Every test fails if the browser console shows an error.
- **Isolation:** the end-to-end tests start their own servers, on ports 8100 and 5180, and 8101 and 5181 for the empty CRM. Their databases are set with `ACCOUNTABLE_DB`, so they never touch the user's data or a running `npm run dev`.

### 6.12 Done means

- The app does what sections 5 and 6 say.
- `npm test` passes.
- Claude has used the app in Chrome, in both modes, checking the screens by eye against this spec and the brand.
- The product owner has then done the same and confirmed.

### 6.13 Where the look comes from

The look follows mockup B, Midnight rail: `docs/mockups/mockup-b-midnight-rail.html`, with a screenshot beside it taken at 1440px wide. It only drew the dashboard, in light mode. The other screens follow its style, and dark mode follows the brand's dark surfaces (D38), since there's no mockup of it. Where the mockup and this spec differ, this spec is right. Mockups A and C weren't chosen and are kept for reference only.
