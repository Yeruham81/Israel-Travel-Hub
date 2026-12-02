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
4. No persistent layout signature is required during admin development. The existing private redirects-layout.sha256 file, if present, is ignored and may be retained for later use. Re-enabling persistent layout approval requires a separate reviewed code update and a fresh hash of the then-current configuration. The managed block must remain valid and in the intended rewrite context; each mutation checks that all bytes outside the block match the latest file read under lock.

New exact rules match slash/no-slash. Only local published static destinations; existing sitemap sources, protected paths, duplicates, overlapping or uncertain rules, loops/chains rejected. Locked atomic replacement preserves all other bytes and permissions; backup before each write in private-admin/redirects-backups. Confirm the new URL returns 301 to the intended destination (CDN caches may need invalidation). If a change must be reverted, restore the correct private backup after checking subsequent changes. Do not set world-writable permissions. No deployment needed for a new redirect after the one-time setup. Public static deployments already exclude root .htaccess.

## Enable editing of existing exact page rules
After deploying the updated code, review and back up the actual root file. Move only the BEGIN marker immediately below the domain canonicalization rule, leaving END and all 66 page rules in their original order. The protected block may contain only exact safe page rules and comments. Do not overwrite newly added rules. Verify the inventory after review; no layout hash regeneration is required while persistent approval is suspended. The domain rule remains outside the editable block. Edit/delete use a stale-rule fingerprint, private backup, lock and atomic replacement. Checks are read-only, explicit, two concurrent local HTTPS requests at a time; no automatic redirects to external hosts, no stored results. A timeout is unchecked rather than broken. The check samples one URL per rule, including /airport-transfers/ for canonicalization.
