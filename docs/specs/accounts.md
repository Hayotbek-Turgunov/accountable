# Spec: Sign-in and users

Who can use Accountable, how they sign in, the menu under their initials, and the record of who added and changed each record. The summary of the whole product and the index of areas are in `docs/spec.md`.

## 3 Worth knowing

- **Everyone can do everything.** There are no roles. Anyone who can sign in can add, change and delete any record (D41).
- **No sign-up page.** People are added in Supabase's dashboard (D39). Nobody can create their own account, reset a password from the app, or sign in with Google or a magic link.
- **Removing someone takes up to an hour.** Their sign-in stays valid until it expires, which is an hour by default, and then they can't get a new one (C21).
- **Names come from the Supabase account.** A person is shown by the name on their account, or by their email if the account has no name. Changing the name in Supabase changes it everywhere the next time that person uses the app. The name is read from the account's user metadata, trying `name`, then `full_name`, then `display_name` (S43).
- **Older records have no author.** The sample data, and any record that was in the database before sign-in existed, shows "Author not recorded".

## 4 Decisions

### 4.1 Made by the product owner

- **D39.** Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request. There's no sign-up page.
- **D41.** No roles or permissions. Everyone can do everything.

### 4.2 Raised as concerns during the multi-user change

- **C18. Local development and the tests sign in without Supabase.** They can't check a password against it (D40), and the end-to-end tests and ui-check must not use anyone's real one. So a locally started app shows the same sign-in screen and accepts one fixed local account, and its backend accepts only the tokens made for that account. The way the app is started picks this, never what's in `.env`, and the deployed app has no such account. There are two entry points: `app.local:app` (used by `npm run dev`, the tests and ui-check) and `app.main:app` (deployed, and `npm run start`), both made by `create_app(local)` in `backend/app/main.py`. Only the local one has `POST /api/local/sign-in` (6.4), which takes the fixed email `local@accountable.test` and password `local-password` and gives a token for the person "Local User". Only the local one accepts that token, and it accepts no Supabase token. The frontend learns which one it's talking to from `GET /api/config`.
- **C19. Two routes answer without a token.** `GET /api/health`, so Render can tell the service is up, and `GET /api/config`, which gives the sign-in screen the Supabase address and publishable key it needs before anyone has a token. Neither holds any data. Every other route refuses (FR39).
- **C21. A removed person keeps access until their token expires.** The backend checks the token's signature and expiry on every request, not whether the account still exists, so it needs no call to Supabase. There's no way to cut someone off sooner from the app. It's an accepted gap for a small team.

### 4.3 Made by Claude during the multi-user change

- **S36. People are kept in a `users` table.** The backend writes a person's row from their token the first time it sees them, and updates it when their name or email changes. Records point at it, so a name can be shown without calling Supabase. A row is never deleted, so records of someone removed from Supabase still show their name. The row is written in its own short transaction before the request's own, so a person's first requests, which can arrive together, can't fail on it.
- **S39. Initials** are the first letter of the first and last word of the name, in capitals ("Ada Lovelace" is AL, "Ada" is A). With no name, the first letter of the email.
- **S40. The author shows on record pages and timelines, not as a table column.** The tables are already full, and the author is a detail of one record.
- **S41. A record changed as a side effect records the same person.** A contact who becomes a customer when their deal is won gets that person as last changed by. Renumbering the cards in a pipeline column doesn't count as a change to those cards.
- **S43. How the deployed app checks a token.** It accepts only tokens signed with ES256 or RS256, the key pairs that Supabase projects use, and checks the signature, expiry, audience and issuer. The public keys come from the project's published key set (`<SUPABASE_URL>/auth/v1/.well-known/jwks.json`), fetched the first time one is needed and kept for an hour, so a quiet start makes no request. If the key set can't be fetched, the request gets a 503 and the reason is logged. It isn't a 401, because the frontend ends the session on a 401 and a network blip must not sign anyone out. A project that signs with a shared secret instead isn't supported. Which kind the real project uses, and where its name is kept in the token, haven't been checked against it yet.

## 5.1 Functional

**Signing in and out**

- **FR38.** Signed out, every address shows the sign-in screen, and nothing else. After signing in, the app shows the page that was asked for.
- **FR39.** Every API route except the two in C19 refuses a request with no token, or an invalid or expired one, with a 401. The frontend answers a 401 by showing the sign-in screen. The user is always the one the token names.
- **FR41.** The top bar has a menu under the person's initials. It shows their name and email, the theme choice (FR36) and "Sign out". Signing out returns to the sign-in screen and clears everything the app had loaded, so the next person never sees the last one's data.

**Who added and changed what**

- **FR40.** Each organization, contact, deal and activity records who added it and who last changed it. Record pages show both, and every timeline entry shows who it's by (6.6).

## 6.2 Data model

**users**

| Field | Type | Rules                                                      |
| ----- | ---- | ---------------------------------------------------------- |
| id    | text | the person's Supabase user ID; primary key (not an integer) |
| email | text | required                                                   |
| name  | text | optional, the name on their Supabase account               |

A `users` row also has `created_at` and `updated_at`, like every table (`platform.md`).

**On organizations, contacts, deals and activities**

| Field      | Type     | Rules                                                                       |
| ---------- | -------- | --------------------------------------------------------------------------- |
| created_by | FK users | set once, when the record is added; null for sample data and older records |
| updated_by | FK users | set whenever the record is added or changed; null for the same records      |

## 6.3 Business rules

- **The author comes from the token.** `created_by` and `updated_by` are never read from a request body.
- **What counts as a change:** adding, editing, moving a deal to another stage or to another place in the same stage (both set `updated_by` and `updated_at`), marking a follow-up done, and the side effects in S41. A stage change entry is added by whoever moved the deal.
- **Never changed:** `created_by` stays as it was through every edit. A record that has no author gets one in `updated_by` on its first change, and keeps showing "Author not recorded" for who added it.
- **Display name:** the person's name, or their email if the name is empty.

## 6.4 API

| Method and path       | Purpose                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `GET /api/config`     | no token needed (C19): `{mode, supabase_url, supabase_publishable_key}`. `mode` is `local` (the other two are null) or `supabase` |
| `GET /api/me`         | the signed-in person and the team time zone: `{id, name, email, time_zone}`                       |
| `POST /api/local/sign-in` | local app only, no token needed, and not there at all in the deployed app (C18): `{email, password}` gives `{access_token}`, or a 401 "Wrong email or password" |

- Every record in a response has `created_by` and `updated_by`, each `{id, name}` with the display name, or null.
- The settings behind the sign-in are in `platform.md` (6.1).

## 6.6 Screens

**Sign-in screen**

- A full-page screen on the page color with one centered panel, 400px wide, using the usual panel shape. It follows the saved theme (FR36), so it can be dark.
- Inside: the Accountable mark in its Sea Green square, the title "Sign in", Email and Password fields, and a main button, "Sign in". Under it, in muted text: "Accounts are added by whoever runs your Accountable."
- Enter submits. While waiting, the button reads "Signing in" and can't be pressed again.
- A wrong email or password shows "Wrong email or password" in the error color above the button. If the sign-in service can't be reached, it shows "Can't reach the sign-in service. Check your connection." The same message shows when the app can't reach `/api/config` or `/api/me` on loading, and a saved session is kept, so reloading once the connection is back signs the person straight in. Empty fields are marked under the field: "Enter your email" and "Enter your password".
- Until the app knows whether someone is signed in, it shows the page color and nothing else, so a signed-in person doesn't see this screen flash by.

**User menu**

- A round button at the right of the top bar with the person's initials (S39), in the main button's colors. Its accessible name is their name.
- It opens a panel under it, right aligned. At the top, their name and, under it in muted text, their email. With no name, the email takes the name's place on the button and at the top of the panel, and isn't shown twice. Then "Theme" with Light, Dark and System, each with a Lucide icon (Sun, Moon, Monitor), and a check on the current one. Then a divider and "Sign out". The panel is a menu: the three themes are radio items and "Sign out" is a plain item.
- Escape, a click outside, or picking a theme closes it. Arrow keys move through the items.

**Who added and changed what**

- **Record pages:** under the details, "Added by Ada Lovelace, 23 Dec 2026" and, when the record has been changed, "Last changed by Grace Hopper, 24 Dec 2026". "Changed" means someone else made the last edit, or the record's `updated_at` differs from its `created_at`, so an edit by the same person in the same second as adding it shows nothing. For a record with no author the first line reads "Author not recorded", and the second line is left out until someone changes it.
- **Timeline entries:** the person's name sits before the date and time. An entry with no author shows no name.
