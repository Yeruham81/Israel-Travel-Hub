# Private analytics ingestion — stage 1

This is a CLI-only, read-only Google integration; there is no analytics UI,
cron job, public endpoint, Bing or affiliate collector in this stage. The
existing 11 admin tables, public routes and form delivery are unchanged.

After separately approved admin deployment and a verified private database
backup, run over SSH (never in the public webroot):

    cd ~/domains/EXAMPLE/private-admin
    php bin/analytics-install.php
    php bin/analytics-sync.php ga4 2026-12-01 GA4_PROPERTY_ID
    php bin/analytics-sync.php gsc 2026-12-01 sc-domain:EXAMPLE

Use the existing private google-analytics-service-account.json with
read-only access to the two properties. File stays outside public_html and
Git, preferably mode 600 with private directory mode 700. No API secrets
are passed in command arguments, returned to the browser or stored in DB.
Requires PHP CLI cURL, OpenSSL, PDO MySQL, working HTTPS and DB permissions.
The migration creates two tables and is safe to repeat; it does not touch
accounts. Provider requests are HTTPS POST read-only queries, not mutations.

One daily report per provider/property/date. Dates before 2026-12-01 are
rejected. Run timestamps are UTC. GA4 source dates follow its property
timezone (recorded from metadata, or provider-defined if absent); Search
Console web search dates follow America/Los_Angeles. Future UI should
display collected-at in Asia/Jerusalem and label source day boundaries.
Do not silently relabel Pacific daily totals as Israel-day data.
All values should be treated as provisional until a later refresh policy.
An empty response is not zero; a failed or empty refresh cannot erase a
previous valid result. Daily active users are NOT additive across dates.
GSC CTR and average position must not be averaged unweighted.
GSC report is web search only, not an AI citation report.

The CI uses a disposable MySQL and mock provider response only. The first
live sync must run on Hostinger after approval. No cron is installed yet.
Later stages: Bing, Travelpayouts Statistics project scope, Finance separate
account scope, Awin publisher reporting, refresh scheduler/monitoring,
owner-authorized UI, range-specific aggregation, AI referral vs citation
separation and retention. Do not infer AI citations from referral traffic.

Google API references:
- https://developers.google.com/identity/protocols/oauth2/service-account
- https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport
- https://developers.google.com/webmaster-tools/v1/searchanalytics/query
