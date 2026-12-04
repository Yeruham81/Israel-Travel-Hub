# Automation & Logs: stages 1–2 and FX handover

The existing scheduled CLI scripts record start, completion, bounded typed
metrics and duration in the existing admin_job_events table. No new tables,
credentials, HTTP endpoints or scheduler changes are required for telemetry.
A missing record is unknown, not success. A failed/partial/interrupted run is
distinct from an overdue run. Manual analytics batches cannot hide a missing
scheduled batch; recent provider reports are shown separately to owners.
The owner has now confirmed a daily retention Cron configuration; execution remains independently verified from telemetry.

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

Stage 6: email notification settings, critical alerts, daily summaries and recovery notifications via Brevo. See below.


## Stage 6a — notification engine (not active)

The notification engine is a private library only. It does not install a
Cron task, change existing quote delivery, register a web action or send
any real mail during CI. Later stages must provide persisted owner settings,
a test-email action and an explicit activation, then install the private
scheduled runner. A recipient is never inferred from an owner account.

Critical observations: direct MySQL connectivity probe, failed or overdue
scheduled tasks (including retention now configured daily), missing task
completion after grace, selected new application faults, and failed
main-branch deployment workflows. Ordinary partial synchronization,
API rate limits and development/PR failures are not immediate alerts.
A task with no recorded run is unknown until the expected interval plus
grace has elapsed after activation. A failed deployment workflow is not
proof that the website is down; it may be a failed dry-run or audit.
The currently configured FX schedule and legacy GitHub writer are unchanged.

Application journal events are point-in-time observations from the latest
two UTC calendar dates after activation. No historical backlog is replayed
and silence does not prove recovery. Persistent incidents may repeat at
the configured interval (default six hours); new point-in-time events are
eligible again after that interval. Database recovery requires a successful
probe; task recovery requires a successful fresh scheduled completion;
GitHub deployment recovery requires current evidence of actual upload.
Missing, stale or unavailable evidence never resolves an active incident.

Deduplication state lives in private-admin/notification-state.json with
0600 permissions, a nonblocking private lock and atomic replacements.
The engine persists a pending delivery reservation before making any
network call. Definite rejection may retry after 15 minutes; uncertain
acceptance uses the full repeat interval. This reduces duplicate mail
but is not an exactly-once delivery guarantee. Invalid/corrupt state
blocks sending instead of silently resetting history. No customer
information, tokens, recipient addresses or raw provider responses are
stored in this state. A single message can batch multiple incidents.

Transport uses the fixed Brevo transactional endpoint with TLS validation,
bounded timeouts and bounded response body. A 201 response with message ID
is provider acceptance, not inbox receipt. The private admin config can
reuse the existing valid Brevo key and a verified sender via
notification_brevo_api_key and notification_sender_email. No production
credentials are copied or required in CI. Credentials stay server-side.
If Brevo is unavailable, email alerts through Brevo cannot be guaranteed.
The engine retains delivery result categories for subsequent attempts;
a separate provider is not configured.

Stage 6b adds the owner-only configuration, test mail, daily report library and delivery history. Stage 6c integrates the private CLI runner; actual Cron configuration and live activation remain operator steps after deployment. No scheduled sending is enabled by merging this change.


## Stage 6b — notification settings and daily report

Automation & Logs includes an owner-only Notification settings panel.
Save a recipient first, request a test email, then confirm actual inbox
receipt and explicitly enable automatic notifications. Brevo acceptance
is not treated as receipt. Changing the address or requesting a new test
disables automatic notifications and requires confirmation again. Test
attempts are rate-limited to once every five minutes. A revision check
rejects stale forms, and existing POST CSRF and owner authorization
checks apply. Audit entries contain action labels, not recipient details.
No automatic recipient is selected.

Settings are stored privately in notification-settings.json (0600),
and the shared notification-control.lock serializes settings changes,
test sends, and the future runner. Do not invoke scheduled delivery
without acquiring the control lock and reloading current settings.
Credentials stay in private config.php and are never shown by the UI.

Daily reports default to 08:00 Asia/Jerusalem (including daylight saving)
and are skipped if there are no reported incidents or warnings.
The daily library reports groups observed within the preceding 24 hours
and current task/provider/workflow status, with unknown sources flagged.
UTC daily aggregate counts crossing the 24-hour boundary may include
earlier events; these counts are identified, not presented as exact
rolling-window totals. A healthy workflow alone is not a confirmed upload.
The first eligible scheduled tick after the chosen local time evaluates
the report. A skipped, accepted, pending or uncertain result prevents
another report on that local date. Definitive rejection may retry after
15 minutes. There is no historical report catch-up.

Private notification-history.json records type, attempt time, result
and item count, without message bodies, recipients or provider IDs.
The panel shows the latest 25 attempts; at most 200 attempts are retained
and entries older than 365 days are pruned when a new attempt is reserved.
The history is reserved before sending and may remain pending if the
process is interrupted. Test and daily report functions are wired to
the history library. Stage 6c must connect the critical/recovery engine
to this history, run it with current settings under the control lock,
install the Cron job, and verify real test receipt and scheduled behavior.
The existing FX GitHub schedule remains unchanged until Hostinger
execution is verified. No new scheduled email is sent by this PR.


## Stage 6c — private notification scheduler and activation

The private CLI entrypoint is private-admin/bin/notification-check.php.
Only CLI invocation is allowed. It accepts no argument for a scheduled
check, --check for a read-only configuration/heartbeat diagnostic (no mail
or state mutation), and --manual for an explicit manual check that may
send if enabled but cannot establish or replace scheduled-run evidence.

The runner acquires notification-control.lock, reloads the validated
settings, and refuses automatic delivery unless the owner has explicitly
enabled notifications after confirming receipt of a test. The critical
and daily engines share the existing private history reservation and
transport. Critical batches containing any alerts are recorded as Alert
(and may include recoveries); recovery-only batches are recorded as
Recovery. Daily and test sends are separately recorded. No public HTTP
scheduler, new database table, or change to inquiry delivery.

The private notification-runner.json heartbeat records the last
scheduled check, its result, the last successful scheduled check, and the
latest manual/scheduled result, without recipient or credentials. It is
atomically replaced rather than adding 288 database events per day.
A manual run does not replace scheduled evidence. The owner-only panel
shows unknown if no scheduled check is recorded, warning if the last
scheduled check is older than 15 minutes, and warning/failed for execution
issues. A successful check does not prove inbox delivery. The notification
history retains delivery failures independently of subsequent idle checks.
The scheduler cannot alert on its own total outage; independent hosting
monitoring would be needed for that. A Brevo outage cannot be reliably
reported through Brevo. The engine does not recursively alert on itself.

### Hostinger activation checklist

1. Verify CI, merge reviewed PR into main and deploy the isolated PHP admin.
   Verify notification-check.php exists under the private-admin/bin directory.
2. Privately edit the existing private-admin/config.php: set
   notification_brevo_api_key to an authorized Brevo API key (the existing
   key can be reused) and notification_sender_email to a Brevo-verified
   sender. Never paste credentials into GitHub, chat or public files.
3. Run /usr/bin/php /home/u344762199/domains/israel-taxi.com/private-admin/bin/notification-check.php --check
   and confirm settings=disabled and transport=configured. Scheduler
   may be unknown until an actual Cron run.
4. In Automation & Logs > Notification settings, save a recipient,
   click Send test email, verify actual receipt and confirm receipt.
   Leave automatic notifications disabled until ready to activate.
5. Create a Hostinger Cron with expression */5 * * * * and command
   /usr/bin/php /home/u344762199/domains/israel-taxi.com/private-admin/bin/notification-check.php
   (no --check or --manual flag). Verify that an automatic disabled
   check appears in the scheduler panel. Do not add duplicate Cron jobs.
6. Enable automatic notifications in the panel; verify the next actual
   scheduled check and delivery history. Do not deliberately disrupt
   production services to simulate incidents; the CI fixtures simulate
   faults and recoveries using a mock mail transport. Confirm real daily
   report behavior at the selected local time, noting issue-only reports
   are skipped on healthy days. Disable via the owner settings if needed.

Cron installation, production credentials, actual email receipt and live
scheduled execution are not verified by CI or by this PR. The legacy FX
GitHub writer is unchanged pending verified Hostinger FX execution.

## Task-completion database connection

Long scheduled CLI tasks may outlive a short MySQL session idle timeout.
Task completion now uses an independent, nonpersistent connection with the
same PDO options and UTC session timezone as the shared connection. It checks
that exactly one matching running record was updated. It neither reconnects
an application transaction nor retries the actual task. Telemetry failures
remain best effort and do not change the task outcome or exit status.
Historical interrupted records are not rewritten. A genuine new scheduled
completion is required to resolve an active missing-completion alert.
The MySQL integration test expires the original connection on a CI-only
database, verifies the disconnect and checks all supported terminal outcomes.
No changes to Cron, server timeouts, index collection or database schema.
