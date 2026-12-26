# Spec: Contacts

The people the business deals with, including leads and customers. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 5.1 Functional

**Contacts**

- **FR6.** A table of contacts shows name, organization, job title, email, phone and status. It has search, sorting, "New contact", and edit and delete on each row.
- **FR7.** A filter above the table shows All, Leads, Qualified or Customers, each with a count. The counts follow the search.
- **FR8.** A contact has a first name (required), last name, email (checked for a valid format), phone, job title, organization (required when created) and status (lead by default).
- **FR9.** A contact's page shows their details, their organization (linked), the deals where they are the main contact, and a timeline of their own activities plus the activities on those deals, newest first. A deal can be added from the page if the contact has an organization, with the organization and main contact filled in.
- **FR10.** Deleting a contact asks first and says how many activities will be deleted and how many deals will lose their main contact.

## 6.2 Data model

Fields every table has, indexes and migrations: `platform.md`. Who added and last changed a record (`created_by`, `updated_by`): `accounts.md`.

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

## 6.4 API

| Method and path                                                | Purpose                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------- |
| `GET /api/contacts?q=&status=`                                 | list, with organization name                             |
| `POST /api/contacts` and `GET/PATCH/DELETE /api/contacts/{id}` | CRUD; GET includes organization name, deals and timeline |

## 6.6 Screens

**Record pages**

- **Contact:** status, organization, job title, email (a `mailto:` link) and phone, then their deals with "Add deal", and the timeline.
