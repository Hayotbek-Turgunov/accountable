# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that `docs/plan.md` can be built from. The stack comes from `docs/TECH_STACK.md` and the look from the brand skill (`.claude/skills/brand/SKILL.md`). If this spec and the intent disagree, the intent wins, unless a decision below says otherwise.

The first four sections are for review before the build:

1. **Decided**: what the product owner has already settled, and where it was settled.
2. **Concerns**: problems and open points to answer before implementation, each with a recommendation.
3. **Worth knowing**: technical details, limits, dependencies and trade-offs that don't need a decision.
4. **Silent calls**: choices Claude made alone while writing this spec. Each one stands unless the product owner changes it.

Sections 5 and 6 hold the requirements and the design. Where the design depends on an open concern, it says so ("see C3"). The chosen mockup is B, Midnight rail (D35). Section 6.13 records it, and the layout and dashboard design follow it.

---

## 1. Decided

Only decisions with a written source are listed here.

### 1.1 Plan stage (recorded in `docs/intent.md`)

- **D1.** Five sections: Dashboard (the landing page), Organizations, Contacts, Deals and Pipeline.
- **D2.** Four kinds of record: Organization, Contact, Deal and Activity, with the fields listed in the intent.
- **D3.** A contact's status is lead, qualified or customer. Leads are contacts with the lead status, so there's no separate list of leads.
- **D4.** An organization is required when a contact or deal is created.
- **D5.** Deleting an organization keeps its contacts and deals, no longer linked to any organization. Every delete asks first and says what happens to linked records.
- **D6.** Deal stages are New, Qualified, Proposal, Negotiation, Won and Lost, with usual probabilities of 5%, 20%, 40%, 70%, 100% and 0%. A deal takes its new stage's probability when it moves. A probability set by hand is kept until the stage changes.
- **D7.** When a deal moves to Won, its actual close date is set to that day and its main contact becomes a customer, on their own.
- **D8.** Every stage change adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline and to the dashboard's recent activity.
- **D9.** An organization's page shows a combined timeline of its contacts' and deals' activities, newest first. A contact's timeline includes the activities on deals where they are the main contact.
- **D10.** On the pipeline, cards can be dragged to another column or within a column, can be dropped anywhere in a column, and stay where they were dropped. A deal can be added straight into a column. The board and each column show total value and expected revenue for open deals, and these update as soon as a card moves.
- **D11.** A deal still open after its expected close date stands out, in the table and on its card.
- **D12.** Every table has search, sortable columns, add, and edit and delete on each row. Contacts can be filtered by status.
- **D13.** Activities are notes, calls or emails, with an optional follow-up date. A follow-up shows on the dashboard until it's marked done. Activities can be edited and deleted.
- **D14.** The dashboard has at least a line chart, a bar chart and a visual of the pipeline. Which figures they show is the designer's call.
- **D15.** Realistic sample data ships with the app. The user can start with an empty CRM instead.
- **D16.** `npm run dev` is the one startup command. Node.js and uv are assumed installed, and it works on Mac, Linux and Windows with no internet needed to use it.
- **D17.** One command resets to the sample data and one empties the CRM.
- **D18.** Built for one person's data, meaning hundreds of records. No scalability work beyond that.
- **D19.** Light mode only, for laptop and desktop screens. The brand guidelines come before general design guidance.
- **D20.** Not in the MVP: sign-in or several users, dark mode, a phone layout, AI features, email, calendar or phone integrations, other currencies, reports beyond the dashboard, tags or custom fields, editable pipeline stages, and import or export.
- **D21.** Before it's called done, Claude uses the app end to end in a real browser, and then the product owner does the same and confirms. Passing tests isn't enough on its own.

### 1.2 Stack (recorded in `docs/TECH_STACK.md`)

- **D22.** React, Vite and TypeScript in `frontend/`. Python 3.12, FastAPI and uv in `backend/`. SQLite through SQLAlchemy Core, with no raw SQL.
- **D23.** Popular, well-supported libraries are preferred over custom code for tables, charts and drag and drop.
- **D24.** npm scripts at the repo root: `npm run dev`, `npm test`, `npm run seed` and `npm run empty`.
- **D25.** Vitest, pytest and Playwright Test, using the installed Google Chrome. The tests use their own database.
- **D26.** Supabase and Render come later. The MVP runs locally.

### 1.3 Review of the first spec draft (product owner, 2026-12-23)

- **D27.** Pipeline stages use the existing brand palette. No new colors are added to the brand.
- **D28.** Chip sizes stay as they are (see C9).
- **D29.** No undo in the MVP. A delete is final once confirmed.
- **D30.** The current MVP limits stay, including no data export.
- **D31.** Google Chrome is the only browser supported and tested.
- **D32.** The product owner's own check (D21) stays.
- **D33.** `npm run empty` is added to `docs/TECH_STACK.md`.
- **D34.** The database schema is managed by migrations, so later schema changes keep existing data. Alembic is Claude's choice of tool (S27).

### 1.4 Mockup choice (product owner, 2026-12-23)

- **D35.** Mockup B, Midnight rail (`docs/mockups/mockup-b-midnight-rail.html`), is the chosen look. The product owner's reason, in their words: "mockup B is excellent". They didn't comment on A or C. Section 6.13 lists what B changes in this spec.

---

## 2. Concerns

These need an answer from the product owner before the build. Each one comes with a recommendation. Until it's answered, the design in section 6 follows the recommendation.

1. **C1. Win rate needs a date for lost deals.**
   - **Problem:** a win rate over "the last 12 months" needs to know when each deal was lost. Only Won sets the close date (D7), so a lost deal still carries its old expected close date.
   - **Options:** (a) use the date of the deal's "Moved to Lost" stage change entry; (b) set the close date on Lost too, which would be a new rule; (c) drop the win rate tile.
   - **Recommendation:** (a). It adds no new rule, and the stage change entry already records the date.

2. **C2. The Won and Lost columns keep growing.**
   - **Problem:** D10 asks for one column per stage. Over a year or two, Won and Lost fill up with dozens of cards, which makes the board slow to scan and drag across.
   - **Options:** (a) show every deal, as the intent says; (b) show deals closed in the last 90 days, with a "See all in Deals" link and column totals labelled "last 90 days".
   - **Recommendation:** (a) for now. With the planned sample data (about 15 closed deals) it's fine, and (b) can be added later. Please confirm.

3. **C3. What the funnel shows.**
   - **Problem:** the intent says the funnel shows "how much value reaches each stage". That could mean (a) the value now at each stage, or (b) the value at that stage or any later one. There's no stage history to measure how deals really flowed.
   - **Recommendation:** (a), for New to Negotiation, plus Won for the last 12 months. It matches the pipeline's column totals, so the two screens agree, and it doesn't assume every deal went through every stage. The first draft used (b), and this spec now follows (a) until it's decided.

4. **C4. Stage change entries can't be edited or deleted.**
   - **Problem:** D13 says activities can be edited and deleted. Stage change entries are a record of what happened, and editing them would make the timeline wrong.
   - **Recommendation:** lock them. Notes, calls and emails stay editable and deletable.

5. **C5. Deleting a contact or deal deletes its activities, and there's no undo.**
   - **Problem:** with D29, a mistaken delete loses that history for good. The intent only says what happens when an organization is deleted.
   - **Recommendation:** delete the record's activities with it, and say so with counts in the confirm dialog. Deals whose main contact is deleted stay, with no main contact.

6. **C6. Records left without an organization.**
   - **Problem:** D4 requires an organization on create, and D5 can leave records with none. It isn't settled whether editing such a record later requires one.
   - **Recommendation:** allow saving it without one, showing "No organization", so a quick change like a new phone number isn't blocked.

7. **C7. Some brand colors are too light behind small text.**
   - **Problem:** white text on Cerulean `#118AB2` is 3.96:1 and on Raspberry `#EF476F` is 3.62:1. Midnight on the grey used for Lost (`#8A9EA5`) is 4.32:1. Small text needs at least 4.5:1 to be easy to read (WCAG AA).
   - **Recommendation:** keep the brand colors for large fills, chart series and dots. For small text and filled buttons, use darker shades of the same colors: Cerulean `#0B6E8F` (5.77:1) and Raspberry `#C9244D` (5.46:1). The brand already does this for Sea Green and Marigold, so it keeps the palette (D27). Lost chips use a light grey tint with Midnight text.

8. **C8. The first `npm run dev` needs the internet.**
   - **Problem:** D16 says no internet is needed to use the app. But the first run has to download the npm and Python packages, and `npm run dev` can't run tools that aren't installed yet.
   - **Recommendation:** a small `predev` script in plain Node runs `npm install` and `uv sync` when they're missing, so `npm run dev` still works on its own. `docs/STATUS.md` will say the first run needs a connection, and every run after it works offline.

9. **C9. Chip sizes aren't defined yet.**
   - **Problem:** D28 says to keep the current chip sizes, but no sizes have been set yet. The draft only said "small pills".
   - **Recommendation:** start with a 22px height, 12px text and 8px side padding. Take the final sizes from the chosen mockup and write them in section 6.8.

10. **C10. A deal's history follows its current main contact.**
    - **Problem:** D9 adds deal activities to the main contact's timeline. If the main contact changes, the earlier activities move to the new contact's timeline.
    - **Recommendation:** accept this. It's the simplest rule, and the full history always stays on the deal.

11. **C11. Reopening a won deal.**
    - **Problem:** the intent doesn't say what happens when a won deal moves back to an open stage.
    - **Recommendation:** the deal takes the new stage's probability (D6), the move is logged (D8), its close date stays until edited, and its contact stays a customer.

12. **C12. Mockup B combines the line chart and the bar chart.**
    - **Problem:** D14 asks for at least a line chart and a bar chart. In B, revenue won (line), deals won (bars) and expected revenue (dashed line) share one chart, with two different scales: dollars on the axis, and deal counts that have no axis of their own.
    - **Recommendation:** keep B's combined chart, since it was part of the chosen mockup and still contains a line chart and a bar chart. Add a deal-count axis on the right and show both figures when hovering a month. If two separate charts are wanted to meet D14 more literally, say so.

13. **C13. Mockup B has a "12 months / 6 months" switch.**
    - **Problem:** this period switch on the chart is in B but not in the requirements.
    - **Recommendation:** keep it, since it only changes which past months the chart shows (the last 12 or 6, followed by the 6 months ahead) and the four figures beside it don't change. Drop it if the MVP should stay smaller.

### Missing information

- **Mockups of the other screens.** Only the dashboard was mocked up. The tables, record pages and pipeline board will follow B's style (section 6.13), but none of them has been drawn. Chip sizes (C9) aren't settled by B either, since its dashboard shows almost no chips.
- **Default sort per table.** The intent doesn't say. S20 picks one.
- **Industries.** The intent doesn't say whether industry is free text or a fixed list. S9 picks free text.
- **Required contact fields beyond the organization.** The intent doesn't say. S8 requires a first name only.

---

## 3. Worth knowing

- **Works offline after the first run.** The fonts are installed as npm packages (Fontsource) and served with the app, because the brand names Google Fonts and the app must work without internet. The first `npm install` and `uv sync` need a connection (C8).
- **One user, no locking.** If the app is open in two tabs and the same record is edited in both, the last save wins. That's fine for one person.
- **Deletes are permanent.** There's no undo (D29), no trash and no record of who did what (that's an open question in the intent). To keep a copy, the user can copy `data/accountable.db`, since there's no export (D30).
- **Searching and sorting.** The server does the search and the browser does the sorting. There's no pagination. That's fine for hundreds of records (D18), but it would need changing at many thousands.
- **"Today" is the computer's local date.** Late deals, overdue follow-ups and "this month" all use it. The frontend and backend run on the same machine, so they agree.
- **Sample data ages.** Its dates are set relative to the day it was loaded. After a few months without `npm run seed`, follow-ups that were upcoming become overdue and the charts move along. That's expected.
- **Ports.** The backend uses 8000 and the frontend 5173. If one is taken, `npm run dev` fails with a clear message rather than picking another port, because Vite's proxy expects 8000.
- **Money.** Values are whole US dollars. Expected revenue is rounded to the nearest dollar for display.
- **Drag and drop updates first.** The board changes straight away and then saves. If the save fails, the card goes back and a message says so.
- **Migrations on SQLite.** SQLite can't change most columns in place, so Alembic's batch mode rebuilds the table. That's quick at this size. Migrations avoid anything SQLite-only, ready for Supabase's Postgres later (D26).
- **Chrome only.** The end-to-end tests use Playwright's `chrome` channel, which needs Google Chrome installed. Other browsers will probably work but aren't checked (D31).
- **Dependencies:**
  - Frontend: React, React Router, TanStack Query, TanStack Table, Recharts, dnd-kit, Lucide and Fontsource.
  - Backend: FastAPI, Uvicorn, Pydantic, SQLAlchemy Core and Alembic.
  - Tools: concurrently (starts both servers), Vitest, pytest and Playwright Test.

---

## 4. Silent calls

Claude made these choices alone while writing the spec, where the intent, the stack, or the product owner's decisions left a gap. Each stands unless the product owner changes it.

**Records and rules**

- **S1.** A deal's main contact is optional and is picked from the deal organization's contacts.
- **S2.** An activity belongs to exactly one contact or one deal, never both.
- **S3.** If one edit changes both the stage and the probability, the typed probability is kept.
- **S4.** Stage change entries are locked (C4).
- **S5.** Deleting a contact or deal deletes its activities (C5).
- **S6.** Records left without an organization can be saved without one (C6).
- **S7.** Reopening a won deal keeps its close date and its contact's customer status (C11).
- **S8.** Only the contact's first name is required, apart from the organization. An email address is checked for a valid format when one is given.
- **S9.** Industry is free text.
- **S10.** Deal values are whole dollars, zero or more.
- **S11.** A new deal added from a pipeline column goes to the top of that column.
- **S12.** "Upcoming" follow-ups means due today or in the next 14 days.

**Dashboard**

- **S13.** Four figure tiles: open pipeline, expected revenue, won this month, and win rate (C1).
- **S14.** Line chart: revenue won per month over the last 12 months, with a dashed line for expected revenue over the next 6 months, by expected close month. The dashed line starts at this month, from the revenue won so far plus the expected revenue of open deals still due to close this month.
- **S15.** Bar chart: number of deals won per month over the last 12 months.
- **S16.** Pipeline funnel: value now at each stage (C3).
- **S17.** Recent activity shows the latest 10 entries.

**Look and layout**

- **S18.** Stage colors within the brand palette (D27): New Sea Green, Qualified Marigold, Proposal Coral and Negotiation Cerulean, following the brand's order. Won is Midnight and Lost is a light grey. Raspberry is kept for late, overdue and delete.
- **S19.** Status colors are Lead Marigold, Qualified Cerulean and Customer Sea Green. Activity colors are Note Marigold, Call Sea Green and Email Cerulean.
- **S20.** Default sort: organizations and contacts by name, deals by close date.
- **S21.** Navigation is a fixed left rail, as in mockup B (D35). Forms open in a modal dialog, and a short message confirms each save.
- **S22.** Designed for 1280px wide and up, and still usable at 1024px.
- **S23.** Corner radius is 16px on panels (from mockup B), 12px on cards and 8px on buttons and inputs, on an 8px spacing grid.

**Technical**

- **S24.** Libraries: TanStack Table, Recharts, dnd-kit, Lucide icons, React Router, TanStack Query, Fontsource and concurrently.
- **S25.** The database lives in `data/accountable.db`, which git ignores. An `ACCOUNTABLE_DB` environment variable points elsewhere, and the tests use it.
- **S26.** The ports are 8000 for the backend and 5173 for the frontend, with Vite proxying `/api`.
- **S27.** Alembic for migrations, run when the backend starts.
- **S28.** About 12 organizations, 40 contacts, 35 deals and 120 activities of sample data, with dates relative to the day it's loaded.
- **S29.** Search runs on the server and sorting in the browser.

---

## 5. Requirements

### 5.1 Functional

**Navigation**

- **FR1.** The app opens on the dashboard. A navigation rail on the left links to Dashboard, Organizations, Contacts, Deals and Pipeline.

**Organizations**

- **FR2.** A table of organizations shows name, industry, website, number of contacts, number of open deals and open pipeline value. It has search, sorting by any column, a "New organization" button, and edit and delete on each row.
- **FR3.** An organization has a name (required), website, industry and notes.
- **FR4.** An organization's page shows its details, its contacts, its deals and a combined timeline of the activities on its contacts and deals, newest first. Each entry says which contact or deal it belongs to.
- **FR5.** Deleting an organization asks first and says how many contacts and deals will be kept, unlinked. After the delete, they show "No organization".

**Contacts**

- **FR6.** A table of contacts shows name, organization, job title, email, phone and status. It has search, sorting, "New contact", and edit and delete on each row.
- **FR7.** A filter above the table shows All, Leads, Qualified or Customers, each with a count.
- **FR8.** A contact has a first name (required), last name, email, phone, job title, organization (required when created) and status (lead, qualified or customer, lead by default).
- **FR9.** A contact's page shows their details, their organization (linked), their deals, and a timeline of their own activities plus the activities on deals where they are the main contact, newest first.
- **FR10.** Deleting a contact asks first and says how many activities will be deleted and how many deals will lose their main contact.

**Deals**

- **FR11.** A table of deals shows name, organization, main contact, stage, value, probability, expected revenue and close date. It has search, sorting, "New deal", and edit and delete on each row.
- **FR12.** A deal has a name (required), organization (required when created), main contact (optional), stage, value in US dollars, probability of close, and close date (expected while open, actual once won).
- **FR13.** A new deal takes its stage's usual probability. On a stage change, the probability resets to the new stage's usual value. A probability edited by hand is kept until the next stage change.
- **FR14.** When a deal moves to Won, its close date becomes today and its main contact's status becomes customer.
- **FR15.** Every stage change adds a "Moved from X to Y" entry to the deal's timeline.
- **FR16.** An open deal whose close date has passed shows a "Late" tag in the table and on its pipeline card.
- **FR17.** A deal's page shows its details, its organization and main contact (linked), a way to change its stage, and its timeline.
- **FR18.** Deleting a deal asks first and says how many activities will be deleted.

**Pipeline**

- **FR19.** The board has one column per stage, New to Lost. Each column shows its deal count and total value, the open columns also show their expected revenue, and the board shows both figures for all open deals. Won and Lost show "won" or "lost" in place of expected revenue, since it would only repeat the value (Won) or be $0 (Lost).
- **FR20.** Dragging a card to another column changes the deal's stage (with FR13 to FR15). Dragging within a column changes its place. A card can be dropped at any position, and the order survives a refresh.
- **FR21.** The totals update as soon as a card moves.
- **FR22.** Each column has an add button that creates a deal at that stage.
- **FR23.** Clicking a card opens the deal.

**Activities and follow-ups**

- **FR24.** From any contact or deal page, the user can log a note, call or email with a description, when it happened (default now) and an optional follow-up date.
- **FR25.** Notes, calls and emails can be edited and deleted. Stage change entries can't (C4).
- **FR26.** A follow-up that isn't done shows on the dashboard as overdue (date passed) or upcoming (today to 14 days ahead), until it's marked done. It can be marked done from the dashboard or from the activity.

**Dashboard**

- **FR27.** Four figure tiles: open pipeline (value and count), expected revenue, won this month (revenue and count), and win rate over the last 12 months (C1).
- **FR28.** A line chart of revenue won per month (last 12 months), with expected revenue for the next 6 months.
- **FR29.** A bar chart of deals won per month (last 12 months).
- **FR30.** A pipeline funnel by stage (C3).
- **FR31.** A follow-ups list (overdue first, then upcoming) and the 10 latest activities, including stage changes.
- **FR32.** All figures match the data and reflect changes as soon as the dashboard is shown again.

**Data and commands**

- **FR33.** On first start, the app fills itself with realistic sample data: organizations across several industries, contacts at every status, deals at every stage (won and lost in past months, expected to close in coming months, and a few late), and activities with follow-ups both upcoming and overdue.
- **FR34.** `npm run seed` resets to fresh sample data. `npm run empty` leaves an empty CRM.
- **FR35.** With an empty CRM, every screen shows a short empty message and a way to add the first record.

### 5.2 Non-functional

- **NFR1. Startup:** `npm run dev` starts everything on Mac, Linux and Windows, given Node.js and uv. Once the first run has finished, no internet is needed (C8).
- **NFR2. Persistence:** every change is saved straight away and survives a browser refresh and an app restart.
- **NFR3. Schema changes:** every schema change is an Alembic migration that runs on startup and keeps existing data (D34).
- **NFR4. Scale:** stays responsive with hundreds of records of each kind. Every screen loads in under a second on a normal laptop.
- **NFR5. Browser and screen:** Google Chrome, desktop and laptop screens from 1280px wide, light mode.
- **NFR6. Brand:** follows the brand skill: fonts, colors, surfaces, no single-edge borders, gradients used sparingly, plain wording, and money always shown with its currency.
- **NFR7. Readability:** small text meets a 4.5:1 contrast ratio (C7).
- **NFR8. Quality:** no errors in the browser console on any screen. `npm test` passes.
- **NFR9. Test isolation:** tests use their own database and never change the user's data.
- **NFR10. Acceptance:** Claude checks the app end to end in Chrome, screen by screen, and the product owner then confirms (D21, D32).

---

## 6. Design

### 6.1 Architecture

```
Chrome  ->  Vite dev server :5173 (React app)  --/api proxy-->  FastAPI :8000  ->  SQLAlchemy Core  ->  data/accountable.db (SQLite)
```

- **Frontend** (`frontend/`): React and TypeScript, using React Router for pages, TanStack Query for fetching and refetching, TanStack Table for tables, Recharts for charts, dnd-kit for the board, Lucide for icons and Fontsource for fonts.
- **Backend** (`backend/`): FastAPI with Pydantic models. Table definitions in SQLAlchemy Core, migrations in `backend/migrations/` (Alembic), and seed code for the sample data. The business rules (section 6.3) live in the backend, so the board, the forms and the tests all go through the same code.
- **Startup:**
  1. `predev` installs what's missing.
  2. `npm run dev` starts both servers with concurrently.
  3. The backend runs `alembic upgrade head`, and if the database is new, it seeds it.

### 6.2 Data model

Every table has `id` (integer primary key), `created_at` and `updated_at`. Dates are `YYYY-MM-DD` and timestamps are ISO date-times.

**organizations**

| Field | Type | Rules |
|---|---|---|
| name | text | required |
| website | text | optional |
| industry | text | optional, free text |
| notes | text | optional |

**contacts**

| Field | Type | Rules |
|---|---|---|
| first_name | text | required |
| last_name | text | optional |
| email | text | optional, valid format if given |
| phone | text | optional |
| job_title | text | optional |
| organization_id | FK organizations | required on create; set to null if the organization is deleted |
| status | enum | `lead`, `qualified`, `customer`; default `lead` |

**deals**

| Field | Type | Rules |
|---|---|---|
| name | text | required |
| organization_id | FK organizations | required on create; set to null if the organization is deleted |
| contact_id | FK contacts | main contact, optional, from the deal's organization; set to null if the contact is deleted |
| stage | enum | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`; default `new` |
| value | integer | whole US dollars, 0 or more |
| probability | integer | 0 to 100 |
| close_date | date | expected while open, actual once won |
| position | integer | order within its pipeline column |

**activities**

| Field | Type | Rules |
|---|---|---|
| type | enum | `note`, `call`, `email`, or `stage_change` (system only) |
| contact_id | FK contacts | exactly one of `contact_id` and `deal_id` is set |
| deal_id | FK deals | deleted with its deal |
| description | text | required |
| occurred_at | date-time | default now |
| follow_up_date | date | optional |
| done | boolean | default false |

Indexes on every foreign key, on `deals.stage` and on `activities.follow_up_date`.

**Migrations**

- The first migration creates these four tables. Every later schema change is a new migration with `upgrade` and `downgrade`. The schema is never changed by hand or with `metadata.create_all()`.
- The backend runs `alembic upgrade head` on startup, before serving requests. A new database gets every migration and then the sample data. An existing one gets only what it's missing, and keeps its data.
- Migrations change the schema only. Sample data comes from the seed code, which always matches the latest schema.
- Batch mode (`render_as_batch=True`) is used for SQLite. No SQLite-only types or raw SQL are used. The one exception is the two `PRAGMA` statements that turn on foreign keys and WAL for each SQLite connection, since SQLAlchemy Core has no construct for them. They're connection settings, not schema, so they don't affect a later move to Postgres.
- The tests run every migration on a new database, so a broken migration fails `npm test`.

### 6.3 Business rules

- **Probabilities:**
  - New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
  - A new deal takes its stage's probability.
  - A stage change resets the probability to the new stage's value, unless the same edit also sets the probability (S3).
- **Stage change entries:**
  - Every stage change, from the board, the deal page or the edit form, adds a `stage_change` activity on the deal: "Moved from Proposal to Negotiation".
  - These entries are locked (C4).
- **Won:** `close_date` becomes today, and the main contact's status (if any) becomes `customer`. Reopening a won deal changes nothing else (C11).
- **Late:** the stage isn't Won or Lost and `close_date` is before today.
- **Expected revenue:** `value x probability / 100`. Open deals are those not Won or Lost.
- **Pipeline order:**
  - Each column is ordered by `position`.
  - A move takes a stage and an index, places the card there and renumbers the columns it left and joined.
  - A deal added from a column goes to the top.
- **Deleting:** every delete asks first, with counts:

  | Record deleted | Dialog text | What happens |
  |---|---|---|
  | Organization | "Its 4 contacts and 3 deals will be kept, no longer linked to an organization." | Their `organization_id` becomes null. |
  | Contact | "Their 6 activities will be deleted. 2 deals will keep going without a main contact." | |
  | Deal | "Its 5 activities will be deleted." | |
  | Activity | "This activity will be deleted." | |

- **Timelines:** all newest first, by `occurred_at`.
  - Deal: its own activities.
  - Contact: their own activities, plus those on deals where they're the main contact, labelled with the deal.
  - Organization: activities on its contacts and deals, labelled with the record they belong to.
- **Follow-ups:**
  - A follow-up date with `done = false` is a task.
  - It's overdue if the date is before today, and upcoming if it's today to 14 days ahead.
  - Once it's done, it leaves the dashboard and shows "Done" in the timeline.
- **Win rate:** won / (won + lost), counting deals won (by `close_date`) or lost (by the date of their "Moved to Lost" entry) in the last 12 months (C1).

### 6.4 API

FastAPI under `/api`, JSON in and out. Validation errors return 422 with a message for each field, shown under that field in the form. A missing record returns 404.

| Method and path | Purpose |
|---|---|
| `GET /api/organizations?q=` | list, with contact count, open deal count and open pipeline value |
| `POST /api/organizations` and `GET/PATCH/DELETE /api/organizations/{id}` | CRUD; GET includes contacts, deals and the combined timeline |
| `GET /api/{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog |
| `GET /api/contacts?q=&status=` | list, with organization name |
| `POST /api/contacts` and `GET/PATCH/DELETE /api/contacts/{id}` | CRUD; GET includes organization, deals and timeline |
| `GET /api/deals?q=&stage=` | list, with organization and contact names, expected revenue and a `late` flag |
| `POST /api/deals` and `GET/PATCH/DELETE /api/deals/{id}` | CRUD; GET includes timeline |
| `POST /api/deals/{id}/move` | body `{stage, index}`; applies the stage rules and reorders |
| `POST /api/activities` and `PATCH/DELETE /api/activities/{id}` | log, edit, mark done and delete; PATCH and DELETE refuse `stage_change` with 409 |
| `GET /api/dashboard` | every dashboard figure in one response |

Search (`q`) is case-insensitive and matches name, email, website, industry and job title, whichever the record has. For contacts, the name is the first name, the last name, or both together ("Ada Lovelace").

### 6.5 Layout and navigation

- **Rail (mockup B):** a fixed left rail, 96px wide, in Midnight `#073B4C`.
  - A Sea Green square with the Accountable mark sits at the top.
  - Below it are links to Dashboard, Organizations (shortened to "Orgs" under the icon), Contacts, Deals and Pipeline. Each link has a Lucide icon above a small Sea Mist label.
  - The current page's link has a light Sea Mist tint behind it, white text and a Sea Green icon.
- **Main area:** on the `#F0F4F5` page background, with 32px by 40px padding.
  - Each page has a header row: a small date or context line above the title on the left, and on the right a secondary white button ("Log activity") next to the main Midnight button ("New deal").
  - The dashboard's title uses an Instrument Serif italic accent: "Sales at a *glance*". Other pages have plain titles.
- **Panels:** white, with a 16px radius, 28px padding and a soft shadow (mockup B).
- **Routes:** `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.
- **Forms:** open in a modal dialog. Saving closes it, updates the screen and shows a short message ("Deal saved"). Escape or Cancel closes without saving.

### 6.6 Screens

**Dashboard**

Laid out as in mockup B, from top to bottom:

1. **Revenue panel**, full width, in two parts.
   - **Left, about 300px:**
     - "Revenue won, last 12 months" as a large JetBrains Mono figure, with the number of deals won under it.
     - The four figures from FR27 in a two-by-two grid: open pipeline, expected revenue, won this month and win rate. Each has a short line under it.
   - **Right, the combined chart (FR28, FR29, C12):**
     - Marigold bars for deals won per month.
     - A solid Sea Green line with dots for revenue won per month.
     - A dashed Cerulean line for expected revenue over the next 6 months, on a light Cerulean tint labelled "Next 6 months".
     - A legend above the chart, and a "12 months / 6 months" switch for the past period (C13).
     - Hovering a month shows its revenue and its number of deals.
2. **Pipeline panel**, full width (FR30, C3).
   - A split bar across the panel, one part per open stage in stage colors, sized by value and labelled with each stage's percentage of the open pipeline.
   - Below it, a card for each open stage: color dot, name, value, deal count and expected revenue.
   - A last, Midnight card shows revenue won over the last 12 months.
   - "Open the board" at the top right links to the pipeline.
3. **Bottom row:**
   - **Follow-ups** take one third. The header shows "2 overdue · 3 upcoming". Each item is a rounded row with a checkbox, the description, the linked record and the date. Overdue rows have a light Raspberry tint and the date in strong Raspberry ("4 days late").
   - **Recent activity** takes the other two thirds. It shows the 10 latest entries as a timeline split into two columns of five. Each entry has a dot in the activity's color, the description, the linked record and a relative time.

The dashboard refetches every time it's shown. With an empty CRM, each panel shows a short line ("No deals yet") and an add button.

**Tables (Organizations, Contacts, Deals)**

- **Search:** a box above the table that filters as you type.
- **Sorting:**
  - Click a heading to sort, and again to reverse. An arrow shows the direction.
  - The default sort is S20.
- **Rows:**
  - Each row has edit and delete icon buttons at its right end. Clicking anywhere else on the row opens the record.
  - Rows are 48px tall, with a soft hover tint and no zebra striping.
- **Columns:** as in FR2, FR6 and FR11. The Contacts page has the status filter (FR7) as a segmented control above the table, and late deals show the "Late" tag next to the close date.

**Record pages**

Details take the left third of the page and the timeline the right two thirds. The header has Edit and Delete buttons, and after a delete the app goes back to the table.

- **Organization:**
  - Details: name, industry, website (opens in a new tab) and notes.
  - Contacts and deals as short lists, with "Add contact" and "Add deal" buttons that fill in the organization.
  - The combined timeline.
- **Contact:**
  - Details: name, status tag, job title, email (a `mailto:` link), phone, and organization (linked, or "No organization").
  - Their deals.
  - The timeline, with a "Log activity" button.
- **Deal:**
  - Details: name, stage tag, value, probability, expected revenue, and the close date labelled "Expected close" or "Closed".
  - Organization and main contact, both linked.
  - A stage selector.
  - The timeline, with "Log activity".
- **Log activity form:**
  - Type (Note, Call or Email, as three toggle buttons), description, when (date and time, default now) and an optional follow-up date.
  - Editing an activity uses the same form, with a "Done" checkbox added when there's a follow-up.
- **Timeline entries:**
  - A round icon in the type's color, with Stage change as a Midnight outline.
  - The description, the date, and a label for the record where needed.
  - The follow-up date and its state: Upcoming, Overdue or Done.
  - Hovering a note, call or email shows edit and delete.

**Pipeline**

- **Board figures:** total value and expected revenue of open deals.
- **Columns:** six, from New to Lost. Each one's header shows a color dot, the stage name, the deal count, the total value and a "+" button. The open columns also show their expected revenue, and Won and Lost show "won" or "lost" in its place (FR19).
- **Cards:** white, rounded, with a soft shadow. Each shows the deal name, the organization, the value, the close date and the "Late" tag when late.
- **Dragging:**
  - Built with dnd-kit.
  - A card can be dropped at any position in any column.
  - The board and its totals update at once and then save. If the save fails, the card goes back and a message says so.
- **Scrolling:** a column that's taller than the screen scrolls on its own. A narrow window scrolls the board sideways.

### 6.7 Visual design

- **Fonts:** Fontsource packages, so they work offline.
  - Instrument Sans for headings and body.
  - Instrument Serif for the occasional accent, such as empty-state lines.
  - JetBrains Mono for money, percentages, counts and dates in tables and tiles.
- **Color tokens:**

  | Token | Value | Use |
  |---|---|---|
  | page | `#F0F4F5` | page background |
  | panel | `#FFFFFF` | panels, cards, dialogs |
  | ink | `#073B4C` | text and icons |
  | ink-muted | `#073B4C` at 65% | secondary text, table headings |
  | sea-green | `#06D6A0` | primary buttons (Midnight text), success, fills |
  | sea-green-text | `#04805F` | Sea Green as small text (4.93:1) |
  | marigold | `#FFC145` | second series (Midnight text) |
  | marigold-text | `#9A6A00` | Marigold as small text (4.73:1) |
  | coral | `#F78C6B` | third series (Midnight text) |
  | cerulean | `#118AB2` | information, chart series, large fills |
  | cerulean-strong | `#0B6E8F` | links, small text, filled buttons with white text (C7) |
  | raspberry | `#EF476F` | late and overdue dots and large fills |
  | raspberry-strong | `#C9244D` | delete buttons and alert text with white text (C7) |
  | sea-mist | `#CDD8DB` | text on Midnight (the Won chip) |

- **Stage colors** (S18): New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight with Sea Mist text, Lost light grey with Midnight text.
- **Status and activity colors:** see S19.
- **Shapes (mockup B):**
  - Panels have a 16px radius, no outline and a very soft shadow.
  - Cards inside panels, such as stage cards and the Midnight Won card, have a 12px radius.
  - Buttons and inputs have an 8px radius.
  - No borders on one edge of a panel, no single line across the top of the page, and no gradient fills.
- **Spacing:** an 8px grid. Panels have 28px padding with 24px gaps between them. Page margins are 32px at the top and bottom and 40px at the sides.

### 6.8 Chips

Chips are pills with a light tint of their color and darkened text. They're used for stage, status, Late, Overdue and Done. They start at 22px high, with 12px text and 8px side padding. The final sizes come from the chosen mockup (C9), and after that they stay as they are (D28).

### 6.9 Wording

- Money always shows its currency: `$48,200` in tables and tiles, and `$1.2M` only on chart axes.
- Labels are short and plain: "New deal", "Log activity", "Mark done".
- No exclamation marks and no jargon.

### 6.10 Sample data and commands

**Sample data**

The sample data is loaded into a new database (S28). Its dates are relative to the day it's loaded:

- About 12 organizations, in software, manufacturing, healthcare, retail, logistics and finance.
- About 40 contacts across all three statuses.
- About 35 deals across every stage:
  - won and lost over the past 12 months, each with its stage change entries
  - open, expected to close over the next 6 months
  - 3 or 4 running late
- About 120 activities over the past year, with some follow-ups due in the next few days and some overdue.

**Commands**

| Command | What it does |
|---|---|
| `npm run dev` | installs what's missing (C8), then starts the backend on 8000 and the frontend on 5173 |
| `npm run seed` | brings the schema up to date, then resets to fresh sample data |
| `npm run empty` | brings the schema up to date, then deletes every record and keeps the tables |
| `npm test` | runs the Vitest, pytest and Playwright tests, and fails if any test fails |

### 6.11 Testing

- **Backend (pytest):**
  - migrations on a new database
  - probabilities, Won and stage change entries
  - reopening a deal
  - delete behaviour and counts
  - the three timelines
  - the move endpoint's ordering
  - the dashboard figures, including win rate
  - validation, and the 409 for locked entries
- **Frontend (Vitest):** money and date formatting, late and overdue logic, and column totals.
- **End to end (Playwright with the installed Google Chrome):** each success criterion in `docs/intent.md`, done the way a user would:
  - add, search, sort, edit and delete on each table
  - the status filter
  - dragging between and within columns, then refreshing
  - logging a follow-up and marking it done
  - winning a deal and checking the dashboard
  - deleting an organization
  - no console errors on any page
- **Isolation:** every test run uses its own database through `ACCOUNTABLE_DB`.

### 6.12 Done means

- Every success criterion in `docs/intent.md` holds.
- `npm test` passes.
- Claude has used the app end to end in Chrome, checking each screen by eye against this spec, the chosen mockup and the brand.
- The product owner has then done the same and confirmed.

### 6.13 Chosen mockup

The product owner chose **mockup B, Midnight rail** (D35): `docs/mockups/mockup-b-midnight-rail.html`, with its screenshot `mockup-b-midnight-rail.png`. Mockups A (Clear ledger) and C (Pipeline first) stay in `docs/mockups/` for reference only.

**What B changed in this spec:**

- The white 240px sidebar is now a 96px Midnight rail (6.5).
- The four figure tiles moved into the revenue panel, beside the chart (6.6).
- The line chart and bar chart became one combined chart (C12), with a period switch (C13).
- The pipeline visual is a split bar with a card for each stage, in place of horizontal bars.
- Recent activity is a two-column timeline.
- Panels have a 16px radius and 28px padding, in place of 12px and 24px.
- The main button is Midnight with white text. Sea Green fills are kept for the brand mark, the active icon and charts.

**What the build should keep from B for the other screens:**

- The Midnight rail.
- The page header, with a date or context line above the title.
- White panels with a 16px radius.
- Figures in JetBrains Mono.
- Stage cards in light grey on white panels.
- Chips and tints, as on B's follow-ups.

**Colors in B:** only brand colors, plus the darker Cerulean `#0B6E8F` wherever Cerulean sits behind white text, such as the Negotiation part of the split bar (C7).

**Screenshot size:** B was captured at 1440px wide. The build is checked against B at that size during Test.
