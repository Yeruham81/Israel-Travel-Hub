# IndexNow automation — stage 1

The public root key is `5679ac0baa8b44cd48569ac428b234d9.txt`. It is a verification token, not a secret.

`python3 scripts/indexnow_manifest.py --root .output/public --output /tmp/indexnow-current.json` generates a production-only semantic manifest from canonical sitemap entries and the actual prerendered HTML. Pass `--previous /path/to/last-accepted.json` to classify added, changed and removed URLs.

The digest uses rendered text, semantic markup, links, alternative text, SEO metadata and JSON-LD; it excludes ordinary JavaScript, CSS, image delivery attributes and class names. A shared content change can affect multiple URLs. This is a heuristic, not a guarantee of meaningful editorial change.

This stage does not submit any URLs and does not modify the deployment workflow. The next stage must retain the last accepted manifest outside the public webroot, verify the public key and production deployment, check retired URLs against actual live status (rsync deliberately does not delete old pages), submit only the eligible differences and preserve retry state on API failure.

Run offline fixtures: `python3 scripts/test-indexnow-manifest.py`.

Protocol: https://www.indexnow.org/documentation
