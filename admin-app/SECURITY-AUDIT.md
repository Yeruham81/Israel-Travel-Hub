# Hostinger security audit — stage 1

Private CLI, read-only with respect to website files and database records:
```sh
cd ~/domains/israel-taxi.com/private-admin
php bin/security-audit.php --check
```

Reports fixed check IDs, counts, UTC time and pass/info/warning/fail/unknown. Nonzero exit means at least one warning, failure or incomplete observation; inspect before scheduling. No raw paths, secrets, file contents, account identifiers or SQL results are printed. Public traversal does not follow symlinks and is limited to 50,000 entries / 25 seconds; incomplete evidence is not a pass. Symlinks and group/other private permissions are review findings, not proof of compromise. PHP inventory is a count, not an approved list; CLI PHP version/extensions are not evidence of the web SAPI patch status. Login counts are sampled audit records, with an initial review threshold of 30 per day, not a complete attack count. The script does not change permissions, delete files, submit forms, send emails or enable Cron.

Next stages: reviewed release integrity manifests including separately managed PHP and .htaccess; independent HTTPS/header/certificate checks; database security policy; durable private results, monitoring and notification activation, owner-only manual action. Existing backup integrity/health checks stay authoritative. Keep GitHub dependency audit and external header audit. No schedule should be installed until monitoring integration and actual Hostinger baseline have been reviewed.
