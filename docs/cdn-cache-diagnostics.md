# CDN & Cache Diagnostics

## Scope and initial configuration audit

The December 4, 2026 production .htaccess supplied by the site owner defines
the following browser cache policy. The diagnostic copies only the relevant
path patterns and expected headers; the uploaded file itself is not added
to the repository or deployed.

| Resource | Expected policy |
| --- | --- |
| Eight-character hashed filenames directly under /assets/ | public, max-age=31536000, immutable |
| Images, fonts and favicon matching the media rule | public, max-age=2592000 |
| robots.txt and sitemap.xml | public, max-age=3600 |
| /data/*.json | public, max-age=300, must-revalidate |
| Public page routes, consent-embed.js, maps/widgets HTML | no-cache, max-age=0, must-revalidate |

Unmatched paths are reported as unclassified rather than assumed to have a
particular policy. The live response may differ because of additional server
or CDN rules. Expires, Vary, ETag, Last-Modified, Age, status, edge ID and
upstream timing are recorded. The old QUIC.cloud comment is not operative.

The reported Hostinger settings are: CDN enabled; image optimization,
development mode and automatic server cache disabled; no configured country
or IP blocking. These are user-reported settings, not retrieved through an
authenticated Hostinger API. No changes are proposed until measurements.

Vite generates assets using content-dependent names. The build configuration
includes a chunk hash policy for generated preload changes. Deployment uses
rsync without general deletion, excludes .htaccess and server-managed API
files, and retains three successful backup manifests; obsolete generated
assets are eligible for removal only after the existing grace period and
dependency checks. No explicit CDN purge is present in the inspected
deployment workflow. These facts do not establish Hostinger's actual cache
retention or effective TTL.

## Run

The CDN & Cache Diagnostics workflow runs on a relevant pull request from
this repository and can be run manually after it is available on the
default branch. It requires no deployment credentials, write permission,
server login or cache purge. Do not merge this diagnostic PR merely to
obtain the first report: the pull request itself triggers the workflow.

The live job samples ten representative pages plus up to four sitemap
pages, discovers same-origin resources from public HTML and CSS, and
chooses up to six URLs per resource class. It makes ordinary repeated GET
requests without cache-busting or forced revalidation. Requests are serial,
with a half-second delay, a maximum of 220 requests and an elapsed-time
budget. It stops on HTTP 429 or three consecutive network errors. Partial
reports are kept. Public exchange-rate API is read-only; admin and form
submission endpoints are not tested.

Review these artifacts:
- cdn-public-diagnostics: raw request CSV, JSON, Markdown summary and
  redirect chains; first versus repeat status, same-edge repeat HITs and
  repeat MISS observations.
- cdn-build-baseline and cdn-build-target: SHA-256 and file sizes of static
  assets in independently rebuilt exports.
- cdn-build-comparison: Markdown, JSON and CSV comparing unchanged URLs,
  changed bytes at the same URL, new URLs containing identical bytes, and
  additions/removals.

The initial build comparison uses pre-Fares main commit
cee363eeb6a1286b8aaa9421b7663795d9b4469d and the pull request's main base
revision. Manual runs accept a full baseline commit SHA and compare to
the selected revision. These are source-based rebuilds, not a measurement
of historical cache contents. Build differences alone cannot prove a purge.
The build jobs do not deploy, and the public diagnostic requests can warm
the existing CDN naturally.

## Interpretation

Treat MISS followed by HIT as evidence of reuse for the sampled URL and
edge, not a site-wide guarantee. A first request is not known to be cold.
Requests on different edge IDs must not be conflated. Persistent same-edge
MISS on cacheable resources is worth investigation, as are mismatched
Cache-Control headers or immutable URLs with changed bytes. DYNAMIC is
expected for the current revalidating HTML policy, subject to provider
behavior. Missing CDN headers or incomplete samples must be reported as
such. TTFB includes connection and TLS setup from the runner; this is not
a browser LCP test or a multi-region traffic census.

Redirect checks cover canonical host, scheme, slash, index.html and
representative legacy paths. The diagnostic does not change redirects,
rate limits, security rules, CDN configuration or production files.

## Stage 3b: JavaScript chunk stability

Inventory now captures emitted asset-name references in JavaScript chunks.
Only exact filenames or unique filename families are paired. A second
digest normalizes references to uniquely identified asset families, so
reference-name-only changes can be distinguished from other emitted-byte
changes. The analysis ranks candidate change roots by transitive reverse
references and reports ambiguous or unpaired chunks separately. It does
not claim that filename references are necessarily executable imports or
that emitted-byte differences prove particular source-module edits.

The workflow also rebuilds the target commit a second time independently
as a reproducibility control. The target-repeat report is under
build-report/repeat-control. Compare baseline-to-target differences with
same-revision rebuild differences before proposing changes to chunking.

## Stage 3c: focused repeat experiment

Pull requests now use the focused live mode by default. On a manual run,
set focused to false to use the original broad scan. Focused mode discovers
resources from three public pages and one stylesheet, then requests up to
seven cacheable resources (CSS, two JS, hashed image, two fixed images,
font) sixteen times each, serially with a one-second delay. It retains the
220-request and elapsed-time safety limits and stops immediately on HTTP
429. It does not attempt to pin CDN edges or bypass the provider.

The new focused-cache JSON/Markdown and focused-pairs CSV compare each
successful request with the last successful request for the same exact
URL and observed edge, even when requests to other edges intervened.
They report cache transitions, time gaps, observed Age/ETag changes,
same-edge warm-candidate HIT/MISS counts, and median TTFB, total time and
reported upstream time per status. A previous MISS/HIT/EXPIRED is only
a candidate for cache reuse, not proof of cache population. Missing edge
IDs and timing samples are kept separate. Short experiments do not
establish full TTL or site-wide cache ratios.
