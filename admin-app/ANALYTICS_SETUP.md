# Private analytics ingestion — stages 1–7

This is CLI-only, read-only Google, Bing, Travelpayouts project statistics, account finance, Awin and optional CJ ingestion;
there is no analytics UI or public endpoint. Cron activation is a separate manual step. The
existing 11 admin tables, public routes and form delivery are unchanged.

After separately approved admin deployment and a verified private database
backup, run over SSH (never in the public webroot):

    cd ~/domains/EXAMPLE/private-admin
    php bin/analytics-install.php
    php bin/analytics-sync.php ga4 2026-12-01 GA4_PROPERTY_ID
    php bin/analytics-sync.php gsc 2026-12-01 sc-domain:EXAMPLE
    php bin/analytics-sync.php bing 2026-12-01 https://EXAMPLE/
    php bin/analytics-sync.php tp-stats 2026-12-01 PROJECT_ID
    php bin/analytics-sync.php tp-finance "$(TZ=Asia/Jerusalem date +%F)" account
    php bin/analytics-sync.php tp-payouts 2026-12-01 account
    php bin/analytics-sync.php awin-performance 2026-12-01 PUBLISHER_ID:GB
    php bin/analytics-sync.php awin-transactions 2026-12-01 PUBLISHER_ID

Use the existing private google-analytics-service-account.json with
read-only access to the two properties. File stays outside public_html and
Git, preferably mode 600 with private directory mode 700. No API secrets
are passed in command arguments, returned to the browser or stored in DB.
Requires PHP CLI cURL, OpenSSL, PDO MySQL, working HTTPS and DB permissions.
The migration creates two tables and is safe to repeat; it does not touch
accounts. Provider requests are HTTPS GET or POST read-only queries, not mutations.

One daily report per provider/property/date. The 2026-12-01 cutoff applies only to commercial affiliate reports. GA4, Search Console and Bing accept historical traffic dates where providers return data. Run timestamps are UTC. GA4 source dates follow its property
timezone (recorded from metadata, or provider-defined if absent); Search
Console web search dates follow America/Los_Angeles. Future UI should
display collected-at in Asia/Jerusalem and label source day boundaries.
Do not silently relabel Pacific daily totals as Israel-day data.
All values should be treated as provisional until a later refresh policy.
An empty response is not zero; a failed or empty refresh cannot erase a
previous valid result. Daily active users are NOT additive across dates.
GSC CTR and average position must not be averaged unweighted.
GSC report is web search only, not an AI citation report.

The CI uses a disposable MySQL and mock provider response only. The first
live sync must run on Hostinger after approval. No cron is installed yet.
Later stages: scheduler monitoring UI,
owner-authorized UI, range-specific aggregation, AI referral vs citation
separation and retention. Do not infer AI citations from referral traffic.

Google API references:
- https://developers.google.com/identity/protocols/oauth2/service-account
- https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport
- https://developers.google.com/webmaster-tools/v1/searchanalytics/query

## Bing traffic

Uses the already configured private bing-webmaster-token.txt (mode 600).
The official GetRankAndTrafficStats JSON endpoint returns its own daily history;
the collector only stores the requested date, never before the agreed start.
It uses the date offset encoded in the response; this is not proof of an IANA
reporting timezone. Empty dates have unknown provider timezone. No new schema
migration is needed on an already initialized analytics installation.
Bing traffic covers all verticals (including Chat), per Microsoft documentation.
Keep it separate from GSC web-only data and AI citation reporting. CTR, if shown
later, is calculated from sums of clicks and impressions; undefined for zero
impressions. This endpoint does not provide a standalone citation count.

Reference: https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getrankandtrafficstats?view=bing-webmaster-dotnet

## Travelpayouts project statistics

Uses private travelpayouts-token.txt and the statistics/v1/execute_query API.
Only the selected traffic_source project is queried and stored. Date filters
are inclusive start and exclusive following day; bot traffic and referral
events are excluded. Response scope and completeness are checked before storage.
Daily project totals include redirects (affiliate clicks), widget inits,
paid/processing/cancelled actions and USD paid profit, processing profit and
booking price totals. Money is stored as exact decimal strings, not floats.
Report date timezone is provider-defined, not assumed to be Israel time.
These are action counts, not necessarily unique reservations or visitors;
widget inits are not unique impressions. Paid profit is not bank payouts.
No campaign breakdown is collected yet. Account-level Finance is separate from these project metrics.
The query grouping and parser are tested with fixtures; first live run
is required to confirm actual response types and availability.

Reference: https://support.travelpayouts.com/hc/en-us/articles/360019864079-API-of-affiliate-programs-booking-statistics

## Travelpayouts account finance

The same private token reads finance/v2/get_user_balance, get_user_next_payout
and get_user_payments. The source key is account (token-defined, not a
verified numeric account ID). Never attribute these totals to a project.
Balance and next payout are current USD snapshots, dated by collection day
in Asia/Jerusalem; only the current date is permitted and midnight crossings
are rejected. Do not sum balance or next payout across days. Payout history
is a separate dated source, based on the provider's paid_at calendar date
(unknown timezone), filtered locally to the requested date starting 2026-12-01.
USD, EUR and RUB payout counts and totals are stored independently, without
currency conversion or float arithmetic. Unknown currencies, negative payout
amounts, duplicate UUIDs, invalid or oversized responses fail safely rather
than yield partial totals. Entirely empty history is recorded as empty, not
zero; nonempty valid history with no matching date yields zero. No individual
payment IDs, payment methods, comments, booking details or old rows are stored.
No schema changes are required. Do not add account payouts to site commissions.

Reference: https://support.travelpayouts.com/hc/en-us/articles/5169505760402-API-of-affiliates-balance-and-payment

## Awin publisher reporting

Use the existing private awin-token.txt. Regional advertiser performance
collects clicks and impressions for the explicitly selected publisher:region
key, not all regions. GB was the initial live API test; additional regions
must be selected and validated before calling any total global. Transaction
report uses the entire publisher ID (all regions), by transaction date in UTC,
with pending/approved/declined/deleted counts and separate currency commission
totals. These are publisher-level reports, not proof of website attribution.
Do not sum regional reports with transaction counts, or mix currencies. No
FX conversion is implemented yet. Commission amounts use bounded six-decimal
fixed-point arithmetic; JSON float inputs first use their decoded shortest
round-trip representation. Reject unsupported precision or magnitude. No
transaction identifiers or customer/order details are retained. Empty results
are not fabricated zeros; older valid snapshots are preserved. Future refresh
policy must revisit original transaction dates to capture status amendments.
No database schema change. Live nonempty report shapes remain to be verified.

References:
- https://help.awin.com/apidocs/get-advertiser-performance-report
- https://help.awin.com/apidocs/returns-a-list-of-transactions-for-a-given-publisher

## Optional CJ Affiliate (disabled by default)

The presence of private cj-token.txt never activates CJ. If cj-config.json
is absent, CJ is disabled and its CLI command exits successfully with SKIPPED
before reading the token, calling the API or touching the database. A private
configuration with {"enabled":false} has the same effect. The config and token
must stay outside public_html and Git, mode 600. To activate later, first verify
the site's CID and PID in CJ, then create private cj-config.json containing:

    {"enabled":true,"publisher_cid":"YOUR_CID","website_pid":"YOUR_PID"}

Both identifiers must be actual positive numeric strings, not the placeholders.
After approval, deploy the reviewed branch and run:

    php bin/analytics-sync.php cj 2026-12-01 CID:PID

While disabled, use the following no-network smoke test (the argument is
intentionally not a real site identifier):

    php bin/analytics-sync.php cj 2026-12-01 disabled

Expected: CJ: SKIPPED (disabled). Future scheduler must check this configuration
before including CJ and must not treat disabled as a failed or missing report.
No scheduler is installed by this stage.

The Commission Detail API is queried read-only by posting date in UTC, with
both publisher CID and website PID filters. Each returned record must match
both IDs and the requested date. Complete cursor pagination is required;
GraphQL errors, partial data, duplicate records, invalid cursors or exceeding
bounded response/page limits fail safely. A complete empty response is marked
empty, not zero (CJ documents possible token/CID mismatch). Store original and
correction record counts, status counts and signed net USD commission totals,
with separate USD sums for new, extended, locked and closed statuses. Exact
signed decimal string arithmetic accepts up to 24 integer and 24 fractional
digits, rejects floats and overflow. Count records, not unique bookings; a
correction can relate to an earlier transaction and is booked on its posting
date. Closed means prepared for payment, not verified bank receipt. Do not
infer clicks, impressions or payouts from the commission report. No raw IDs,
order details, customer fields or response bodies are persisted. No live
CJ call has been verified, and no actual CID/PID has been supplied yet.

References:
- https://docs.cj.com/docs/pub-commissiondetail-api
- https://docs.cj.com/docs/pub-commissiondetail-parameters

## Stage 7: private twice-daily scheduler

After deployment create analytics-schedule.json in private-admin, mode 600.
Absent file or explicit enabled:false means no requests. Use real property IDs:

    {"enabled":true,"ga4":"GA4_ID","gsc":"sc-domain:EXAMPLE","bing":"https://EXAMPLE/","tp-stats":"PROJECT_ID","awin-publisher":"PUBLISHER_ID","awin-regions":["GB"],"include-cj":false}

The CJ scheduler requires both include-cj:true and enabled private cj-config.json.
No credentials are included in the schedule config. Run first:

    php bin/analytics-batch.php --dry-run
    php bin/analytics-batch.php

Dry run lists candidate dates without DB or API calls. Live run uses existing
analytics run history to determine due reports. Schedule the absolute CLI PHP
and absolute private script path twice per day in hPanel only after the manual live
run succeeds. A private exclusive flock prevents concurrent scheduled batches.
Manual single-source refresh remains available and existing run ordering
protects against older results overwriting newer ones.

Today and yesterday are eligible once per twelve-hour UTC window beginning
at 04:00 or 16:00 UTC; dates aged two through seven days retain their weekly
Israel-calendar refresh, and older dates retain their thirty-calendar-day
refresh within the configured windows. One Hostinger cron definition runs
twice per day, independently of GitHub Actions, including for private repos.
Fixed UTC window IDs avoid cadence drift caused by execution duration.
A successful manual refresh in the same window also satisfies the recent
report's cadence. Report dates retain their existing source time zones.
Traffic sources use eight calendar dates (including today) for ordinary refresh, plus automatic missing-date history import (366 days for GA4 and Bing, 480 days for GSC). TP statistics,
Awin transactions and enabled CJ use ninety; TP payouts use thirty; current
finance only today. Affiliate dates before 2026-12-01 remain excluded. Dates use each collector's
existing date convention, not a global Israel-day reinterpretation. Older
than the rolling window requires explicit manual single-source refresh;
settlement can take longer than ninety days. Recent due dates are prioritized,
then older least recently attempted dates. A run attempts at most 48 reports
with a 300-second cooperative HTTP budget. Deferred dates are reconsidered
on subsequent scheduled runs; completion of all due dates is not guaranteed
within one batch. A failure defers further related-provider requests for
that batch and becomes eligible in the next UTC window. Other
providers can continue. Interrupted running records retry after two hours. Existing audit tables record attempted collection; no new schema or
retention deletions. A skipped/deferred task is not an attempted API call.
The batch exits nonzero if any attempted report fails. Log output is bounded
and contains only source/day/status/error category, not keys or response data.
Do not enable a recurring unbounded append-only log without rotation. Monitor
via the existing run history and the forthcoming dashboard; there is no
email alerting or monitoring UI in this stage.

For an on-demand batch, independent of the scheduled cadence, run:

    php bin/analytics-batch.php --refresh

This refreshes today's and yesterday's reports for enabled sources, including
only today's finance snapshot, using the same lock and bounded budget. It
respects the two-hour running-record grace period, five-minute repeat cooldown
and fifteen-minute failure cooldown. Older dates can still be explicitly
refreshed with the existing analytics-sync CLI. A future owner-only dashboard
Refresh data action should reuse this policy, require POST and CSRF checks,
and show last successful collection, partial results and any deferred work.
The web button and its execution mechanism are not implemented in this stage;
do not expose a CLI script as a public HTTP route or run a five-minute batch
inside a browser request.

Recommended production schedule: one Hostinger cron definition using
0 4,16 * * * in UTC, at 04:00 and 16:00 UTC (06:00 and 18:00 Israel
winter time; 07:00 and 19:00 summer time), using the actual PHP CLI path
and private script path. Confirm the hPanel cron timezone before activation. The five-minute cooperative HTTP budget is not a
verified hosting-enforced CLI limit; deferred reports remain eligible on
subsequent runs. Verify resource usage and elapsed time on Hostinger before
revising the limit. No GitHub Actions runner is required for collection.

## Stage 8a: separate read-only Analytics and Affiliate dashboards

Both navigation items are owner-only. Analytics reads only GA4, GSC and Bing;
Affiliate reads only Travelpayouts, Awin and enabled CJ reports, with separate
network performance and account balance/payment sections. Each has an independent
date filter, daily reports and synchronization status. Sources are filtered before
database reads. Both share aggregation and rendering helpers, the existing private
scheduler config, daily snapshots and run history. No API requests, migrations,
cron changes or GitHub calls are made by either page.
Date range defaults to the last 30 days (clamped to the attribution start only for Affiliate), maximum 366 calendar dates. Coverage separates data, empty and missing days. GSC CTR
uses total clicks / total impressions; position is impression-weighted. GA4
active users are shown for single-day periods and per day, never summed across
days. Finance uses the latest available snapshot in range. Currency amounts
are summed exactly within each currency and provider; no combined total or
exchange-rate conversion. Sync status is latest attempt and last completed
(data or empty) collection. AI citation measurement and secure on-demand web
refresh are separate future steps. Each future refresh action must request only
its module's sources. Existing CLI refresh remains available.


## Stage 8b: separate manual refresh actions

Analytics and Affiliate each have a POST-only, owner-authorized refresh action
with the existing session CSRF/origin protection. The server selects configured
properties and today's/yesterday's eligible dates; the selected display range
is preserved but is not an arbitrary API query. CJ stays disabled unless
explicitly enabled. Both manual actions use the same private batch lock as
the cron tasks. The existing five-minute success and fifteen-minute failure
cooldowns and active-run grace period apply. The browser request uses a
25-second cooperative budget, with at most eight seconds per HTTP request;
cron retains its 300-second budget. Reports that cannot be started within
the budget are deferred. Incomplete provider responses are never published.
There is no background processing: the result is shown after the POST
redirects to the same module. A slow run may be partial; another refresh
can collect remaining eligible reports. Audit records contain only module
and bounded result counters. No new schema, cron or GitHub Actions runtime
dependency. Test the web PHP user's access to the existing private lock and
credentials on Hostinger before accepting the feature as deployed.

## Stage 8c: compact reporting workspace

Both reporting modules have a compact date toolbar and refresh control, KPI
cards and local SVG daily charts. Missing/empty days are gaps, not zeros;
measured zeros are plotted. Exact totals stay in the existing storage and
aggregation layer. Search series retain provider names; affiliate monetary
charts remain source/currency-specific. Detailed daily reports and sync status
remain available. Admin flash notifications can be dismissed using a small
same-origin script, without relaxing CSP. Refresh summaries expose bounded
source/date/error categories; collection budgets and cron are unchanged.

GA4 may return a valid `analyticsData#runReport` envelope containing only
metadata and kind when no daily report rows are available. The parser accepts
that recognized empty shape with a valid property timezone, preserves earlier
usable snapshots and never converts missing rows to measured zeros. Data-bearing
reports still require the exact metric headers and validated metrics.

## Historical traffic import (SEO phase 6 extension)

Traffic and affiliate periods are independent. The scheduler prioritizes normal refreshes of all sources before historical missing dates; its existing 48-attempt/300-second budget remains unchanged. Successfully imported historical dates, including explicitly empty reports, are not repeatedly collected as backfill. Ordinary eight-day traffic refresh remains unchanged. Bing reuses one range response per batch or web refresh. The owner-only Analytics 'Import missing dates' button uses the applied range (up to 366 days), the existing shared lock and 25-second web budget. Repeat bounded imports to complete deferred dates, including periods older than the automatic lookback. Affiliate cannot use this import. Provider availability is not guaranteed and missing/empty reports remain distinct from measured zeros. No storage migration or new credentials. No data has been imported by code deployment alone; cron or a manual request must run.

## Expanded GA4 reporting foundation (stage 1)

The independent `ga4-detail` source stores a versioned, aggregate-only payload in the existing analytics tables; no schema change or data deletion is required. It uses one GA4 batch request per date (overview, approved enquiry/contact event counts, default session channels, countries and device categories). Counts and quality metadata are validated; row limits, sampling, thresholding and other-row flags are preserved. It does not store user IDs, raw URLs, event parameters or user-level data. The original GA4 reports and affiliate collection remain unchanged. An expanded report failure does not block the legacy GA4 source.

This stage is deliberately opt-in: after review and deployment, add `"ga4-expanded":true` to the existing private analytics-schedule.json to collect expanded reports using the same cron and manual historical import, without installing another job. Remove the flag or set it false to pause expanded collection without deleting saved reports. Keep all existing configuration keys. No dashboard rendering changes at this stage. The range helper supports direct provider queries for non-additive metrics; period caching and UI use are future steps. Full page/source/medium and campaign dimensions are deferred pending privacy and compatibility validation. Lead event counts are not unique converted sessions.

## Analytics overview (stage 2)

Analytics-only presets, equal-length prior/previous-year comparisons, metric and grouping selectors, rolling mean, and separate stored inbox counts. The previous-year comparison starts on the equivalent prior-year date (Feb 29 clamps to Feb 28) and retains the same number of days. Weekly/monthly chart buckets with unavailable daily rows remain blank; active-user buckets show average daily users, not unique users. Recent period deltas are withheld. Exact period reports use the existing analytics tables with a separate ga4-period source and property/start key, end date as report date. No new schema or credentials. The owner uses Refresh selected period to fetch the chosen range and comparison under the existing shared lock and short HTTP budget; ordinary page reads never call APIs. Requires ga4-expanded=true. Legacy daily values remain available. Actual enquiries are stored inbox counts, not estimated total site traffic; no misleading mixed-source conversion rate. Exact session conversion rate and detailed content attribution are deferred to stage 4. Period snapshots are currently on-demand, not scheduled. 

## Acquisition and audience (stage 3)

Analytics tabs preserve date/comparison controls; Affiliate remains separate. Core selected-period GA4 reports already contain session channels, countries and device categories. Additional on-demand `ga4-acq-period` batch provides session source/medium, campaign name, language code and new/returning session segments, ranked by sessions. Use Refresh selected period and Refresh acquisition & audience; both share the existing lock and budget, with independent caches and no new cron or schema. Shares use returned session rows, including withheld labels; suppress shares/deltas under sampling, thresholding, other-row loss or truncation. No fabricated zeros or unique-user totals from segments. Raw unapproved campaign labels are replaced before persistence; optional private file `ga4-acquisition-labels.json` (mode 600, JSON array of explicitly approved non-personal campaign names, max 100) enables named campaigns. Only conventional source/medium values and recognizable referral hostnames are retained; unsupported free-form labels are withheld. Never approve personal names or identifiers. Removing an approval hides that label from subsequent reads. Conversion by segment is deferred to stage 4. No live API validation is implied by fixture tests.

## Content and conversions (stage 4)

Content and Conversions tabs use independent selected-period caches and refresh buttons. Page and landing reports omit query strings; only current canonical sitemap paths are displayable, and unknown labels are withheld before persistence. Page groups sum views only. Local enquiries are counted from retained inbox records using Israel-calendar UTC boundaries, without personal fields. GA4 lead event counts, floating contact clicks and the provider's sessionKeyEventRate:generate_lead are distinct from local inbox counts. The registered GA4 key event is required for the independent conversion report; it does not retroactively apply to historical data. Source/medium and channel conversion rates are provider values. Quality flags and missing rows are not zeros. No new schema or cron. Fixes period refresh query parameter binding and validates the actual storage/cooldown with MySQL. Live provider compatibility still requires verification after deployment.

## Search and AI referrals (stage 5)

Search & AI adds separate Google/Bing search totals, period comparisons, daily graphs and weighted CTR for both providers. Bing average position is unavailable in existing stored rows; no synthetic metric. Page-level search queries and indexing remain in SEO. A dedicated GA4 period cache (ga4-ai-period) filters sessionSource to explicit AI aliases before collection, preventing omission merely because general acquisition top rows are capped. Aliases for ChatGPT, Perplexity, Claude, Gemini, Copilot, Grok and DeepSeek are grouped; generic Google/Bing organic is not AI-attributed. No referrer URL or personal identifier is stored. Weighted lead session rate is only displayed for matching traffic/conversion denominators and complete provider rows. This measures observed referrals/UTM attribution, not AI mentions/citations or total AI-driven traffic. Refresh AI referrals is owner-only and uses existing shared lock/time budget. No new schema, cron or credentials. Live GA4 compatibility still requires verification.

## Data status and export (stage 6)

Data status shows eligible dates, saved data / empty / missing counts, latest dates, last successful snapshot, last attempt and safe error code, plus exact-period quality and current/comparison status. Source selector restricts daily refresh/import to configured traffic sources; period refresh is independently whitelisted. CSV is owner-only, aggregate-only, scoped by selected section/date/comparison, excludes raw withheld labels and affiliate data, and escapes spreadsheet formulas. Export includes raw GA4 fraction values for rate metrics and source date labels; it is a long-format data export, not a copy of displayed cards. Daily cron remains at 04:00/16:00 UTC; exact-period caches are on demand, not scheduled. No schema or credentials change. After deploy, enable `ga4-expanded` in private analytics-schedule.json and confirm existing GA4 token, report compatibility, sitemap access, data freshness, mobile display, and real CSV download. Historical data depends on providers and retained inbox records; missing/empty is not a measured zero. Check actual cron logs after deployment. No new GitHub scheduled workflows.

## Affiliate stage 1: opt-in detailed aggregate collection

Existing reports, date cutoff (2026-12-01), schema, tokens and cron remain unchanged. The private CLI `php bin/affiliate-detail-check.php YYYY-MM-DD` uses the configured project/publisher and regions to test expanded endpoints with the shared collection lock, without storing report data or printing raw fields, identifiers or credentials. Select a completed date with activity if possible. EMPTY is not proof of non-empty response compatibility. TP grouping by campaign_id and sub_id must be verified against the live account; incomplete or oversized (>1000 groups) responses are rejected. Awin detail remains publisher-wide, regional clicks and transaction commissions are separate.

After successful live checks, independent optional boolean flags in the existing private analytics-schedule.json enable `affiliate-tp-expanded` (tp-detail) and `affiliate-awin-expanded` (awin-partner-detail, awin-sales-detail). Default false. Shared scheduling budget and 90-day rolling collection, separate failure groups for detail, no new cron. Legacy UI remains unchanged; detail appears in provider monitoring. Use dry-run to verify flags. Optional private affiliate-tracking-labels.json is a JSON array of explicitly approved non-personal SubIDs (max 2000, ASCII identifier <=100 characters, mode 600). Unapproved labels are combined into an unattributed bucket per campaign. No raw unknown labels or individual transaction identifiers are persisted. Populate a verified registry-based allowlist before collecting attributable historical data; re-collect dates after updating the list. Later stages add registry generation, richer history and reporting. No production API test in CI.

## Affiliate stage 2: Overview
Affiliate uses independent date presets (clamped to 2026-12-01), optional equal-duration previous period and daily/weekly/monthly grouping. It reads legacy reports, so expanded collection is not required. TP project metrics preserve paid/processing/cancelled actions and exact USD totals; ratios are same-period reported-action indicators, not tracked conversion cohorts. Awin regional traffic and publisher-wide transaction counts/commissions remain separate; currency series are never added together. CJ posting records are not unique sales. Changes require complete measured coverage and exclude the two most recent dates. Missing/empty reports remain gaps; incomplete buckets and ratios are withheld. No new requests on page load, no new cron, no storage migration. Legacy detailed reports and account balance/payment cards remain available below Overview. 

## Affiliate stage 3: Partners
The Partners tab reads opt-in detail snapshots by configured source/property. Separate TP project, Awin regional traffic, and Awin publisher commissions tables; exact monetary aggregation, currency separation, no inferred zero for absent partner rows. Search, category/network filters, bounded sorting and coverage-gated same-scope EPC and comparisons. Five TP campaign names verified from site widget/link configuration; unknown IDs remain visible as IDs. Optional private `affiliate-partners.json` (mode 600) accepts an array of objects with `network` (tp/awin), `id` (numeric string), `name` (verified company label), and `category` (accommodation/tours/transfers/cars/connectivity/other). No provider metadata fetch or link changes. CJ advertiser details are not collected. No schema changes or new cron; live capability checks and activation remain necessary.

## Affiliate stage 4: Pages & Categories and Links & Widgets
After the static website and admin deployment, run `php bin/affiliate-inventory.php` in private-admin. It reads canonical sitemap HTML locally with strict bounds, writes an atomic private snapshot, and never visits affiliate URLs or loads widgets. Repeat after website changes (no new cron yet). Exact visible TP SubIDs from the verified local inventory are approved for collection; unknown opaque short-link labels remain unattributed. Build before activating TP detail to preserve attribution. Match campaign and visible SubID to an unambiguous page; only one target gets link-level metrics. Shared labels across pages or unknown labels stay unattributed; repeated placements on one page are counted without double-counting reports. Current HTML cannot verify historical placement changes, client-only widgets, opaque embedded SubIDs, remote reachability or actual bookings. No external traffic is generated. Pages reuse saved GA4 Content report for exact dates; missing/limited views are labeled. Awin and CJ page attribution, remote broken-link checks, and metadata for opaque short links are not available at this stage. No website-link edits, new credentials or schema changes.

## Affiliate stage 5: Transactions and Finance
Transactions lists daily aggregate status counts and original-currency commissions, not individual order records. Recheck selected dates uses the existing owner-only CSRF POST, lock, short web budget, and cooldown, and replaces valid transaction-date snapshots rather than counting status changes as new transactions. Existing rolling 90-day cron continues; additionally it revisits saved dates with pending TP/Awin (and new CJ) activity aged 90–365 days on the existing monthly cadence, including configured detail sources. Dry-run remains DB/API-free and does not enumerate these database-dependent dates. Older dates, dates with no saved pending records, and provider limitations may require explicit recheck; no separate amendment-date or transaction-level ledger. Finance distinguishes commissions, latest account balance, expected payout, and network-reported account payments. Latest balance is independent of selected range; payment history uses date-filtered monthly totals and per-currency charts. Approximate ILS display only uses the existing local Bank of Israel USD/EUR snapshot when valid and <=7 days old; no historical rate, no currency aggregation, no bank reconciliation. Awin/CJ balance and payout APIs are not connected. No new cron, schema, secrets or public requests.

## Affiliate stage 6: maintenance and launch
Data status shows configured sources, saved coverage, safe latest attempt status, inventory age and tracking limits. Source-scoped Refresh handles today/yesterday; Import missing dates uses the existing shared lock and budgets, skips prior successful/empty attempts, never recreates historical balance snapshots, and clamps to the affiliate cutoff. Transactions Recheck selected dates remains separate. Pages Refresh GA4 views shares the existing exact-period content cache. All seven tabs export owner-only aggregate CSV, with formula-injection protection and original currency. Existing notification monitor remains the collection monitor. Before enabling detail: deploy admin; rebuild inventory using `php bin/affiliate-inventory.php`; probe a completed date with `php bin/affiliate-detail-check.php YYYY-MM-DD`; enable independently verified flags in analytics-schedule.json; run batch dry-run then live refresh; validate Data status and exports. Inventory must be rebuilt after website changes. No new schema or cron. CI uses fixtures, not live credentials.

### Google generative AI search (initial daily integration)
After validation and deployment add `"gsc-ai":true` to the existing private analytics-schedule.json (leave all existing keys). Uses the configured GSC property and same read-only token, cron, manual history and daily storage. Separate source `gsc-ai`, web search only, `scope: generativeAi`, historical start 2026-05-18. No position metric, no double counting; coverage, CSV and source-specific refresh in Data status. Search & AI shows daily metrics and comparison, and recognized AI referral session share when compatible exact GA4 reports exist. Before enabling confirm Google property access, a completed date with AI activity, and scheduled/manual refresh. Page/country/device breakdowns and referral landing pages are deferred. See https://developers.google.com/search/blog/2026/12/search-console-api-ai-platforms.

### AI detail reports
Search & AI adds two independently cached selected-period reports, on demand via Refresh Google AI breakdowns and Refresh AI referral detail. The former queries finalized GSC AI data by page (auto/byPage), country and device (byProperty), clamping dates to 2026-05-18. The latter uses one GA4 batch with source + landing page and source + date; both require existing configured sources. Only sitemap-approved paths and recognized aliases are retained; withheld labels are excluded from CSV. The old snapshots remain valid. Detail refresh uses the existing owner-only POST, lock, rate limits and safe status. Top-row limits and missing rows are not exhaustive or zeros. Verify live GSC and GA4 paired dimensions before use.

### Search Queries (stage C)

The owner-only Analytics Search Queries tab uses independent on-demand period snapshots: gsc-query-period (top 500 site queries, property aggregation), gsc-query-pages-period (top 1,000 query/page pairs, page aggregation, published sitemap paths only), gsc-brand-period (official classification, eligible ranges from 2026-02-21), and bing-query-period (latest provider reporting date from GetQueryStats, up to 500 queries, not a date-range report). Each refresh uses the existing POST CSRF protection, shared lock, cooldown, read-only credentials, time budget and storage. No new schema or cron. Google uses finalized overall web search (includes generative AI); rows are not exhaustive. Comparisons show matched reported queries only and suppress unsettled periods; missing is not zero. Page matches use a separate capped query and may be missing even for visible queries. Bing's snapshot is labeled with its actual returned date and is not compared to Google period data. CSV is owner-only and formula-escaped, with actual Bing report date; avoid distributing potentially sensitive search terms. Data status exposes separate attempts. Brand classification may be unavailable for the property; it cannot block ordinary query refresh. Verify live response shapes after deployment. Official references: https://developers.google.com/webmaster-tools/v1/searchanalytics/query and https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.querystats .

Stage C live corrections: Bing GetQueryStats is allowed up to 20 seconds within the existing 25-second shared web budget and up to 8 MiB (other endpoints unchanged). Safe transport_timeout / transport_size distinguish the relevant failure causes without exposing a URL, token or response. The latest Bing snapshot uses a fixed internal storage identity, reads older compatible caches, preserves previous data after empty/failed responses, and rejects regressions in provider date. Data status and CSV show actual provider dates rather than selected Google dates. GA4 conversion rates accept bounded decimal/scientific FLOAT strings, and unapproved source labels are withheld before strict parser validation. invalid_response_rate and invalid_response_conversion are bounded diagnostic categories. Source-specific quality distinguishes top-row caps and local filtering; old combined GA4 AI flags remain explicitly ambiguous until refreshed. Google empty brand classification is a provider response, not a zero or a request to keep refreshing. Comparison shows the count of matched queries and explicitly states why it is unavailable. These changes do not verify the live provider response until the owner refreshes after deployment.

Bing query validation: dated rows are grouped before metric validation, so invalid metrics in earlier buckets do not invalidate the latest bucket. Missing/invalid dates fail explicitly rather than silently claiming the latest date. Valid latest rows are retained; invalid or conflicting rows are excluded with counts and identical duplicates removed. A fully invalid latest bucket fails, preserving the previous snapshot. `bing_query_json`, `bing_query_envelope`, `bing_query_row_limit`, `bing_query_date`, `bing_query_label`, `bing_query_metrics`, `bing_query_duplicate`, `bing_query_no_valid_rows`, `bing_query_storage`, and `bing_query_older` are bounded diagnostic codes. No raw response, search terms from rejected rows, URL or credential is logged. Actual cause remains to be established by live refresh.


## Stages E–H: content groups, opportunities and main Overview

### Content groups (E)
The Content tab joins saved exact-range GA4 content, Google page search, Google AI page breakdown and recognized AI referral landing reports to the current canonical sitemap. The independent `gsc-page-period` uses overall web search, page aggregation, finalized data and a 1,000-row limit. It shares the existing GSC property and credentials. GA4 page views, landing sessions/engaged sessions, lead events and retained inbox enquiries have different attribution dimensions. Group rates are weighted from their underlying counts, and search position is impression-weighted. Views share refers to returned rows including the unattributed bucket, not all site traffic. Active users are not summed across pages. The additional page-metrics table retains active users and engagement duration without duplicating the group drilldowns. Unknown paths are not exposed; missing rows remain unknown. Do not add Google AI metrics to overall Google metrics. Click a group name to open its page breakdown.

Refresh content, Refresh Google search pages, Refresh Google AI breakdowns and Refresh AI referral detail are independent owner-only exact-period refreshes. A report for one range does not supply another range.

### Content and SEO opportunities (F)
Opportunities and main Overview share the same rule evaluation. Findings are editorial suggestions, not verified faults, forecasts, or automatic changes. Eight screening rules: low CTR (>=200 impressions; CTR <3% at position <=3 or <1% above 3 through 10), ranking potential (>=150 impressions; position 4–20), search decline (>=20 prior clicks, >=10 lost and >=25% decline in matched settled uncapped reports), query coverage (>=100 impressions, position 8–30 and CTR <2%), potential overlap (at least 150 qualifying returned impressions, two pages with >=50 and >=20% each), landing engagement (>=50 sessions and >=15 percentage points below weighted category peers; at least two other pages and >=100 peer sessions), index error/exclusion (current cached inspection within seven days), and missing/overdue whole-page review (over 180 days). Priorities use the existing rule-specific thresholds. Query evidence is not proof of missing content or cannibalization. Index and review evidence are current snapshots, independent of the reporting range. Counts describe findings rather than unique pages; zero from partial evidence does not prove absence. No usable evidence is shown as unavailable.

The table filters category, type and priority. Export matching findings (CSV) uses the common 12-column analytics export, includes two rows per matching finding (priority/evidence and suggested action), all matching pages regardless of pagination, and one status row when empty or unavailable. Raw query terms and related page pairs are omitted from this export. Existing owner authorization, audit logging, spreadsheet formula escaping and private cache headers apply. The export is not a task tracker.

### Main Overview (G)
Performance uses saved daily reports and retained inbox records. Enquiry changes compare completed Israel-local calendar days of equal length. Search Performance, Content Opportunities, Top Content Groups and AI Visibility appear in Performance Insights; significant changes are bounded to three displayed findings. Operational Attention required remains separate. Exact-range reports take precedence, including explicitly empty snapshots. When no exact report is saved, the fallback considers up to 25 saved keys ending no later than the requested end; among reports within 14 days of the newest saved ending date, it prefers a similar duration. The displayed fallback range and navigation link use the actual dates. Opportunity rules share one anchor range: an exact range if a relevant exact report exists, otherwise the newest ending date among selected fallback candidates. Other reports are read for that same anchor, not combined across different ranges. Group rankings use returned current-sitemap views only. Google AI daily totals and GA4 AI referral snapshots have separate coverage and may have different periods; do not combine them. Coverage limitations remain visible. Overview never calls provider APIs or runs a refresh.

### Final quality policy (H)
For gated saved-period comparisons, current and prior snapshots must contain data, share the reporting timezone, and have been collected on or after local midnight of the end date plus four days for Google search and three days for GA4. A provisional snapshot does not become settled merely because the date advances. These are conservative application rules, not a provider guarantee of finality. Daily traffic/search comparisons also check the collection timestamp of each matched day, with four-day Google and three-day other-source gates. Overview compares the corresponding settled leading days, not full provisional totals. Existing affiliate reporting remains separate. Recollect an affected historical exact-range snapshot using the appropriate refresh button when the date gate is met; daily history import skips already collected days, and the regular rolling scheduler handles recent daily rechecks. Do not repeatedly refresh an explicitly empty brand report.

CTR and other rates compare in percentage points; position change is in positions. Capped or incomplete search group reports cannot establish group changes; matched canonical Google page rows may still support page-level comparisons below the provider cap when only local labels are withheld. Group deltas remain conservative for unattributed/limited reports. Invalid stored snapshots are isolated in supported read-only views and strict collection/status validation is retained. No data deletion or storage migration is performed.

### Post-deployment verification and remaining boundaries
- Verify the main Overview at 7, 30 and 90 days, and Today. Confirm dates, settled comparisons, fallback labels, unknown versus zero, and links to matching Analytics periods.
- In Analytics, inspect Content groups and page drilldowns on desktop/mobile, Search & AI, Search Queries, Opportunities, and Data status. Confirm actual provider update timestamps, category/type/priority filters and downloaded filtered CSV; check a period with no matching findings.
- If a comparison is absent, check both dates, collection timestamps, timezone, coverage and quality flags before requesting refresh. Exact snapshots are on demand; daily collection continues with the existing cron and locks. Do not infer a provider outage from missing data.
- Confirm owner-only Analytics and Affiliate access, existing non-owner module restrictions, CSRF and audit behavior, and the actual admin deployment/endpoint security checks. CI uses synthetic data and disposable MySQL, not production credentials or authenticated visual inspection.
- Bing AI citation/visibility is intentionally deferred; ordinary Bing search and latest query snapshot remain available. Google Business Profile is outside this implementation. No new paid service, credential, schema, scheduled job or automatic content edit is introduced.

Overview alert policy: Attention required renders only when actionable operational findings exist. Routine expired consent/rate-limit records remain visible under Cookie consent; failed or overdue retention tasks remain actionable through Scheduled tasks. Content review backlog remains in Content and System status; missing or unconfigured checks and running groups are summarized in System status, not in the top alert. Other existing operational alerts remain enabled. No retention cadence or data deletion behavior changes.


## Microsoft Clarity (optional)

Generate a project Data Export API JWT for Israel Taxi & Travel (ztq3d2z28z).
Create private-admin/clarity-token.txt outside public_html, mode 600, containing
only the token. Never commit it or pass it in a URL or command argument. No
database migration or new cron is required. The existing scheduled analytics
batch and owner-only Analytics > Clarity > Refresh Clarity action collect
overall, URL and Device snapshots, at most one attempt per scope per fixed
12-hour UTC window starting at 04:00/16:00. Normal scheduled runs use six
requests per day; manual attempts near UTC day boundaries can use up to nine
within a UTC calendar day. Other consumers share the provider's ten-request
limit. Failures
consume the attempt; retry in the next window. The same private batch lock
protects cron and manual collection. Missing token leaves the source disabled.
The first live call must verify the actual provider field shapes and units.
Private snapshot files are written atomically, mode 600 in clarity-snapshots
(mode 700), retained for approximately 90 days. Only allowlisted aggregate
numeric fields and canonical public path/device labels are persisted. Query
strings, fragments, other origins and private paths are excluded, not merged.
The UI shows latest successful data separately from latest attempt; empty or
failed reports do not overwrite prior usable data. API windows are rolling
24 hours, overlap, and are not calendar dates or summable. No historical
backfill or recording/heatmap download is supported. The separate section
does not use the GA4 date filters or CSV export. Active time is shown without
unit conversion pending live verification.

Reference: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api
