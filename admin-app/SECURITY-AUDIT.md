# Hostinger security monitoring

The operational policy is deliberately lightweight: detect meaningful security
or availability problems, do not block legitimate administration, do not
automatically repair files, and do not require manual hash maintenance.

## Read-only production check

Run from the private admin directory:
```sh
cd ~/domains/israel-taxi.com/private-admin
php bin/security-audit.php --check
```

The report includes fixed check IDs, counts, UTC time and
pass/info/warning/fail/unknown. A nonzero exit is a warning, failure or
incomplete observation. No secrets, file contents, raw paths, account
identifiers or SQL results are printed.

- A single public filesystem traversal (150,000 entries / 25 seconds) checks
  required files, sensitive names, world-writable entries, symlinks, special
  entries and unexpected PHP-like filenames. It does not follow symlinks or
  hash file contents. An incomplete scan cannot pass.
- The public PHP allowlist consists of seven exact paths: admin/index.php,
  admin/consent.php, api/quote-request/index.php, api/exchange-rates/index.php,
  api/_internal/shared.php, api/_internal/quote.php, api/_internal/fx.php.
  Names are checked case-insensitively for PHP-like extensions, including
  double extensions, but the allowlist is exact and case-sensitive. If a new
  legitimate public PHP entrypoint is introduced, update the list in
  SecurityAudit.php with its reviewed code change. The list cannot detect
  malicious modifications to an already-known file or every possible
  server-specific executable extension.
- Private configuration/storage permissions, PHP CLI version/extensions,
  read-only database connection, recorded authentication events (initial
  warning threshold 30/day), CLI allow_url_include, database global grants
  and local_infile remain checked. CLI results are not web SAPI patch
  evidence; database grants are not a complete effective-privilege audit.
- Fixed anonymous GET probes check canonical homepage, quote API, admin
  login page and HTTP-to-HTTPS redirect. TLS peer and hostname verification
  are mandatory; no redirects followed, no cookies sent, bodies discarded.
  Admin GET may create an ordinary anonymous session. Each request has a
  12-second timeout and bounded response/header sizes. Existing header,
  HSTS, CSP, noindex, session cookie and cache policies are checked. Certificate
  lifetime below 14 days warns where observable.

## Deployment verification stays independent

Existing static and admin GitHub deployment workflows still verify SHA-256
against their reviewed release inputs and install private deployment
manifests after successful checks. This is automatic deployment-time
verification, not a prerequisite for operational monitoring. The old PHP
integrity scanner is no longer invoked by the production audit; there is
no need to initialize a legacy manifest, maintain live hashes, clear pending
deployment manifests to enable monitoring, or change the Redirects screen.
Do not schedule the obsolete integrity scanner. GitHub dependency and
external published-header audits remain unchanged. Existing backup integrity
checks remain authoritative. No new services or credentials.

## Monitoring and manual requests

The Security Audit panel in Automation & Logs shows the latest validated
per-check result, observation time and summary counts. A pre-simplification
snapshot is superseded and cannot establish current health. Existing task
execution summaries and retention remain unchanged. Execution success means
the report was saved, not that every check passed. Failed controls use the
existing notification incident engine, warnings/unknowns appear in the daily
report, and stale or incomplete observations cannot clear an active incident.

After merging and deploying the reviewed admin code, run --check on Hostinger
and review actual results before activation. The private CLI supports
--enable, --disable and --tick. Configure one tick Cron every five minutes
only at activation; idle ticks do no network or filesystem scan. At most
one scheduled full scan per UTC day after 05:00 UTC; an explicit owner-only
manual request is queued through the existing CSRF-protected action and
consumed by the same worker. The exclusive lock prevents overlapping scans.
Verify the first saved report, job execution and existing notifications.
Do not introduce new approval workflows, automatic remediation or redirect
restrictions. Report unexpected PHP findings for investigation rather than
deleting files automatically.
