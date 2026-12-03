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

The GitHub monitor, technical log normalization, retention of technical
events, richer filtering and export are planned for subsequent stages.
