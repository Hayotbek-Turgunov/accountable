# Spec: Activities and follow-ups

Notes, calls and emails on a contact or deal, stage change entries, timelines and follow-ups. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 4 Decisions

### 4.2 Raised as concerns during the MVP and dark mode

- **C4. Stage change entries are locked.** They record what happened, and editing them would make the timeline wrong.
- **C5. Deleting a contact or deal deletes its activities.** The dialog says how many.
- **C10. A deal's history follows its current main contact.** If the main contact changes, the deal's activities show on the new contact's timeline. The full history is always on the deal.

### 4.3 Made by Claude during the MVP and dark mode

- **S12.** "Upcoming" follow-ups are due today or in the next 14 days.

## 5.1 Functional

**Activities and follow-ups**

- **FR24.** A note, call or email can be logged from any contact or deal page, or from the dashboard, where the form also asks which contact or deal it's for. It has a description (required), when it happened (default now) and an optional follow-up date.
- **FR25.** Notes, calls and emails can be edited and deleted. Stage change entries can't (C4).
- **FR26.** A follow-up that isn't done shows on the dashboard as overdue (date passed) or upcoming (today to 14 days ahead), until it's marked done. It can be marked done from the dashboard, from any timeline it's on, or by editing the activity.

## 6.2 Data model

Fields every table has, indexes and migrations: `platform.md`. Who added and last changed an activity (`created_by`, `updated_by`): `accounts.md`.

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

## 6.3 Business rules

- **Timelines:** all newest first, by `occurred_at`, and built when asked for.
  - Deal: its own activities.
  - Contact: their own activities, plus those on deals where they're the main contact (C10).
  - Organization: the activities on its current contacts and deals.
  - Entries that belong to another record are labelled with it.
- **Follow-up states:** overdue (before today), upcoming (today to 14 days ahead), later (further ahead, not on the dashboard) and done. "Today" is the date in the team time zone (`platform.md`, 6.3).

## 6.4 API

| Method and path                                                | Purpose                         |
| -------------------------------------------------------------- | ------------------------------- |
| `POST /api/activities` and `PATCH/DELETE /api/activities/{id}` | log, edit, mark done and delete |

## 6.6 Screens

**Record pages**

- **Activity form:** type as three toggle buttons, description, when, and an optional follow-up date. When editing one with a follow-up, there's also a "Done" checkbox.
- **Timeline entries:** a round icon in the type's color (stage changes are an outline in the ink color), the description, who it's by and the date and time (in the team time zone), the linked record where needed, and a chip with the follow-up's state and date. Hovering a note, call or email shows edit and delete, and "Mark done" when there's an open follow-up.
