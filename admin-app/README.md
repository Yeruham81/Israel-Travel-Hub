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

Stages 1 and 2 prepare the ledger and the explicit-choice browser client.
Neither enables visitor collection by default. The public endpoint /admin/consent.php accepts POST only,
returns no cookies and no cached response, and fails closed unless the
private config.php explicitly sets consent_ledger_enabled to boolean true.
The default canonical origin is https://www.israel-taxi.com; the optional
consent_origin config value must match the actual HTTPS site exactly.

The versioned JSON contract (policyVersion 2026-12-v1) requires a random
UUIDv4 eventId, four strict booleans in categories (analytics, external,
marketing, advertising), action (accept_all, essential_only, custom),
eventType (initial, renewal, change, withdrawal), revokedMask (integer 0–15),
and optional sourcePath. The mask bits are analytics=1, external=2,
marketing=4, advertising=8. For a withdrawal, the mask must be nonzero and
must not overlap granted categories; for other event types it is zero.
Action records the explicit button, independently of the resulting choices.
Events record the browser's reported action, not authenticated identity.
Source paths are retained only if listed in the deployed public sitemap;
unknown routes are omitted. Query strings, fragments and identifiers are
not accepted. The server assigns the timestamp in UTC.

HTTP 202 acknowledges a stored event or identical retry; 409 means an
existing ID has different substantive choice fields; 429 means the
bounded rate limit has been reached. The source context is not updated
on retry. Rate limiting uses a separate scoped HMAC of REMOTE_ADDR with
30 requests per five minutes, serialized per source; no forwarded headers
are trusted. Verify that Hostinger provides a suitable REMOTE_ADDR behind
its CDN before enabling collection. A shared edge address could cause
overly broad throttling. Neither the IP nor the hash is stored in the
consent event table. This is not a cryptographic proof of individual
consent or protection against all automated submissions.

The admin deployment runs the additive migrate-consent-ledger.php
migration before uploading new PHP code. Existing rows retain NULL
action/type/revocation metadata; nothing is inferred retrospectively.
Fresh installs use the updated schema. The separate rate-limit table has
a retention-date index for cleanup. The private maintenance command is:

  php /home/<user>/domains/<domain>/private-admin/bin/retention.php

It deletes consent receipts older than 365 days and abuse/authentication
fingerprints older than one day. Verify the daily Hostinger cron schedule
and successful executions before enabling collection.

Stage 2 connects the banner's Accept all, Accept essential and Save
preferences actions only. It saves locally first, then reports without
waiting for the server. Mounting, navigation, storage events, opening or
cancelling settings, and automatic expiry never generate receipts.
An explicit save after expiry or an unchanged explicit save is a renewal;
a change that removes any previously active category is a withdrawal.
No new browser identifier or persistent retry queue is created. At most
one transient-failure retry uses the same random UUID and payload; requests
omit cookies and use an origin-only referrer. The privacy notice discloses
the ledger and its retention. Existing preferences remain valid until
their original expiry or an explicit change.

Activation remains a separate operational step:
1. Deploy the updated admin and verify the migration and daily retention.
2. Verify CDN source-address handling and the same-origin POST contract.
3. Enable the private boolean consent_ledger_enabled on Hostinger.
4. Set the GitHub repository variable HOSTINGER_CONSENT_LEDGER_ENABLED=true
   and publish the static production build after its privacy notice is ready.
   The client requires this flag, the canonical production origin, and
   indexability. Preview builds cannot report.
5. Verify the first genuine receipts and monitor storage failures; do not
   generate historical or production test events.

Either flag can disable collection (the server flag immediately; the
build flag upon deployment). No change to GA4, ad settings, browser
consent lifetime, or CDN is included.

### Consent statistics (stage 3)

The authenticated Cookie consent page reads the ledger directly for the
selected inclusive Israel-calendar date range (default last 30 days;
presets today, yesterday, 7, 30, 90, 365 days or custom up to 365 days).
Queries use explicit UTC half-open day boundaries, including DST changes.
The previous period is the immediately preceding equal number of calendar
days. Comparisons do not establish complete coverage, and today is partial.

Recorded choices are event counts, not visitors. Button-action rates use
only classified receipts; legacy unknown-action rows are explicitly
identified and excluded from that denominator. Category rates use all
recorded category flags. Empty denominators display unavailable, not 0%.
Withdrawal events and per-category revocations are counted separately.
Daily charts and exact totals use the same filtered data, with chart gaps
where there are no classified receipts. The consent log uses the selected dates.
No provider integration or collection flag is changed.

### Consent log (stage 4)

The read-only log shares the dashboard's Israel-calendar date range.
Its additional filters (explicit button, event type, category and
decision, exact policy version, partial public source path) affect the
table and CSV only, not the dashboard metrics. Results are sorted by
timestamp and internal row ID, newest or oldest first, with 25/50/100
rows per page. Legacy source paths are withheld because they predate
the sitemap restriction; unknown action and event metadata are not
inferred. Internal event IDs are not displayed or exported.

Existing consent viewing permissions are unchanged. Only owners and
administrators may export; the controller enforces authentication,
the password-change gate, role permissions and strict filter validation.
CSV includes every matching row up to 10,000; larger requests must
narrow the filter rather than receive a silently truncated file.
Exports use spreadsheet-safe cells, private no-store headers, Israel
local timestamps and an audit record containing the exported row count.
No edit or deletion action is provided.

### Consent integration status and policy (stage 5)

The read-only health panel separates the private server flag from the
browser reporting flag recorded by a successful static deployment.
The private consent-build-snapshot.json is matched to the exact
seo-published-commit marker; missing, mismatched or interrupted
deployment evidence is unknown, not a positive health result.
The build snapshot is origin/deployment configuration evidence, not
proof that the CDN serves that version or that a receipt was delivered.

The panel checks the required database columns and both retention
thresholds without creating or changing events. It reports the last
recorded consent, best-effort consent_storage incidents over 30 UTC
calendar dates, the latest scheduled retention run and last recorded
success using the existing automation journal. A missing journal is
not proof of healthy operation. Daily cron remains an expectation
until verified on Hostinger.

An owner or administrator may explicitly check the fixed canonical
HTTPS consent endpoint with an unauthenticated GET. The bounded
probe expects HTTP 405, Allow: POST, JSON, no-store and no cookie
creation. It never sends a consent receipt, follows redirects, uses
credentials or accepts a caller-selected host. The result is shown
for that view only; it does not prove that POST storage works.
Browser audit results are taken from the existing private GitHub
monitoring cache only for the exact deployed main commit; pull request
or unrelated revision results cannot verify the live version. A missing
or expired cache is unknown. Refresh Automation & logs for monitoring
data. CI source tests are distinct from a live third-party audit.

The policy panel displays current-code schema and lifetime, server and
deployed browser receipt versions, retention rules and the configured
service categories. It is informational; no provider settings, consent
choices or activation flags can be edited there.

### Final validation and activation (stage 6)

The browser workflow also runs for MAIN pushes, so the monitoring panel
can match its result to the deployed source revision. In addition to
the existing consent UI and provider-gating audit, it compiles the
actual receipt client with production flags and tests it in Chromium
using intercepted, synthetic HTTPS documents and responses. All
requests in this test are intercepted or aborted; no live service or
visitor ledger receives test events. It checks Origin, cookie omission,
source-path privacy, refusal without analytics consent, stable retry
identity, withdrawal and preview gating.

Deployment and activation are separate. Keep both collection flags
disabled for the initial deployment. After MAIN validation and the
static deployment, deploy the private PHP admin using the approved
admin deployment workflow, verify the additive migration, check
Integration status, and verify the daily retention cron and CDN
client-address handling on Hostinger. Check the deployed privacy
notice and public GET endpoint. The GET probe cannot validate actual
storage. Only after these prerequisites are confirmed, enable the
private flag and then the repository build variable as described
above. Verify the first genuine receipts without seeding production
data. If collection must stop, disable the private flag immediately.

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

## Fares — direct publication

Open the Fares module at `/admin/?page=pricing`. Owner/admin can change a
whole-NIS starting fare (100–15000) for any of the eleven airport transfer
destinations and save one row or all changed rows. Editors have read-only
access; viewers have no access. There is no draft or approval step.

The private GitHub publishing token already used for SEO
(`github_seo_write_token`, repository Contents read/write) submits only the
canonical `admin-app/private/src/airport-fares.json` to MAIN. Publication
requires a matching verified origin snapshot and a non-force ref update.
The normal MAIN validation and automatic Hostinger deployment follow.
Saving is not evidence of publication. The Fares panel refreshes its pending status automatically and separates the saved amount from the verified amount. Published requires a successful check of the normal public HTML responses for all nine fare pages, including the visible ILS amounts and currency inputs. The existing Actions read token enables exact validation-run attribution. Automation & Logs and the daily report show publication issues. No CDN purge is performed.

Before first use, deploy the current static site so the nine fare-related
HTML files can be verified and the private snapshot recorded. Deploy the
admin application separately via its approved workflow. If either is
missing, no changes can be submitted from the editor. Verify the current
amounts and token configuration before the first actual price update.
No new credentials, cron or database migration are necessary. Old
proposal records and audit history are retained but no longer editable.
Regulated taxi tariffs and other service prices remain independent.

See [FARES.md](FARES.md) for implementation and validation details.
