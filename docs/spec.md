# Spec: Accountable

This summarizes the whole product as it stands today: what problem it solves and what it does. It's the authority on what Accountable does. The detail is in one file per area in `docs/specs/`, listed below. The stack is in `docs/TECH_STACK.md` and the brand is in `.claude/skills/brand/SKILL.md`.

Read this file first, then only the area files a change touches. A change keeps the files it affects up to date.

IDs such as FR13, C6 and S3, and the section numbers, are cited in code comments and other docs. Every area file keeps the numbers of the sections it holds, so the same number can appear in several files. Keep the numbers the same when editing, and give new items new numbers.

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

## Areas

| Area                      | File                          | What it covers                                                                                                                                                     |
| ------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Navigation and layout     | `docs/specs/navigation.md`    | the rail, page header, routes, forms and messages; what the three tables and the record pages share                                                                |
| Organizations             | `docs/specs/organizations.md` | the organization record, its table and page                                                                                                                        |
| Contacts                  | `docs/specs/contacts.md`      | the contact record, its table, status filter and page                                                                                                              |
| Deals                     | `docs/specs/deals.md`         | the deal record, stages, probability, expected revenue, Won, Late and main contact rules, its table and page                                                       |
| Pipeline                  | `docs/specs/pipeline.md`      | the board, dragging, column order and totals                                                                                                                       |
| Activities and follow-ups | `docs/specs/activities.md`    | notes, calls, emails and stage change entries, timelines, follow-up states and the activity form                                                                   |
| Dashboard                 | `docs/specs/dashboard.md`     | the revenue figures, charts, pipeline panel, follow-ups, recent activity and win rate                                                                              |
| Appearance                | `docs/specs/appearance.md`    | light and dark mode, color tokens, fonts, chips, wording and where the look comes from                                                                             |
| Platform                  | `docs/specs/platform.md`      | architecture, schema changes, rules for every record (deleting, search, errors), the API's conventions, sample data, commands, testing, limits and what done means |

## Finding an ID or section

Section numbers: 3 (limits and trade-offs), 4 (decisions), 5.1 (functional requirements), 5.2 (non-functional requirements), 6.2 (data model), 6.3 (business rules), 6.4 (API) and 6.6 (screens) are split across the area files, each file holding its own part. 6.1 and 6.10 to 6.12 are in `platform.md`, 6.5 is in `navigation.md`, and 6.7 to 6.9 and 6.13 are in `appearance.md`.

| ID                           | File          |
| ---------------------------- | ------------- |
| FR1                          | navigation    |
| FR2 to FR5                   | organizations |
| FR6 to FR10                  | contacts      |
| FR11 to FR18                 | deals         |
| FR19 to FR23                 | pipeline      |
| FR24 to FR26                 | activities    |
| FR27 to FR32                 | dashboard     |
| FR33 to FR35                 | platform      |
| FR36, FR37                   | appearance    |
| NFR1 to NFR5, NFR8 to NFR10  | platform      |
| NFR6, NFR7                   | appearance    |
| D21, D29, D30, D31, D32, D34 | platform      |
| D27, D28, D35 to D38         | appearance    |
| C6                           | organizations |
| C11                          | deals         |
| C2                           | pipeline      |
| C4, C5, C10                  | activities    |
| C1, C3, C12, C13             | dashboard     |
| C7, C9, C14 to C17           | appearance    |
| C8                           | platform      |
| S3                           | deals         |
| S11                          | pipeline      |
| S12                          | activities    |
| S14                          | dashboard     |
| S20, S29                     | navigation    |
| S18, S30 to S35              | appearance    |

## About the decisions

Each area file has a Decisions section for the choices that belong to it. They're in three groups, with the same numbers they always had.

- **4.1 Made by the product owner** (D).
- **4.2 Raised as concerns during the MVP and dark mode** (C). The app was built on the recommendation for each of these. No separate answer from the product owner is recorded.
- **4.3 Made by Claude during the MVP and dark mode** (S).

These explain choices that aren't obvious from the requirements. The IDs come from the MVP and the dark mode change, and the gaps are choices that sections 5 and 6 now describe in full.
