# Israel Taxi & Travel — secure administration

Status: CODE IN FEATURE BRANCH ONLY. Not deployed to the live website.

The public website is statically generated using TanStack Start. The admin runs
as a separate PHP 8.2+ / MySQL app on Hostinger, with server-side authentication.
Its intended address is https://www.israel-taxi.com/admin/ (Apache redirects
/admin to /admin/ when the directory exists).

## Deployment layout

Public entrypoints copied into the real webroot:
  <domain>/public_html/admin/index.php
  <domain>/public_html/admin/consent.php
  <domain>/public_html/admin/assets/admin.css
  <domain>/public_html/admin/.htaccess

Private, non-public files:
  <domain>/private-admin/src/
  <domain>/private-admin/schema.sql
  <domain>/private-admin/bin/install.php
  <domain>/private-admin/config.php  (CREATE ON SERVER; NEVER IN GIT)

No private credentials or PHP code are included in the static Vite build.

## Module readiness

* Dashboard: responsive UI and actual MySQL summary counts.
* Login: server-side password hashing, throttling, session rotation, CSRF,
  secure cookies, logout and server-enforced role permissions.
* User management: owner creates admin/editor/viewer accounts, changes roles,
  disables accounts, resets passwords and invalidates old sessions.
* Incoming messages: monitoring-only archive, search, date/source/form filters,
  sorting, totals, 30-day statistics, filtered UTF-8 CSV export and permanent single/bulk deletion by owner/admin. The server-side
  recorder is CURRENTLY NOT CONNECTED to existing Hostinger PHP/Brevo service.
* Consent: event schema and same-origin POST endpoint, no plaintext IP logging.
  CURRENTLY NOT CONNECTED to the browser consent-saving flow.
* 301 rules: draft/approved registry with path validation, loop prevention,
  editing and authenticated JSON export. NOT LIVE APACHE RULES YET.
* SEO: editable per-page meta title, description, Open Graph, robots and
  draft/approved export. NOT APPLIED TO STATIC SITE HTML YET.
* Backups: read-only inventory of existing Hostinger deployment-backups
  directories. No create/restore/delete feature yet.
* Jobs: optional live GitHub Actions status using a private READ-ONLY API
  token; internal event list for later integrations.
* Audit: admin login/logout and management changes with timestamps.

These limitations are shown in the interface; it never invents operational data.

## Security controls

Passwords are stored only using PHP password_hash, not in GitHub.
All admin POST actions require session CSRF tokens.
Sessions are Secure, HttpOnly, SameSite=Strict and scoped to /admin/.
The admin requires HTTPS and sends noindex/no-store/security headers.
Owner access cannot be removed from the UI. Other users can be deactivated.
SEO and 301 approval is limited to owner/admin. User management is owner-only.
Prepared PDO queries prevent SQL injection. HTML output is escaped.
The consent endpoint limits payload size, validates Origin and boolean categories,
and rate-limits short-lived HMACs instead of saving source IP addresses.

## First-time Hostinger setup

1. Create a DEDICATED MySQL/MariaDB database and restricted database user.
2. Create a private config.php from private/config.example.php OUTSIDE public_html.
   Populate db_dsn, db_user, db_password and audit_hmac_secret. The HMAC secret
   must be 64 random hex characters. Do not share credentials in chat or GitHub.
3. The manual GitHub workflow named "Admin - Deploy isolated PHP dashboard to
   Hostinger" can upload the code after PR review and owner authorization.
   Its default mode is audit-only / no-write. Hostinger freeze controls apply.
4. Over SSH, execute:
   php /home/<user>/domains/<domain>/private-admin/bin/install.php
   and privately type the initial owner username and a unique 14+ character
   password. No default credentials exist.
5. Open /admin/ over HTTPS. Verify login, logout, errors, role restrictions,
   session expiry and the website's existing PHP endpoints.

This is the correct first-time server setup, not a step already completed.

## Connecting contact messages

The existing public forms POST to the verified Hostinger PHP quote endpoint,
which sends via Brevo. That PHP endpoint is not currently checked into this
repository. Do not add a duplicate client POST or interfere with acceptance.

After validation and rate limiting, the reviewed quote bridge calls
send_with_enquiry_archive in private Ingestion.php inside the existing file
ledger lock. It records the message before calling Brevo and updates the
technical delivery outcome afterward. Storage failures must not interrupt
or repeat existing email delivery. No new client request is introduced.
The bridge patch is staged at quote-bridge/quote.php.patch and is NOT
applied by ordinary admin or static deployment. See quote-bridge/README.md.
Historical emails are not auto-imported.

## Connecting consent choices

The public consent endpoint is /admin/consent.php. It accepts same-origin
application/json POST containing eventId (UUID), policyVersion, sourcePath
and four boolean flags: analytics, external, marketing, advertising.
It returns HTTP 202 only after storage. It does not require visitor login.

The cookie-consent client supports an explicit opt-in build variable
VITE_CONSENT_LEDGER_ENABLED=true. It is OFF by default, so no extra network
request is made until the admin server, privacy notice and receipt retention
are ready. Logging is asynchronous and never blocks a visitor's choice.

The private maintenance command is:
  php /home/<user>/domains/<domain>/private-admin/bin/retention.php
Configure a scheduled Hostinger cron task before enabling receipt collection.
It deletes consent receipts older than 365 days and authentication/rate-limit
fingerprints older than one day.

The current cookie-consent client is NOT POSTING BY DEFAULT to it. First update the
privacy policy to disclose this security/privacy log, decide retention, and
then connect saveCookieConsent to the endpoint. Avoid claiming identity-level
proof of consent from anonymous category events.

## SEO and 301 publication

Admin changes are PROPOSALS in MySQL. Download approved changes from
/admin/?export=seo or /admin/?export=redirects. A reviewed GitHub build/deploy
integration must apply those approved rules to the static meta tags or Apache
redirects, with route and loop tests. Admin PHP must not directly rewrite the
production .htaccess or generated page HTML.

## Job monitoring and backups

To enable live workflow status, add github_read_token to the PRIVATE server
config. Use a fine-grained GitHub token with Actions READ ONLY permission
for the specific private Yeruham81/Israel-Travel-Hub repository.
No GitHub token or request payload is sent to the browser.

Deployment backup folders are read from the private deployment-backups
directory beside public_html. A directory's presence does not imply a
restore test was successful. Creation and restoration must be implemented
separately with explicit safeguards and storage limits.

## Acceptance criteria before production use

- PHP lint, role validation and disposable MySQL integration CI all pass.
- Correct document root and Apache DirectoryIndex support verified.
- Admin config remains outside public_html and excluded from git.
- Owner account is bootstrapped privately; no hard-coded credentials.
- Unauthorized user, CSRF and HTTP login attempts are rejected.
- Existing site public routes, SEO, forms, CSS and APIs are unchanged.
- Real inbox receipt is verified only after server-side Brevo success.
- Consent-policy disclosure is updated before browser-side collection.
- GitHub runs and backup inventory are validated independently.
- Live SEO/301 publication is enabled only through a reviewed workflow.

This repository change provides the secure foundation and working management
screens, not yet every production data integration.

## Confirmed editorial boundaries (December 2026)

Sanity is no longer part of the site plan. Do not reintroduce it or create a
page-builder in /admin. GitHub continues to own routes, design, templates and
full-page changes. The admin may eventually edit only carefully allowlisted,
typed and audited data values (for example, service prices). The data-editing
publisher is **not implemented yet**. See `EDITORIAL_SCOPE.md` for requirements.

The incoming-messages module is a searchable, paginated archive with
Asia/Jerusalem receipt times, form type, source URL/title and all fields
recorded with the request. It has no notes or processing status controls;
owner/admin may permanently delete messages. **It does not send replies**. The business email account
remains the exclusive channel for responding to customers. Messages are visible
only after the existing trusted form PHP endpoint is connected to this
supplemental database. Historic email content is not automatically imported.

## Narrow fare editor (pilot)

The `Starting fares` menu provides a closed, typed registry for the 11
Ben Gurion Airport private-transfer starting prices already published in
`src/data/transport-basics.ts`. It displays source values and accepts draft
whole-NIS proposals only within ₪100–₪15,000. Editing a draft never changes
React, layout, other prices, public HTML, or the email handler.

Owner/admin can approve a version-checked draft. The authenticated
`/admin/?export=pricing` endpoint downloads a reviewed JSON change set.
This **does not publish** to Hostinger. The GitHub validation and static build
connection is needed before an approved fare can become live. Regulated
meter tariffs are deliberately not editable through this panel.

## Fare changes: reviewed source-only publication

The Starting fares screen edits only eleven allowlisted Ben Gurion private
transfer starting amounts (ILS, per vehicle) in a private MySQL draft register.
It never modifies regulated taxi meter formulas or arbitrary site content.
Editors may propose a change; only owner/admin may approve and export it.

To prepare a **reviewed GitHub data change**:

1. Open `/admin/?page=pricing`, save a new amount and approve it.
2. Download `/admin/?export=pricing` (approved JSON only).
3. In a **fresh branch based on current main**, execute:
   `node scripts/admin/apply-approved-fares.mjs /path/to/export.json`
   to check the proposed amounts without changing any files.
4. Execute the same command with `--apply` in that branch. It patches ONLY
   the existing numeric values in `src/data/transport-basics.ts` and the
   admin allowlist `admin-app/private/src/PriceRegistry.php`.
5. Review `git diff`, run tests and open a reviewed GitHub pull request.
   **Only merging and deploying the verified PR updates the public site.**

The validator rejects changes to route IDs, price basis/currency, noninteger
amounts, missing or stale baseline amounts, unexpected fields and duplicate
route records. The existing GitHub CI enforces registry consistency.

This workflow deliberately does not place a GitHub write token in the admin
application, and it does not claim that saving or approval is equivalent to
publication. A later dedicated, authenticated bridge can automate steps 3–5
after the security and rollback model is reviewed. No Sanity integration exists.
