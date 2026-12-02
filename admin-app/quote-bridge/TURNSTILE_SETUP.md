# Optional Turnstile protection — deployment and setup

Default OFF. The live public PHP files are managed separately from GitHub
static and admin deployments. Do not enable the feature until all components
are deployed and checked.

1. Validate the branch with Full Project Validation and Admin PHP validation.
2. Deploy reviewed admin PHP first (includes private src/Turnstile.php).
3. Verify the exact live quote.php against the original supplied fixture plus
   quote.php.patch. If they differ, stop and inspect the actual live file.
   Back up outside public_html. Apply turnstile.patch with zero fuzz to the
   archive-patched file; lint the result and replace only quote.php.
   The existing shared.php and public API entrypoint need no changes:
   the verification token travels in the same-origin X-ITH-Turnstile-Token
   header, leaving the original strict JSON schema and 20,000-byte cap intact.
4. Deploy the reviewed static frontend, including turnstile-integration-v1.txt.
   Verify the public quote-request GET responds with turnstile.enabled=false,
   cache-control no-store, and that the four forms still submit while OFF.
5. In Cloudflare Turnstile, create a Managed widget restricted to
   www.israel-taxi.com (and israel-taxi.com if used). No DNS/CDN change needed.
   Copy private/turnstile-keys.example.php privately to
   private-admin/turnstile-keys.php; fill in the real site and secret keys
   outside Git and public_html. Restrict file permissions to 0600.
   Do not copy production credentials to ChatGPT, Git, analytics or build variables.
6. If production uses CSP, allow challenges.cloudflare.com for script-src
   and frame-src as documented by Cloudflare; do not weaken unrelated directives.
   Ensure CDN does not cache /api/quote-request/.
7. The owner sees Spam protection · Turnstile on Messages. The Enable button
   stays disabled until keys, PHP bridge and frontend markers are present.
   Do not enable in production as part of initial rollout. Later enable,
   send a controlled test, verify all forms and mail/archive delivery, then
   disable again if it is not needed.

When enabled, client loads the script near a form (400px viewport margin or
focus/input) and generates a new single-use token at submit time. The server
checks Siteverify success, action and allowed hostname after existing origin,
schema, honeypot, replay and rate checks but before archive/Brevo. A failed
verification never becomes a message. Tokens are excluded from the fingerprint,
stored payload, email and analytics. Only the public site key is returned by GET.
Provider/network failures when ON fail closed; OFF restores normal delivery.
No automatic retries, no changes to the existing 5-per-10-min rate policy.
The private state file is atomic and initially absent (OFF). No database
schema changes are required. Owner-only changes use existing CSRF and audit.
