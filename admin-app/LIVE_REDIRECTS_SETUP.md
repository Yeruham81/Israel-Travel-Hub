# Live 301 redirects

The UI reads the actual root public_html/.htaccess at request time. It lists explicit permanent RewriteRule, Redirect and RedirectMatch rules. Conditional/pattern rules are shown, not rewritten. It cannot enumerate CDN, hPanel or vhost rules outside that file. Existing database drafts are not published; the legacy table is retained untouched. Only owners/admins may add rules; editors can read. CSRF, audit, no approval states. No edit/remove of existing rules.

## One-time production setup (do not skip)
1. Deploy reviewed admin code. Inventory is read-only until the live root file is inspected and writing is enabled.
2. Obtain the actual current root .htaccess privately. Review all existing redirects, host canonicalization, ordering, conditions, fallback rules and any hPanel/CDN redirects. Back it up outside public_html. Check ownership and writable permissions without broadening permissions.
3. In a reviewed mod_rewrite block, after canonicalization and before fallback/internal rewrites, insert exactly these two comment lines on their own lines, without indentation:
```
# BEGIN ITH MANAGED REDIRECTS
# END ITH MANAGED REDIRECTS
```
The block must be inside a context where RewriteEngine On is active. Keep everything else unchanged. Verify public and admin HTTP endpoints after the one-time change.
4. From the domain directory, generate the private layout approval hash with PHP after reviewing the actual root file:
```sh
umask 077
php -r 'require "private-admin/src/Redirects.php"; echo \ITH\Admin\redirect_layout_hash(file_get_contents("public_html/.htaccess")), PHP_EOL;' > private-admin/redirects-layout.sha256
chmod 600 private-admin/redirects-layout.sha256
```
This approves only the reviewed layout outside the managed block. If external edits change it, writing stops until the layout is reviewed again. No GitHub or public storage of the private backup/hash.

New exact rules match slash/no-slash. Only local published static destinations; existing sitemap sources, protected paths, duplicates, overlapping or uncertain rules, loops/chains rejected. Locked atomic replacement preserves all other bytes and permissions; backup before each write in private-admin/redirects-backups. Confirm the new URL returns 301 to the intended destination (CDN caches may need invalidation). If a change must be reverted, restore the correct private backup after checking subsequent changes. Do not set world-writable permissions. No deployment needed for a new redirect after the one-time setup. Public static deployments already exclude root .htaccess.
