# Automation & Logs: stages 1–2 and FX handover

The existing scheduled CLI scripts record start, completion, bounded typed
metrics and duration in the existing admin_job_events table. No new tables,
credentials, HTTP endpoints or scheduler changes are required for telemetry.
A missing record is unknown, not success. A failed/partial/interrupted run is
distinct from an overdue run. Manual analytics batches cannot hide a missing
scheduled batch; recent provider reports are shown separately to owners.
The retention schedule is not presumed installed.

## FX cutover (two checks per day)

1. Merge reviewed changes and verify both the public static deployment guard
   and the isolated admin deployment. The static dry run and upload both
   exclude /data/boi-exchange-rates.json; the existing public PHP FX endpoint
   is not modified. The deployed JSON becomes server-managed.
2. In the private Hostinger shell, execute the newly deployed
   private-admin/bin/fx-refresh.php with /usr/bin/php. Confirm a successful
   official publication (or explicitly investigate a degraded fallback).
   Confirm the public JSON and its publication/check timestamps; CDN/browser
   caches may require a targeted refresh. Verify the new task record in
   Automation & Logs.
3. Add exactly one Hostinger Cron entry using server-clock 06:20 and 18:20
   (20 6,18 * * *) and the same private PHP script. Confirm the actual server
   timezone and verify a scheduled execution. Do not create a public HTTP
   trigger. No new GitHub credentials are needed.
4. Only after verification, remove the scheduled GitHub FX writer and retain
   read-only CI/diagnostic tests. This PR intentionally leaves the existing
   GitHub schedule in place during the handover. It does not claim the
   Hostinger Cron entry has been created or a live FX refresh has succeeded.
   Avoid an unnecessarily long overlap.

The FX script validates the official Bank of Israel USD/EUR publication,
checks source timestamps and numeric values, prevents regressing to older
data, and atomically replaces the existing public JSON under a private lock.
A verified canonical PHP mirror is a degraded fallback. Invalid/expired
responses and total outages leave the previous file untouched. The existing
seven-day validity policy remains unchanged. No public site rebuild is needed
for each subsequent FX update. The public JSON may be absent on a new
installation until the private script has first published it.

Technical event retention and technical-log export are planned for stage 5.


## Stage 3 — GitHub Actions monitoring

The existing private github_read_token retains repository-scoped Actions
read-only permission. No new credentials or public endpoint are required.
A two-minute private atomic cache reduces API traffic across dashboard and
Automation & Logs views; refreshes share a nonblocking lock. Failed refreshes
may display explicitly stale metadata for up to 24 hours; no token means no
cache is displayed. No raw GitHub logs, response bodies or secrets are stored.

The key-workflow list independently queries main validation, PHP validation,
static deployment, admin deployment and the temporary legacy FX workflow.
The recent-runs table filters up to 100 API results, with local dates, branch,
scope, trigger, status, text search and pagination. Workflow durations are
approximate, based on run_started_at and updated_at. Older runs remain linked
in GitHub rather than being represented as a complete local history.

A successful workflow can be an audit-only, dry-run, skipped or IndexNow-only
run. Confirmed deployment requires a successful actual upload (admin) or
verified deployed-commit marker (public website) in the exact run attempt.
Only the three latest successful candidates per deployment workflow are
checked. Missing evidence is shown as not verified, not as a failed upload.
Development/PR failures do not contribute to the dashboard main-workflow
failure count. The count is not a live website health check.

Actual GitHub API access in production still requires the existing configured
read token. The legacy FX workflow remains enabled until its Hostinger Cron
replacement has been verified. The user's chosen server schedule is
20 0,12 * * *.


## Stage 4 — structured technical incident journal

Application incidents use private-admin/technical-events/YYYY-MM-DD.json,
created lazily with restricted permissions. Each UTC day aggregates a closed
list of fault codes with first/last observation and occurrence count.
This file-based journal remains independent of MySQL during database
outages. Writes use an atomic replacement and nonblocking lock; monitoring
is best effort, so concurrent or storage-failed events can be missed.
Existing application behavior and error handling are preserved.

Instrumented events include administration/consent storage faults, audit
and task telemetry write faults, message archive and Brevo delivery faults,
manual SEO/reporting refresh failures, and failed GitHub metadata fetches.
The public quote handler must already use the existing private Ingestion
bridge; no changes to the public quote handler are required here.

Task and reporting incident history is read from existing recorded
execution data, separately from application incidents. Provider-specific
reporting failures are owner-only. Task and provider errors may describe
different layers of one incident and their counts must not be added as
unique incidents. No raw logs, customer fields, credentials, or exception
messages are shown. Unstructured old job details are retained in storage
but not displayed. The initial screen shows up to 100 daily incident groups
from 30 UTC calendar days, plus 200 recent structured task executions.
Application incidents are captured prospectively; no historical PHP log
import, no new cron job, no database schema change. History may be incomplete
and missing events do not prove health. Production permissions and live
capture still require verification. Retention, advanced filtering, details,
pagination and CSV export remain for stage 5.


## Stage 5 — history, export and retention

Technical incident and task history have independent search, date,
component, severity/result and source/mode filters, ordering and
25/50/100-row pagination. Defaults cover the last 30 UTC calendar days;
the maximum selectable range is 365 UTC calendar days. Times are displayed
in local time. Details are scoped to filtered, permitted records.
CSV exports use the same filters and role permissions, not the current
page only; spreadsheet formula-leading cells are neutralized. GitHub CSV
uses the recent snapshot (up to 100 runs) and explicitly labels staleness.
Task history is capped at 5,000 newest records in the selected date range;
incident task history has its existing 5,000-record cap. Partial history
is labeled. CSV export of partial history sets X-ITH-History-Partial.

The existing private retention.php maintenance command now also removes
valid daily private application journals older than 365 UTC calendar days,
routine structured task records older than 90 days, and significant
structured task records older than 365 days. It preserves the most recent
scheduled record and last scheduled success per task, as well as legacy
unstructured events, malformed files and unrelated files. No changes to
analytics, affiliate, audit trail, or GitHub history retention. No new
cron schedule is installed automatically. Actual periodic cleanup requires
the existing retention.php command to be scheduled and verified on Hostinger.

Stage 6 (approved separately): email notification settings, critical alerts,
daily summaries and recovery notifications via Brevo. Not implemented here.
