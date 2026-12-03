# Fares — direct publication of airport transfer prices

## Operating model

The visible module name is Fares; its existing URL is /admin/?page=pricing.
The eleven existing starting amounts are unchanged by this implementation.
Owner/admin can save one row or all changed rows directly, without approvals
or drafts. Editors are read-only; viewers have no access. The server requires
authentication, CSRF, the allowed role, valid whole-NIS amounts (100–15000),
a current verified deployment and a matching baseline.

The single source of amounts is admin-app/private/src/airport-fares.json.
The public build reads it through src/data/transport-basics.ts and registry.ts.
PHP reads the verified private deployed snapshot for editing, and the bundled
registry is only a clearly labeled reference fallback when verification is
unavailable. No changes are written to public_html by the admin application.

## Verified consumers

- Airport transfers hub: eleven destination prices.
- Four dedicated service pages: Tel Aviv, Jerusalem, Haifa and Ein Bokek.
- Four journey guides: the private transfer in the comparison tables.
- USD/EUR equivalents use the same ILS input.

All 120 sitemap pages and the standalone 404 were scanned in the initial
audit. Nineteen registered displays were identified across nine pages.
The additional ₪630 value in the airport taxi guide is an independently
calculated meter-fare estimate, not the Caesarea private transfer fare.
Public transit fares, regulated taxi estimates, Shabbat estimates, tours
and other providers' prices remain independent.

## Publication and verification

FarePublish.php uses the existing private github_seo_write_token and the
shared SEO publication lock. The exact deployed MAIN parent must still
match the source; only the canonical numeric JSON may change. The Git ref
update is never forced. Normal MAIN validation and automatic static
deployment follow. A commit is not proof of publication.

The static deployment compares SHA-256 hashes of the nine fare-related
HTML files on the Hostinger origin and records a private fare snapshot
(commit, amounts, verification time) before recording the existing deployed
commit marker. Missing/mismatched markers disable saving. Dry runs and
IndexNow-only runs do not record publication. A fresh static deployment and
separate approved admin deployment are required before activation.

## Static audit and regression

Nonvisual data-airport-fare markers identify actual displayed amounts.
Every static verification checks the complete sitemap export and the 404,
visible ILS amounts and foreign-currency input bases. Unexpected marked
pages fail validation until the inventory and deployment checks are updated.
Coincident unmarked values are review candidates, not evidence that they
represent the same service.

PR and manual validation also use eleven temporary unique test amounts in
an isolated checkout, rerun functional tests and build the entire site.
The comparison requires that all registered displays reflect the temporary
amounts and monetary text outside markers, metadata and JSON-LD price fields
stay unchanged. Test amounts are restored on exit; test exports are removed
and never deployed. Production pushes do not perform the additional build.

## Update history and monitoring

Each confirmed source save produces a fare_saved audit event per changed
destination with old/new amounts, actor, time and commit. Failed or
unconfirmed attempts are recorded separately. The panel shows the latest
save and the currently verified origin amount. Missing last-update metadata
is reported; recording the audit after the external commit is best effort.

Only fresh exact-commit MAIN push validation evidence is used to attribute
validation failures to a fare change. A newer attempt supersedes an earlier
one. A change without verified origin evidence after 30 minutes is overdue,
not necessarily a failed upload. A later differing verified value is shown
as different rather than assumed to be pending. The existing GitHub Actions
read token enables workflow attribution. The bounded recent history can
omit older runs; unavailable evidence is not a confirmed failure.

Automation & Logs and the existing daily report include publication status.
Unconfirmed GitHub requests enter the sanitized technical incident journal
and are eligible for existing critical notifications. No new cron, database
table, credentials or public endpoint is introduced.

## Retirement and activation

Legacy draft/approval/export mutation functions and manual export scripts
are removed. The old web endpoints reject writes or redirect to Fares.
The existing admin_fare_changes table and historical audit entries remain
untouched for compatibility and historical retention. The standalone
fare-registry.mjs parser is read-only and validates the canonical JSON.

After successful validation and authorized merge, verify the static
deployment (including nine origin hashes and private snapshot), then run
the existing approved admin deployment workflow. Check all eleven amounts,
role permissions and the save status in the authenticated live panel.
A real admin-initiated fare change has not yet been tested. Do not infer it from offline CI. No production price should be changed solely for testing without authorization.

## Public verification and live feedback

Each real static deployment checks the nine public URLs with normal HTTPS
GET requests (no cache busting, no purge) and verifies all registered
visible ILS amounts and currency bases with the same HTML checker used
in CI. Failed pages are retried up to three attempts. A public failure
is recorded in the private snapshot and surfaced in Automation & Logs;
it does not erase successful origin verification or block the SEO marker.
Only a snapshot with positive public evidence is labeled Published.
Legacy origin-only snapshots remain unverified publicly.

During upload a private exact-target marker identifies Deploying without
guessing from the workflow_run head SHA. The panel shows saved and
verified amounts separately and the latest public verification time.
Pending panels refresh every 15 seconds, overdue panels every 60 seconds,
only while visible, using authenticated same-origin GETs to the existing
admin page. Existing GitHub monitoring has a 120-second provider cache.
Terminal results stop polling; manual refresh remains available.
Editing is temporarily unavailable during pending/overdue publication;
the client also guards against replacing unsaved input. No additional
credentials, public endpoint or cache configuration are needed.
