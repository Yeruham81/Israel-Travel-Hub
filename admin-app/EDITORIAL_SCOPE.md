# Admin content-management scope — approved architecture

Status: design contract. This document does not enable publishing.

## No Sanity and no page-builder features

Sanity has been removed from the project and is not part of the current plan.
GitHub remains the source of truth for React routes, components, layout,
site styling, shared templates and the full deployment process.

The /admin screen must never allow arbitrary JSX, HTML, JavaScript,
CSS, page layouts, route definitions, visual blocks or structural edits.
It is **not** a second content-management system.

## Permitted small data updates

Examples of fields eligible for a future controlled editor:
- Published prices or starting fares for identified services/routes
- Numeric surcharge values and explicitly curated price notes
- Displayed duration estimates, passenger or luggage limits
- Short operational notices, availability notes and contact details
- Site-wide configuration values whose names, type and safe bounds
  have been defined and reviewed in the source repository

Editable keys must be pre-approved in a GitHub-tracked registry, such as:
  public_key, label, data_type, locale, allowed_range, related_page, impact

A user cannot create arbitrary new keys, edit page markup, or change the
structure of a page simply by entering a new value.

## Required update flow

1. Show the **current published value**, source route, unit/currency and
   last update timestamp next to the form.
2. Validate allowed keys, type, unit, precision, maximum length and range
   server-side. A price cannot silently switch currency.
3. Save a **draft change** with who changed it, the previous value and
   the new value. Show the precise difference before approval.
4. Allow authorized owner/admin to approve and publish a change.
5. Prepare versioned, machine-validated data changes through the existing
   GitHub deployment pipeline (or an equivalent approved static-data build
   process), rather than directly rewriting React/CSS or Apache files.
6. Run the usual route/regression checks and deploy with an audit trail,
   a revision identifier and a rollback path.
7. Confirm the data is actually visible on the website after deployment;
   never report "published" merely because a draft was saved in MySQL.

Data changes need to preserve concurrent edits to unrelated guides and
cannot roll the entire static site back to an older commit.

**Current status:** No publish connector for these data fields exists in
the draft admin PR. Do not present the data editor as operational until
its allowlist, form, build integration and real-world validation are done.

## Incoming form requests

The admin inbox is a read-only archive of submitted communication and may
track *internal processing state* (new/read/replied externally/closed)
plus private notes. Replying always occurs in the business email account.

For each message, show:
- Receipt timestamp in Asia/Jerusalem with seconds
- Original request UUID and email delivery result
- Form category and originating page URL/title
- Sender's name/email and every field retained in the validated payload
- Text of the received email/request
- Internal status and notes, without a reply composer

Provide searches, type/status filters and pagination. Do not invent or
backfill historical requests that were never captured by the server.

The inbox must be written only by the trusted Hostinger PHP form handler,
after it validates the request and **Brevo confirms acceptance**. It must
not add a second browser-side form submission or alter existing email
delivery. On a database failure, the existing mail success/failure
semantics remain unchanged.

## Privacy, roles and operational boundaries

Access to message details requires authentication and a specific inbox
permission. Retain metadata needed for support without advertising the
inbox as an identity-verified consent ledger. Message retention and deletion
should be defined before collecting production traffic.

Technical monitoring, 301 and SEO controls are separate from the approved
small-value editor and continue to require reviewed workflows before they
can change the live website.
