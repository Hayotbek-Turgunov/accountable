# Spec: Accountable

This summarizes the whole product as it stands today: what problem it solves and what it does. It's the authority on what Accountable does. The detail is in one file per area in `docs/specs/`, listed below. The stack is in `docs/TECH_STACK.md` and the brand is in `.claude/skills/brand/SKILL.md`.

Read this file first, then only the area files a change touches. A change keeps the files it affects up to date.

IDs such as FR13, C6 and S3, and the section numbers, are cited in code comments and other docs. Every area file keeps the numbers of the sections it holds, so the same number can appear in several files. Keep the numbers the same when editing, and give new items new numbers.

---

## 1. Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. When more than one person sells, each has a different picture, and nobody can easily find a record or tell who added it.

Accountable solves this if everyone on the team can see all of that at a glance, in one shared place, without spreadsheets, inboxes or memory.

---

## 2. Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web. Everyone signs in with an email and password and works on the same organizations, contacts and deals, and each record shows who added it. It can also run on one computer with local data, for development. It should feel sharp, modern and professional, and be a pleasure to use.

**The frame around every page**

- **Sign-in:** signed out, every page shows the sign-in screen (`accounts.md`).
- **Top bar:** a search box that finds any organization, contact or deal, and a menu under the person's initials with the theme (light, dark or system) and "Sign out" (`navigation.md`, `accounts.md`).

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

- Roles or permissions: everyone can do everything (D41)
- A sign-up page, signing in with Google or magic links, or a password reset. People are added in Supabase's dashboard (D39)
- A history of every change: a record shows only who added it and who last changed it
- Moving data from the local file to the shared database
- A phone layout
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
| Sign-in and users         | `docs/specs/accounts.md`      | the sign-in screen, the user menu, who can use the app, and who added and last changed each record                                                                 |
| Navigation and layout     | `docs/specs/navigation.md`    | the rail, top bar and its search, page header, routes, forms and messages; what the three tables and the record pages share                                        |
| Organizations             | `docs/specs/organizations.md` | the organization record, its table and page                                                                                                                        |
| Contacts                  | `docs/specs/contacts.md`      | the contact record, its table, status filter and page                                                                                                              |
| Deals                     | `docs/specs/deals.md`         | the deal record, stages, probability, expected revenue, Won, Late and main contact rules, its table and page                                                       |
| Pipeline                  | `docs/specs/pipeline.md`      | the board, dragging, column order and totals                                                                                                                       |
| Activities and follow-ups | `docs/specs/activities.md`    | notes, calls, emails and stage change entries, timelines, follow-up states and the activity form                                                                   |
| Dashboard                 | `docs/specs/dashboard.md`     | the revenue figures, charts, pipeline panel, follow-ups, recent activity and win rate                                                                              |
| Appearance                | `docs/specs/appearance.md`    | light, dark and system themes, color tokens, fonts, chips, wording and where the look comes from                                                                   |
| Platform                  | `docs/specs/platform.md`      | architecture and deployment, settings, the time zone, schema changes, rules for every record (deleting, search, errors), the API's conventions, sample data, commands, testing, limits and what done means |

## Finding an ID or section

Section numbers: 3 (limits and trade-offs), 4 (decisions), 5.1 (functional requirements), 5.2 (non-functional requirements), 6.2 (data model), 6.3 (business rules), 6.4 (API) and 6.6 (screens) are split across the area files, each file holding its own part. 6.1 and 6.10 to 6.12 are in `platform.md`, 6.5 is in `navigation.md`, and 6.7 to 6.9 and 6.13 are in `appearance.md`.

| ID                                       | File          |
| ---------------------------------------- | ------------- |
| FR1, FR42                                | navigation    |
| FR2 to FR5                               | organizations |
| FR6 to FR10                              | contacts      |
| FR11 to FR18                             | deals         |
| FR19 to FR23                             | pipeline      |
| FR24 to FR26                             | activities    |
| FR27 to FR32                             | dashboard     |
| FR33 to FR35                             | platform      |
| FR36, FR37                               | appearance    |
| FR38 to FR41                             | accounts      |
| NFR1 to NFR5, NFR8 to NFR13              | platform      |
| NFR6, NFR7                               | appearance    |
| D21, D29 to D32, D34, D40, D42, D43      | platform      |
| D27, D28, D35 to D38, D44                | appearance    |
| D39, D41                                 | accounts      |
| D45                                      | navigation    |
| C6                                       | organizations |
| C11                                      | deals         |
| C2                                       | pipeline      |
| C4, C5, C10                              | activities    |
| C1, C3, C12, C13                         | dashboard     |
| C7, C9, C14 to C17, C22                  | appearance    |
| C8, C20, C23                             | platform      |
| C18, C19, C21                            | accounts      |
| S3                                       | deals         |
| S11                                      | pipeline      |
| S12                                      | activities    |
| S14                                      | dashboard     |
| S20, S29, S37                            | navigation    |
| S18, S30 to S35                          | appearance    |
| S36, S39 to S41, S43                     | accounts      |
| S38, S42                                 | platform      |

## About the decisions

Each area file has a Decisions section for the choices that belong to it. They're in three groups, with the same numbers they always had.

- **4.1 Made by the product owner** (D).
- **4.2 Raised as concerns** (C), during the MVP, dark mode and multi-user changes. The app was built on the recommendation for each of these. No separate answer from the product owner is recorded.
- **4.3 Made by Claude** (S), during the same changes.

These explain choices that aren't obvious from the requirements. The IDs come from the MVP, the dark mode change and the multi-user change (`docs/changes/multi-user/intent.md`), and the gaps are choices that sections 5 and 6 now describe in full. D36 and S31 to S33 were reworded when the theme moved into the user menu (D44).
