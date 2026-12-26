# Spec: Deals

The potential sales, with their stage, value and close date. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 3 Worth knowing

- **Money.** Values are whole US dollars. A deal's expected revenue is rounded to the nearest dollar, and totals add up the rounded figures.

## 4 Decisions

### 4.2 Raised as concerns during the MVP and dark mode

- **C11. Reopening a won deal** keeps its close date and its contact's customer status. The new stage's probability applies and the move is logged.

### 4.3 Made by Claude during the MVP and dark mode

- **S3.** If one edit changes both the stage and the probability, the typed probability is kept.

## 5.1 Functional

**Deals**

- **FR11.** A table of deals shows name, organization, main contact, stage, value, probability, expected revenue and close date. It has search, sorting, "New deal", and edit and delete on each row.
- **FR12.** A deal has a name (required), organization (required when created), main contact (optional, from the organization's contacts), stage (New by default), value in whole US dollars (0 to $1,000,000,000,000), probability of close, and close date (optional; expected while open, actual once won).
- **FR13.** A new deal takes its stage's usual probability unless another is typed. On a stage change, the probability resets to the new stage's usual value, except as in S3. A probability edited by hand is kept until the next stage change.
- **FR14.** When a deal becomes Won, its close date is set to today and its main contact becomes a customer. This also applies to a deal created as Won.
- **FR15.** Every stage change adds a "Moved from X to Y" entry to the deal's timeline. Creating a deal doesn't add one.
- **FR16.** An open deal whose close date has passed shows a "Late" tag in the tables and lists, on its page and on its pipeline card.
- **FR17.** A deal's page shows its details, its organization and main contact (linked), a way to change its stage, and its timeline.
- **FR18.** Deleting a deal asks first and says how many activities will be deleted.

## 6.2 Data model

Fields every table has, indexes and migrations: `platform.md`. Who added and last changed a record (`created_by`, `updated_by`): `accounts.md`.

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

## 6.3 Business rules

- **Probabilities:** New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. FR13 says when they apply.
- **Stage changes** follow the same rules from the board, the deal page and the edit form. From the deal page or the form, the deal goes to the top of its new column.
- **Won:** FR14. Reopening a won deal changes nothing else (C11).
- **Late:** the deal is open and `close_date` is before today. "Today", here and in FR14, is the date in the team time zone (`platform.md`, 6.3).
- **Open:** any stage other than Won or Lost.
- **Expected revenue:** `value x probability / 100`, rounded to the nearest dollar with halves rounded up.
- **Main contact:**
  - A new or changed main contact must belong to the deal's organization.
  - Changing a deal's organization clears a main contact who doesn't belong to the new one.
  - A main contact who hasn't changed is kept, even if the deal's organization was deleted or the contact has moved to another. The form lists them so they can be seen and cleared.

## 6.4 API

| Method and path                                          | Purpose                                                                       |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /api/deals?q=&stage=`                               | list, with organization and contact names, expected revenue and a `late` flag |
| `POST /api/deals` and `GET/PATCH/DELETE /api/deals/{id}` | CRUD; GET includes the timeline                                               |

## 6.6 Screens

**Record pages**

- **Deal:** a stage selector across the top. Below it, stage, value, probability, expected revenue, close date (labelled "Closed" once won, otherwise "Expected close"), organization and main contact, and the timeline.
