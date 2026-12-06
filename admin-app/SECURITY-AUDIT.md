# Hostinger security audit — stage 1

Private CLI, read-only with respect to website files and database records:
```sh
cd ~/domains/israel-taxi.com/private-admin
php bin/security-audit.php --check
```

Reports fixed check IDs, counts, UTC time and pass/info/warning/fail/unknown. Nonzero exit means at least one warning, failure or incomplete observation; inspect before scheduling. No raw paths, secrets, file contents, account identifiers or SQL results are printed. Public traversal does not follow symlinks and is limited to 50,000 entries / 25 seconds; incomplete evidence is not a pass. Symlinks and group/other private permissions are review findings, not proof of compromise. PHP inventory is a count, not an approved list; CLI PHP version/extensions are not evidence of the web SAPI patch status. Login counts are sampled audit records, with an initial review threshold of 30 per day, not a complete attack count. The script does not change permissions, delete files, submit forms, send emails or enable Cron.

Next stages: reviewed release integrity manifests including separately managed PHP and .htaccess; independent HTTPS/header/certificate checks; database security policy; durable private results, monitoring and notification activation, owner-only manual action. Existing backup integrity/health checks stay authoritative. Keep GitHub dependency audit and external header audit. No schedule should be installed until monitoring integration and actual Hostinger baseline have been reviewed.

## Stage 2 — release integrity

Static and admin deployments build independent SHA-256 manifests from reviewed inputs, mark pending before upload, and verify destination hashes after successful smoke/endpoint checks before atomically installing mode-0600 manifests. Failed or interrupted releases retain pending evidence. Missing/changed approved files and unexpected PHP/config handlers are flagged within covered scopes. Unmanaged public non-executable files are counted for review, not automatically called malicious: older assets and manually maintained data are deliberately preserved. Mutable BOI FX data, credentials, logs and caches are not hashed. The legacy scope (root .htaccess, optional .user.ini, API tree) is not automatically trusted. Generate only from independently reviewed copies, not the unreviewed live tree; explicitly approve a revision and verify actual bytes before publishing. Legacy coverage remains unknown until approval. A privileged compromise capable of modifying both code and manifests is outside this local check's trust model. No Cron or notifications are activated yet.
