# Spec: Organizations

The companies the business deals with. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.2 Raised as concerns during the MVP and dark mode

- **C6. A contact or deal left without an organization can be saved without one**, so a quick edit isn't blocked. One that has an organization can't have it removed, only changed.

## 5.1 Functional

**Organizations**

- **FR2.** A table of organizations shows name, industry, website, number of contacts, number of open deals and open pipeline value. It has search, sorting by any column, a "New organization" button, and edit and delete on each row.
- **FR3.** An organization has a name (required), website, industry (free text) and notes.
- **FR4.** An organization's page shows its details, open pipeline, contacts, deals and a combined timeline of the activities on its contacts and deals, newest first. Each entry says which contact or deal it belongs to. Contacts and deals can be added from the page, with the organization filled in.
- **FR5.** Deleting an organization asks first and says how many contacts and deals will be kept, unlinked. After the delete, they show "No organization".

## 6.2 Data model

Fields every table has, indexes and migrations: `platform.md`. Who added and last changed a record (`created_by`, `updated_by`): `accounts.md`.

**organizations**

| Field    | Type | Rules               |
| -------- | ---- | ------------------- |
| name     | text | required            |
| website  | text | optional            |
| industry | text | optional, free text |
| notes    | text | optional            |

## 6.4 API

| Method and path                                                          | Purpose                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `GET /api/organizations?q=`                                              | list, with contact count, open deal count and open pipeline value |
| `POST /api/organizations` and `GET/PATCH/DELETE /api/organizations/{id}` | CRUD; GET includes contacts, deals and the combined timeline      |

## 6.6 Screens

**Record pages**

- **Organization:** industry, website (opens in a new tab), open pipeline and notes, then its contacts and deals as short lists with "Add contact" and "Add deal", and the combined timeline.
