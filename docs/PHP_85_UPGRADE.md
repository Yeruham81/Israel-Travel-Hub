# Production PHP 8.5 upgrade — 2026-11-29

Production: https://www.israel-taxi.com

The Hostinger hPanel PHP setting was changed from 8.3 to 8.5 by the site owner. The static website build and GitHub deployment were unchanged; PHP is server-managed and excluded from rsync.

## Verification record

- [Compatibility matrix](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/46263698168): six public PHP files linted on 8.3, 8.4 and 8.5.
- [Inventory and private backup](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/46264565871): seven PHP files including the private configuration, five existing configuration files, 12 files total; archive integrity and original modes verified. The 17,341-byte archive and manifest remain in the private site-level php-upgrade-backups directory, outside public_html. Do not upload the archive or configuration to Git.
- [Targeted patch](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/46265839690): removed two standalone deprecated curl_close calls from api/_internal/fx.php and api/_internal/quote.php by verified token spans. All seven PHP files passed lint on all three versions, both live API GETs passed before and after. No other backed-up file was changed by the patch.
- [Post-upgrade verification](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/46266551936): web PHP 8.5.13, LiteSpeed SAPI, CLI 8.5.13, all seven files passed lint, six required extensions present, all ten previously missing optional extensions present after switch. Temporary authenticated runtime probe removed. Homepage, robots.txt, 120-URL sitemap, quote GET and fresh exchange rates passed. No world-writable files or directories found.
- Owner confirmed on 2026-11-29 that an actual enquiry submitted through a website form was received in the email inbox. This is the end-to-end delivery check, reported by the owner rather than an automated CI email test.

## Ongoing checks and rollback

Use the existing manual Hostinger operational audit. The permanent read-only compatibility check validates the CLI baseline (PHP 8.5 or newer 8.x), required extensions and syntax of public PHP files and the known private config, and guards against reintroduction of the two deprecated calls. By default it creates no diagnostic, sends no email, changes no server settings, and restores no files. An explicit logging verification input enables a short-lived authenticated probe and emits one harmless warning. The default audit also flags possible log paths in the public webroot. CLI version is not proof of the web SAPI version; after future hPanel changes, separately verify web execution and actual form delivery.

If a future runtime problem is confirmed, return to PHP 8.3 in hPanel as a temporary rollback, then verify the two APIs and submit a controlled test enquiry. The two compatibility fixes also passed on 8.3, so do not restore older PHP source unless a specific code problem warrants it. Keep the verified private backup for targeted recovery; do not restore the entire configuration indiscriminately or expose private credentials.

## Follow-up

The web probe reported display_errors off and log_errors off. Keep display_errors off; enable error logging to a non-public location through supported Hostinger settings and verify privately. The owner subsequently enabled log_errors, confirmed display_errors remains off and confirmed the .logs directory exists outside public_html. The actual destination is pending verification. Run the manual operational audit with verify_php_logging enabled to confirm the web SAPI settings and find a unique test warning in an accessible private log; only counts and permission modes are reported. The probe is removed in a finally block and expires after 180 seconds. The test cannot enumerate every server alias or inaccessible host-managed log. Do not expose log contents, change permissions blindly, or rerun the warning probe on every deployment. No log files were found in the limited inspected locations, so the audit cannot establish that the full server logs contain no errors.

The one-off preparation, backup, patch and diagnostic scripts are retained in audit/php-version-compatibility for historical review; they are not part of this permanent change and should not be merged as routine production automation.
