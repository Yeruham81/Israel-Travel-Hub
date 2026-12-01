# Hostinger ITT Admin — private setup and acceptance checklist

**Current stage:** read-only SSH preflight passed. No schema, owner account
or site deployment is created by this document.

## Existing database (created December 1, 2026)

- MySQL database: `u344762199_itt_admin`
- MySQL user: `u344762199_itt_admin_user`
- MySQL host for PHP running on this Hostinger account: `localhost`
- Default MySQL port: `3306`
- Password: **do not enter in GitHub, ChatGPT, build variables or frontend files**

The owner verified `SECRET: OK` and `DATABASE: CONNECTED` over SSH on
December 1, 2026 using a private `config.php` with `localhost` as the DB host.
No password, token or secret was copied into GitHub.

These settings are prefilled in `private/config.example.php`, which is
non-secret and may be committed. The final `config.php` is created
**on the server only** and remains outside `public_html`.

## Safe rollout order

1. Review PR #176; make sure both PHP/MySQL and full-project CI checks pass.
   Merging to `main` may trigger the existing automatic website deployment,
   so coordinate this with other editorial work.
2. Once merged, open GitHub Actions → **Admin - Deploy isolated PHP dashboard
   to Hostinger**. Run with `deploy=false` first. This checks SSH permissions,
   webroot marker, symlinks and `/admin` conflicts without uploading files.
3. Run again with `deploy=true` only after confirming the intended webroot.
   The workflow uploads PHP, the schema, a non-secret config template and CSS;
   it does not initialize an owner, edit the existing root .htaccess or change
   any React pages.
4. The private configuration file has **already been created** on Hostinger at:
   `/home/<hosting-user>/domains/<site-domain>/private-admin/config.php`.
   It contains the verified `localhost` connection and private HMAC secret.
   Never replace this server-only `config.php` with a GitHub template.
   Keep `config.php` mode 600, owner-only. It must NOT be inside
   `public_html`.
5. Verify credentials before any schema mutation:
   `php /home/<hosting-user>/domains/<site-domain>/private-admin/bin/check-database.php`.
   Expected before installation: **Database connection: OK** and
   **Admin schema: NOT INSTALLED**.
6. Initialize tables and initial owner from Hostinger SSH:
   `php /home/<hosting-user>/domains/<site-domain>/private-admin/bin/install.php`.
   Enter a unique owner username and a 14+ character password **privately
   at the SSH terminal**, never in a GitHub variable or this conversation.
   This operation runs `CREATE TABLE IF NOT EXISTS`, and does not reset
   an existing owner account.
7. Re-run `check-database.php`. Expected: **Database connection: OK**,
   **Admin schema: OK**, **Active owner account: PRESENT**.
8. Visit `https://www.israel-taxi.com/admin/` over HTTPS. Verify a valid
   login, invalid login, log out and restricted viewer access. Check mobile
   layout and inspect response headers for `noindex` and `no-store`.

## Secure shell input when PHP system() is disabled

Use this Bash wrapper on the server if direct interactive setup cannot hide
terminal input. The password is read silently by Bash, not printed or placed
in the PHP command-line arguments, and is passed over standard input.

```bash
(
set +x
set -o pipefail
read -r -p "Initial owner username: " owner_name || exit 1
read -r -s -p "Initial owner password: " owner_password || exit 1
printf '\n'
printf '%s\n%s\n' "$owner_name" "$owner_password" | php "$HOME/domains/israel-taxi.com/private-admin/bin/install.php"
result=$?
unset owner_name owner_password
exit "$result"
)
```

Do not enable disabled PHP functions or enter passwords in a command line.
Existing owner accounts are never reset by this installer.

If the web controller encounters an unexpected failure, inspect
`private-admin/controller-errors.log` over SSH if present, or the configured
PHP error log. The private diagnostic contains only exception class and
source file/line, not credentials or request contents. Do not expose it
through the webroot.

## After the login is verified

- **Incoming messages:** connect the existing Hostinger PHP form handler
  *after Brevo acceptance*, without changing the existing email response.
  Validate a real test submission, including all form fields, time and page
  origin. Replies stay in the business email account.
- **Consent log:** inactive until the browser event is deliberately connected
  and privacy disclosures/retention are confirmed.
- **301 and SEO:** changes in this panel are drafts or approved exports only.
  They do not modify Apache or built HTML until a reviewed publisher is added.
- **Prices:** admin exports validated change requests to a GitHub review
  process; saving a draft never edits the live site.
- **Backups and automation:** verify inventory and read-only GitHub token
  separately. No restore/delete features are enabled.

## Deployment and secrets safety

- No default username/password or self-registration.
- Do not use phpMyAdmin to create tables manually.
- Never place a production DB password in frontend `VITE_*` variables,
  repository secrets unless an independently approved server workflow requires
  it, or public PHP/JavaScript.
- GitHub's manual admin deploy workflow updates only isolated `/admin` and
  `private-admin` files, not the site's existing quote/Brevo APIs.
- Existing admin PHP code is privately backed up on subsequent updates.
- A read-only SSH preflight has passed; this **does not** prove DB
  authentication or that the owner account has been created.
