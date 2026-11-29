# IndexNow automation

The public root key is `5679ac0baa8b44cd48569ac428b234d9.txt`. It is a verification token, not a secret.

The production deployment generates a semantic manifest from canonical sitemap entries and actual prerendered HTML. The digest uses rendered text, semantic markup, links, alt text, SEO metadata and JSON-LD, excluding ordinary JS, CSS, image delivery attributes and class names. This is a heuristic; a shared text change can affect multiple URLs.

After successful upload, public smoke test and storage maintenance, the existing deployment workflow runs IndexNow only for the approved, indexable production origin. No submissions on PRs, trial deployments or dry runs. The public key and sitemap URL set must match; each new or changed page must return direct HTTP 200, matching semantic content and indexable metadata. A retired URL must return 404/410 or a non-self permanent redirect (301/308); rsync does not delete old HTML. Any mismatch remains pending.

Private state is stored in a sibling of public_html, `indexnow-state/state.json`, independently of backup rotation. The deployment manifest, last accepted fingerprints, pending removals, retry deadline and last 30 API attempts are stored with atomic replacement and private permissions. HTTP 200 and 202 count as received (202 still awaits key validation); all other responses retain pending URLs. A 429 or other failure preserves a cooldown of at least ten minutes, honoring Retry-After where provided. A later successful deployment retries pending work; no periodic full-site resubmission is configured. The first successful submission notifies all current sitemap URLs. No unchanged accepted URL is sent again. A crash between external acceptance and state persistence may lead to a duplicate on a later retry.

Manual retry: Actions > Deploy static website to Hostinger Premium > Run workflow on main > uncheck dry_run, check indexnow_only. This reads the last recorded deployment and retries pending URLs without building or uploading site files. If no state exists, run a normal production deployment first. The retry-only run fails if URLs remain pending. Automatic deployment records IndexNow issues as warnings without failing a successful site publication. GitHub step summaries and logs contain URL counts and API outcomes; Bing Webmaster Tools can confirm receipt, not guaranteed indexing.

Offline tests: `python3 scripts/test-indexnow-manifest.py` and `python3 scripts/test-indexnow-submit.py`. No network or SSH is needed for these fixtures.

Protocol: https://www.indexnow.org/documentation
