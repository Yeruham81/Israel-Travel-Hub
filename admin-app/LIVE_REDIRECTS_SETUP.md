# Live 301 redirects

The UI reads the actual root public_html/.htaccess at request time. It lists explicit permanent RewriteRule, Redirect and RedirectMatch rules. Conditional/pattern rules are shown, not rewritten. It cannot enumerate CDN, hPanel or vhost rules outside that file. Existing database drafts are not published; the legacy table is retained untouched. Only owners/admins may add rules; editors can read. CSRF, audit, no approval states. Existing exact managed rules may be edited or removed; protected rules remain read-only.

## One-time production setup (do not skip)
1. Deploy reviewed admin code. Inventory is read-only until the live root file is inspected and writing is enabled.
2. Obtain the actual current root .htaccess privately. Review all existing redirects, host canonicalization, ordering, conditions, fallback rules and any hPanel/CDN redirects. Back it up outside public_html. Check ownership and writable permissions without broadening permissions.
3. In a reviewed mod_rewrite block, after canonicalization and before fallback/internal rewrites, insert exactly these two comment lines on their own lines, without indentation:
```
# BEGIN ITH MANAGED REDIRECTS
# END ITH MANAGED REDIRECTS
```
The block must be inside a context where RewriteEngine On is active. Keep everything else unchanged. Verify public and admin HTTP endpoints after the one-time change.
4. The entire root configuration must match the independently reviewed legacy security manifest before editing is enabled. The former layout-only signature is not used. Initialize the reviewed baseline once as described in SECURITY-AUDIT.md. Each authorized mutation under the redirect lock preserves every byte outside the managed block, backs up the old file, updates only the root digest, and clears the pending marker only after verification.

New exact rules match slash/no-slash. Only local published static destinations; existing sitemap sources, protected paths, duplicates, overlapping or uncertain rules, loops/chains rejected. Locked atomic replacement preserves all other bytes and permissions; backup before each write in private-admin/redirects-backups. Confirm the new URL returns 301 to the intended destination (CDN caches may need invalidation). If a change must be reverted, restore the correct private backup after checking subsequent changes. Do not set world-writable permissions. No deployment needed for a new redirect after the one-time setup. Public static deployments already exclude root .htaccess.

## Enable editing of existing exact page rules
After deploying the updated code, review and back up the actual root file. Move only the BEGIN marker immediately below the domain canonicalization rule, leaving END and all 66 page rules in their original order. The protected block may contain only exact safe page rules and comments. Do not overwrite newly added rules. Verify the inventory after review. Do not change the managed block layout externally after baseline approval without independent review and explicit manifest approval; never regenerate trust from unreviewed live bytes. The domain rule remains outside the editable block. Edit/delete use a stale-rule fingerprint, private backup, lock and atomic replacement. Checks are read-only, explicit, two concurrent local HTTPS requests at a time; no automatic redirects to external hosts, no stored results. A timeout is unchecked rather than broken. The check samples one URL per rule, including /airport-transfers/ for canonicalization.
