# Editorial content dates

`src/data/content-dates.json` is the canonical editable registry of publication, substantive
update and whole-page review dates for public content. It is initialized from the approved historical inventory in
`docs/content-date-inventory.json`; that file is an evidence snapshot, not a second live registry.
The TypeScript reader in `src/lib/content-dates.ts` supplies typed route lookups and validation.

## Editorial policy

- Keep original publication dates for direct continuations, including rewritten or relocated guides.
- Use the first public release date for genuinely new content, not a draft or commit timestamp.
- Review the entire page as one editorial unit. Set `lastReviewedAt` when a comprehensive review
  is completed, even if no change is needed. Leave it null if the date is unknown. Do not maintain
  independent fact, price, or source-check dates.
- Change `updatedAt` only when substantive revisions are published. A partial edit does not imply
  a full-page review. Verify the actual deployment date and correct it if necessary.
- A review without a substantive update does not change Schema dateModified or sitemap lastmod.
  The administration screen must display all three dates, including an unknown review status.
- Do not change dates for image compression, layout, dependency updates, security fixes, tracking,
  shared UI labels, or unchanged data refactoring. Do not use filesystem timestamps or build dates.
- Add a date record for every new canonical route; remove a record when a page ceases to exist.
  Redirects, API endpoints and error pages do not receive independent content dates.
- Keep historical provenance and use the earliest known date when an original date cannot be recovered.

`src/test/content-dates.test.ts` verifies coverage against the actual sitemap route collector and
validates calendar dates, chronological order, provenance, and representative historical examples.

Page update labels, canonical editorial schema and generated sitemap lastmod use this registry.
Source lists retain their reference links and notes, without separate check-date labels.
The Content administration screen reads the private deployed snapshot of the same registry.
Published and Last reviewed appear in the administration screen only; public pages retain their
existing Updated label. Legacy source fields are historical evidence, not a separate review schedule.
Do not maintain or advance those fields as part of routine whole-page reviews.
