# Fares — stage A: shared registry and source inventory

The eleven existing starting amounts are unchanged. The single source of
amounts is admin-app/private/src/airport-fares.json. The public build reads
it through src/data/transport-basics.ts; PHP PriceRegistry.php reads the
same tracked file. The legacy reviewed export remains transitional and now
patches only the canonical JSON. No live publishing behavior is introduced.

## Verified consumers
- Airport transfers hub: src/routes/airport-transfers.index.tsx,
  src/data/airportTransfers.ts and AirportDestinationCard.
- Four dedicated service pages: src/routes/airport-transfers.{tel-aviv,
  jerusalem,haifa,ein-bokek}.tsx, through airportRoutes.ts and AirportRoutePage.
- Four journey guides: AirportJourneyPage gets the rate via
  getAirportRouteGuide and uses it in desktop and mobile comparison tables.
- USD/EUR equivalents consume the same ILS amount through CurrencyRates.

Public transit fares, regulated metered taxi estimates, Shabbat estimates
and other provider prices are distinct products and must not be changed
merely because a numeric amount coincides.

The source registry must contain exactly eleven allowlisted IDs, with
integer ILS amounts from 100 to 15000. CI verifies the data contract and
public page consumers. The static site still requires build and deployment.
The admin private copy is currently uploaded by the isolated admin deployment.
Stage B must read and verify the actual deployed snapshot rather than assuming
the private copy remains synchronized on subsequent public-only deployments.
Stage B will also need to remove any remaining literal baseline assertions
in legacy MySQL fixtures before allowing arbitrary valid fare updates.

The repository-wide candidate inventory is an audit, not a blind replacement:
check any remaining literal amounts in editorial text, page metadata,
structured data and test fixtures individually. Do not edit unrelated fares.

Later stages: one-click restricted publishing via GitHub, published snapshot
verification, Fares UI, last editor/time, audit events and removal of legacy
draft/approval/export controls. No prices changed, no production writes.

## Stage B — restricted publication backend

FarePublish.php plans edits against a private verified snapshot, reads the
canonical registry at exactly the deployed MAIN commit, and writes only that
JSON via a non-force Git ref update. The existing private GitHub publishing
token and SEO publication lock are reused. Owner/admin only; no client input
can select a GitHub path. A confirmed source commit is not a live publication.
The static deployment now checks SHA-256 hashes of the nine fare-related HTML
files on the Hostinger origin and saves a private fare snapshot with the target
commit, all amounts and verification time before recording the existing deployed
commit marker. Missing or mismatched markers fail closed. This checks origin
files, not third-party CDN cache propagation. Dry runs and IndexNow-only runs
do not record publication. PHP tests use mocked GitHub calls and temporary
snapshot files; no real publishing from the admin is enabled at this stage.
Stage C must wire the authorized POST handler and replace the legacy UI. Stage D
must record the initiating actor/time and audit outcome; Stage E must remove
legacy fixed-price test assumptions and verify changed-price builds before live
activation. The deployment snapshot parser must remain available when removing
the legacy export script.

## Static fare inventory and changed-price regression

Each price display on the hub, dedicated transfer page or journey comparison
has a nonvisual data-airport-fare route marker. The static verification scans
every canonical sitemap HTML document and the standalone 404. It verifies
actual displayed ILS text and the ILS input to any displayed currency
conversion, not just the marker. Unmarked matching values are logged as
review candidates (including metadata and schema); equal numbers alone are
not evidence of the same service. Unexpected marked pages fail verification
until the expected-page inventory and deployment checks are updated.

PR and manual validation additionally build the entire site with eleven
unique temporary test amounts. The comparison checks that every marked
price matches its new test amount and that monetary text outside those
markers, metadata and JSON-LD price fields stay unchanged. Any new unmarked
dynamic price is therefore flagged for semantic review, not silently changed.
The normal production build retains the real registry; the CI-only probe
restores its source and removes test exports on exit. Production pushes and
static deployment always perform the ordinary all-page HTML verification.
This does not measure CDN cache propagation, external partner prices or
values that are only retrieved after client-side navigation/network requests.

## Stage C — Fares screen

The existing pricing module URL and access scope stay stable; its visible name
is Fares. Owner/admin can save one row or all changed rows with one POST and
no approval/draft workflow. Editors see prices without editable inputs;
viewers retain no access. Server authorization, CSRF, route allowlist and
verified deployed commit checks remain mandatory. The old web save/approve
and export routes are disabled; legacy code and records are retained until
stage E. The table uses the verified private snapshot, or clearly labeled
reference amounts with saving disabled when verification is unavailable.
Each route links to the hub and any specific transfer/guide pages.
Successful source saves record one fare_saved audit event per changed route,
with old/new amounts and commit; the UI reads the latest event for timestamp
and account name. Origin verification is shown separately from a source save.
Stage D will strengthen failure and pending-publication monitoring and status
reconciliation. There is no live CDN or real admin publishing test yet.
