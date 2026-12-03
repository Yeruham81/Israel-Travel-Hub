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
