# Content editor — phase 1: source discovery

The canonical content dates registry currently contains 125 pages. The static HTML is a build
artifact and is not an editable source. This phase adds a read-only source inventory derived
from the same route declarations as the sitemap. It validates exact content-date coverage and
records literal local imports (including literal dynamic imports), transitive dependencies,
and reverse page references. Run `node scripts/admin/content-source-inventory.mjs` in a
checkout with installed dependencies to emit JSON. Full Project Validation tests the inventory.

This is a discovery graph, not proof that a particular field is rendered on each page.
It excludes the root/layout as entry pages, does not trace runtime-computed imports, and does
not provide symbol-level usage, global layout effects or an editable allowlist. Shared sources
must be reviewed before writes are enabled. Generated sources must not be edited.

Next phases: integrate read-only source selection in Content, establish a reviewed editable
field/file policy, enforce owner/admin permissions and CSRF, implement conflict-safe GitHub
draft branch writes and compare views, validate before explicit publication, then track
deployment and audit history. Do not expose arbitrary file writes or raw executable source
editing using the existing production SEO token. Review credentials and branch restrictions
separately. Published/Updated/Last reviewed dates retain their existing independent semantics.

No production admin or frontend behavior is changed in phase 1.

## Phase 2 — authenticated read-only source viewer

Content adds an Actions/Edit link for each canonical page, preserving date filters and CSV.
A private, commit-tagged inventory is deployed before the existing verified commit marker.
Source code is loaded from the public repository at the exact deployed SHA via a bounded,
credential-free HTTPS request to a fixed host. Only mapped route, data, component and metadata
files passing the server-side path policy can be selected. Generated files and special
registries are excluded; shared dependency counts are conservative, not field-level usage.
Published HTML is read locally as escaped text, never executed or saved. Both views fail
closed on an invalid page or changing deployment. No source write endpoint is introduced.
A verified static deployment and separate admin deployment are required before live use.

## Phase 3 — local source working copy

Source mode offers direct editing, literal find/replace of the selected match, a bounded
line-region comparison and reset. Published HTML stays read-only. All edits are confined
to browser memory, with a leave-page warning. No storage, requests, commits or publication
occur. The comparison displays literal text, not executable HTML. This is not yet a
structured field editor or a validated source patch; phase 4 must establish the write policy
and server-side validation before accepting changes. The local editor is not an authorization
boundary. No production credentials are changed.

## Revised scope — text only (owner approved)

Supersedes the free source editor from phase 3. The default Edit view now presents extracted
text in document order, without preconfigured content fields. Source and HTML are read-only.
A private index of literal text nodes from the canonical static export is tied to the deployed
commit. Matching fragments are searched across all indexed pages, with adjacent context,
occurrence counts, current-page default and all/selected-page choices. Proposals are held
only in browser memory. The index is not a browser visibility measurement: CSS-hidden and
client-only states, attributes and phrases split across text nodes are not fully covered.
No write or source transformation is enabled. A later phase must prove source mapping and
page-specific isolation (including hydration and shared data) before accepting changes;
never silently write a shared source when only one page is selected.

## Phase 4a — conservative text-patch planning (not a write endpoint)

The standalone planner builds an in-memory candidate patch for an exact indexed occurrence.
It currently recognizes only unambiguous JSX text and direct string-valued data properties,
rejects overlapping edits, and refuses a shared source unless every known consumer is selected.
The expected complete text index is calculated from the selected occurrences; verification
rejects any unexpected change on any canonical page. A separate main-element structure
comparison detects changed element tags and attributes (including link destinations).
These are building blocks, not a complete publication guarantee: the planner is not yet
connected to the admin or invoked against a rebuilt candidate site. The dependency graph
is conservative and incomplete; shared-source isolation, generated/dynamic data, hydration,
metadata and structure verification at build time still need explicit implementation.
No credentials, GitHub writes, or changes to live page content are introduced.

## Phase 4b — isolated real-build probe

Full Project Validation now tests a unique Masada heading using the real source inventory
and planner. It saves the baseline text index and main-element structure fingerprints,
rebuilds the complete static site with one temporary text change, and verifies the exact
expected text of every canonical page plus the unchanged main-element tags and attributes.
The workflow restores the original source file and baseline build output on exit before
any subsequent fare probe. This is a test fixture, not a general draft publication pipeline;
shared-source isolation, dynamic states, metadata, hydration and admin saving remain open.

## Phase 4c — route-isolated shared JSX text

A shared component's unambiguous JSX text node can now be replaced by a plain-text
EditorialPageText component whose explicit per-route overrides are selected through
the TanStack router, not the browser DOM. It returns a string and adds no HTML element.
The real-build probe additionally edits one hotel category page while other consumers
of the same heading must keep their original text and structure. Both modified component
files are restored after the CI-only probe. This does not yet support partial updates of
shared data properties, repeated edits of generated overrides, or actual browser hydration
verification. The planner remains disconnected from admin writes.

## Phase 4d — repeat edits of generated route-specific text

The planner recognizes its own exact imported EditorialPageText component and parses only
literal original text and explicit canonical-path string overrides. It can update an existing
override, add another page override, or remove an override by restoring the original text.
Unselected overrides are preserved. Arbitrary JSX expressions, spread properties and
duplicate or invalid override keys are not accepted as editable source.
The CI-only real-build probe now prepares a second edit from the first rebuilt site's index,
rebuilds again and checks the complete expected text and original structure fingerprints.
Shared data isolation and admin persistence are still not implemented.

## Phase 4e — independent values in shared data files

The planner no longer requires every importing route to be selected for a direct string-valued
data property. Instead it requires all exact matching indexed occurrences to have the requested
replacement, even when several occurrences are on one page. Unrelated data values can therefore
be edited in shared files, subject to the exact full-site rebuild and structure verification.
A real-build probe changes an introductory phrase in the shared airport journey guide data,
in addition to the existing JSX tests, and restores the file afterward. A truly shared data
value with unselected matching occurrences remains blocked; no context-dependent module
mutation or unsafe data cloning is introduced. Indirect rendering effects still require the
candidate rebuild; this planner must not be used alone as a write authorization boundary.

## Phase 5a — owner-only GitHub request drafts

The admin can now save a draft request on a new content-draft/<random-id> branch, using a
separate optional private github_content_write_token. The server reconstructs exact
occurrences and scopes from the deployed text index, rejects repeated fragments and
overlaps, checks MAIN and deployed SHA before creating the ref, and audits the confirmed
branch and commit. Only the fixed content-drafts/request.json file is written; no executable
source, MAIN updates, PR creation or live publication are performed. Draft JSON is stored
in the public repository, so only intended public website text should be submitted.
The UI retains unsaved changes on errors and reports the confirmed GitHub branch.
The next phase must consume this request in a trusted build pipeline, generate and verify
the source patch, and permit publication only after approval. Until a separate private token
is configured, the draft-save button is unavailable.

## Phase 5b — read-only validation of saved drafts

The manual Validate saved content draft workflow runs only on MAIN. It fetches the draft
ref without checking it out, requires exactly one parent matching the trusted base and
only the fixed request JSON as its diff, and checks its size and file mode. The strict
request schema feeds the existing occurrence planner; source files are formatted and
then checked through lint, TypeScript, functional tests and a full static rebuild.
Verification requires the same base, unchanged request, exact candidate source hashes,
only intended tracked files, identical unselected text and original main structure.
The workflow uploads a review patch and the exact base/draft references only after
freshness checks; it has read-only repository permission and never publishes or merges.
The existing full-site probe uses the same request validator and planner. The new manual
workflow requires MAIN installation and a real saved draft for end-to-end validation.

## Phase 5c — validation dispatch and status from the editor

An owner can request validation and manually refresh its status from the saved draft
panel. The URL retains the branch and commit so a reload can recover the status. Every
lookup checks the exact draft ref, single parent, workflow title and MAIN base; stale
drafts cannot be dispatched. The workflow takes an immutable draft SHA in addition to
its branch. The separate content token needs Actions write as well as Contents write.
The endpoint never updates a branch or publishes anything. Status discovery uses the
latest 100 manual runs of this one workflow; older runs may need GitHub history.
A session cooldown reduces duplicate dispatch while GitHub indexes a new run.
Live API dispatch and the manual workflow still require a deployed installation.

## Phase 6a — prepare an explicitly approved review

The owner-only Prepare pull request action requires a fresh successful validation of the
exact draft and run ID. A separate workflow runs from MAIN, checks the run provenance,
original parent, immutable draft, and artifact identity. It applies only a verified
patch modifying existing regular allowed source files, without executing candidate code.
It creates a deterministic review branch (never force-pushes), opens a PR and explicitly
dispatches Full Project Validation on the review branch, because bot-created PR events
may not start ordinary checks. No merge, date update, or production deployment occurs.
The owner must review and merge the PR explicitly only after the required checks pass.
GitHub repository settings must allow Actions to create pull requests and dispatch
workflows; MAIN branch protection and the existing deployment gate remain required.
The review status is shown in the editor; successful preparation links to the PR search.
This workflow has not yet run with a real draft on MAIN.

## Phase 6b — published text history and conservative restoration

A successful validation exports a before/after receipt. Review preparation verifies its
identity and correspondence to the draft and commits it as a separate JSON record alongside
the source patch. Deployment builds a bounded private snapshot from the deployed checkout,
so unmerged drafts do not appear as published history. The editor shows up to 50 changes
for the current page (full receipts remain in GitHub). A restore button loads the original
text into the existing editor only if the complete replacement node is uniquely identifiable
in the current index, with matching tag and region. The owner still chooses scope, saves a
new draft, validates, and approves review; no whole-file revert or date change occurs.
Ambiguous, changed or oversized text requires manual review. History starts with changes
published using this mechanism; earlier edits are not reconstructed automatically.

## Final review — production-path validation and remaining gates

The development branch's real-build probe now generates a genuine draft request, runs
the production prepare/format/verify CLI, checks the emitted history receipt and repeats
an edit against the formatted source. The site-specific fixed-text probe is confined to
the editor development branch so future legitimate changes to those sample headings
cannot block unrelated PRs. Manual checks on content-review branches use the ordinary
functional regression and static-export gate. Failed/cancelled/timed-out validation
or review preparation may be retried explicitly; successful or active runs are not
re-dispatched. No automatic merge is introduced.

Before enabling credentials, verify that MAIN rules enforce the intended approval and
required-check policy and that Actions may open PRs. A fine-grained token with Contents
write and Actions write is repository-scoped, not path-scoped; application endpoint
restrictions do not replace repository enforcement. Existing SEO/fare writers use MAIN
directly, so do not silently change branch rules and break those features.
The editor remains conservative: multiline JSX, computed text, ambiguous sources,
and partially selected shared data may be rejected. A passing development test does
not prove universal text-edit coverage or actual production dispatch/PR creation.

The production-path probe exposed pre-existing tracked build-generated drift. The draft
CLI now permits only three explicitly identified generated files at baseline, hashes
their actual built contents, requires an identical generated snapshot after the candidate
build, and restores only those files to HEAD after all rendered output checks. Any
unrelated authored modification or generated output difference still fails validation.
The exported Git patch contains only the verified authored changes.

## Isolating shared data text

The page-specific plain-text registry permits selected-page overrides at shared Guide
render boundaries without modifying provider records, URLs, IDs, or HTML. Existing
overrides remain editable and can be removed by restoring their original text.
The planner preserves direct data-source edits when every occurrence is selected and
there are no existing overrides. For partial edits it requires the mapped registry;
the exact full-site rebuild remains mandatory. Data text rendered outside supported
boundaries, ambiguous source values, or unintended duplicate changes fail closed.
The real Eilat Expedia summary is included in the isolated draft build probe,
including restoring its original value on the next build.


## Phase 7 — owner-approved publication from CONTENT

Save & validate automatically starts the draft workflow and prepares review after
successful validation. The UI polls status while the draft is open, with manual retry
for failed runs. The owner explicitly confirms Publish changes. PHP can dispatch only
the trusted MAIN publication workflow after verifying the exact fresh draft, review
branch and final validation. The workflow reconstructs the original verified patch
and history from its validation artifact, compares the complete Git tree with the
review candidate, checks the open PR and successful final run, and fast-forwards
MAIN without force. A changed MAIN cannot be overwritten. No arbitrary PR merge
or MAIN ref API write is exposed to PHP.

The Actions token does not trigger ordinary push workflows, so publication explicitly
dispatches Full Project Validation on MAIN with the exact publication SHA. Only its
successful, matching run can activate the existing automatic Hostinger deployment
gate. The UI checks the deployed commit marker before reporting published. A failed
post-merge validation/deployment can be retried on the same MAIN revision; a stale
draft must be recreated. No content dates are changed. Existing repository rules
remain in force; if they prohibit the fast-forward, publication fails closed.
The existing repository-scoped content token needs no additional PR write permission.
Close draft removes the local URL reference, not the audit branches. History restoration
continues to create a new reviewed text draft. End-to-end live publication remains
to be tested after deployment of this feature.
