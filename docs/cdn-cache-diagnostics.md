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
