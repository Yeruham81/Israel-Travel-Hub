# Content inventory

The Content module shows exactly three calendar dates per canonical page: Published, Updated,
and Last reviewed. It does not edit site markup, perform fact checks, schedule reviews or call AI APIs.
The public website continues to display only the existing update label.

The source of truth is `src/data/content-dates.json`. The existing static deployment workflow
copies a versioned snapshot into `private-admin/content-dates-snapshot.json` before recording
the verified deployed commit. The admin module checks the commit and exact sitemap coverage.
Missing or mismatched snapshots produce an unavailable state; they do not substitute invented dates.

The list is read-only; edit dates together with editorial work in GitHub. Use the existing deploy
process to publish changes. No database migration or extra credentials are needed. Owner and admin
roles may view and export the filtered list. Unknown reviews are displayed as Not recorded and
are blank in CSV. They sort first when sorting by last review, regardless of direction.

Freshness is calculated at request time from calendar dates in Asia/Jerusalem: 0–90,
91–180, and over 180 days, plus missing review dates. The review summary cards filter the
list and respect the search and category; date-type and age filters also apply to CSV export.
Age indicators are maintenance priorities, not assertions that information is incorrect.
No new date fields, background tasks, or database changes are required.
