# Production quote bridge (staged, not deployed)

Owner-supplied `public_html/api/_internal/quote.php` inspected on 2026-12-02.
Original SHA-256: `0962c2fc64cb2b997b4e7d75e3dc417190588d3fee9bc466e6b3c6a65ed8f2ee`.

The patch changes only the provider invocation, after existing origin,
JSON/schema, duplicate and rate-limit checks. It loads the already private
admin source by filesystem path, records original validated form fields,
source metadata and draft before sending, then records provider acceptance
or a safe failure code. It does not change Brevo credentials, responses,
email format, public UI, client assets, or existing file ledger.
The existing database table is sufficient; no schema mutation required.

Fail-open is deliberate for the supplemental archive: if the archive is
unavailable, existing email delivery continues, with no personal data in logs.
An archive outage therefore means some successfully emailed requests may
not appear in Messages. The original sender is called once by the wrapper,
and its result or exception is preserved. Persistent idempotency and shared
rate-limit improvements are a later slice, not implemented here.

The supplied `quote.php` and `shared.php` are frozen as non-deployed test
fixtures; CI verifies their hashes, applies the patch and exercises the full
handler with mocked Brevo, synthetic form-options and disposable MySQL.
Before enabling: verify exact current server hashes, review deployment separately, back up the
original file outside webroot, lint and validate the patch against the current
server file. Do not apply if the hash differs. The admin deploy workflow
must install the updated private code first. No unreviewed live patching.
After approved deployment, send controlled test requests and verify
both Messages and inbox/Brevo. Update privacy disclosure/retention before
production collection. No new public endpoint or extra browser request.

Privacy policy change is included in the reviewed static build. Publish it
before enabling the archive. Retention follows the existing purpose-based
policy; no automatic expiry is enabled without the owner's retention decision.

## Configurable form recipients

The private MessageDelivery module and owner-only Messages form manage all form
recipients in a private, atomic JSON file. An explicitly approved production
admin deployment with both `deploy` and `install_message_delivery_bridge`
selected activates the reviewed recipient block, backs up the existing PHP
endpoint outside the webroot, and preserves the privately configured initial list.
The installer refuses unexpected source and lints the updated endpoint before
replacement. Ordinary static and admin deployments do not alter the API.
The fixed verified sender, visitor Reply-To, idempotency and archive are kept;
missing or invalid recipient state falls back to the original recipient.
Later owner saves take effect immediately without deployment. No real email
is sent by the validation tests.
