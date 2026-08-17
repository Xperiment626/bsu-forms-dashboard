# Claude Code build prompt — BSU Forms Dashboard (Sitecore Marketplace app, mock data)

This is the original prompt the project was generated from. Kept for reference — the code has
since moved on in a few places (Next 16 rather than 14, plus the Excel export feature), so the
[README](README.md) is the accurate description of what exists today.

Paste everything below the line into Claude Code in an empty directory.

---

Build a proof-of-concept Sitecore Marketplace app: a forms submissions dashboard for a
university (BSU) that is migrating its website forms into an external system.

IMPORTANT: this POC runs entirely on MOCK DATA. No database, no blob storage, no external
services, no ETL. Everything must run with `npm install && npm run dev` and nothing else.

## Context you must respect

A Sitecore Marketplace app is a normal web app that YOU host. Sitecore loads it inside a
sandboxed iframe in the Cloud Portal and communicates over postMessage via
@sitecore-marketplace-sdk/client. The SDK provides CONTEXT ONLY (organization, site, user) —
it does NOT provide the form data. Form data will eventually come from our own database and
blob storage; for now it comes from an in-memory mock.

## Stack

- Next.js (App Router) + TypeScript
- @sitecore-marketplace-sdk/client for Sitecore context
- Sitecore Blok design system (@sitecore/blok-theme) on top of Chakra UI + Material Design Icons
- Recharts for charts
- No ORM, no database driver, no docker. Zero infrastructure dependencies.

## The single most important architectural rule

Do NOT import mock fixtures into React components. Define interfaces and put the mock behind
them, so swapping in a real database later touches one file:

```ts
interface FormsRepository {
  getTree(): Promise<TreeNode[]>
  listForms(filter: FormFilter): Promise<Form[]>
  getForm(id: string): Promise<FormWithFields | null>
  listSubmissions(formId: string, filter: SubmissionFilter): Promise<Paged<Submission>>
  getSubmission(id: string): Promise<SubmissionDetail | null>
  updateSubmissionStatus(id: string, status: SubmissionStatus): Promise<void>
  getAnalyticsSummary(): Promise<AnalyticsSummary>
  getTimeseries(days: number): Promise<TimeseriesPoint[]>
  getByDepartment(): Promise<DepartmentStat[]>
}

interface StorageAdapter {
  getSignedUrl(blobKey: string, ttlSeconds: number): Promise<{ url: string; expiresAt: string }>
}
```

Provide exactly one implementation of each for now: MockFormsRepository and
MockStorageAdapter. Export them from a single `src/data/index.ts` binding module. Add a comment
there naming what a real implementation would replace.

Every repository read method must accept an `allowedDepartmentIds: string[] | 'all'` argument
even though the mock always passes `'all'` — so per-department authorization later is a filter
argument, not a refactor.

## Keep the API routes

Even though all data is mock, serve it through Next.js Route Handlers under `/app/api/*`, and
have the client fetch from them. Do not import the repository into client components. Reasons:
the route handlers are where real data lands later, and going through HTTP forces the UI to
have genuine loading, empty, and error states instead of rendering instantly off a
synchronous array.

Add a small artificial latency (150–400ms, jittered) in the mock repository so loading states
are actually visible and worth building.

## Extension points — build exactly two

1. `/standalone` — the full dashboard. This is the primary surface.
2. `/dashboard-widget` — a compact tile: 30-day submission count, delta vs prior 30 days,
   and a sparkline. Must render legibly at roughly 400x300.

Do NOT build custom-field, fullscreen, or context-panel routes.

## SDK integration

Create `src/hooks/useMarketplaceClient.ts` following Sitecore's documented pattern:

- Hold the client instance in a module-level variable, NOT in useState — React 18 strict mode
  double-invokes effects and initializing twice breaks the postMessage handshake.
- Config is `{ target: window.parent }`.
- Return `{ client, isInitialized, error }`.
- Retry init up to 3 times with a 1s delay.
- Query `"application.context"` and surface org/site/user in the app header.
- Must degrade gracefully with no parent window (bare localhost): show a clearly-labelled
  "standalone dev mode" banner and continue with mock context, so UI work does not require
  the Sitecore shell.

## Data types (src/data/types.ts)

```
Site          { id, name, hostname }
Department    { id, siteId, name, slug }
Form          { id, departmentId, name, slug, sitecoreItemId, sitecorePath,
                status: 'active'|'archived', createdAt }
FormField     { id, formId, key, label, type: 'text'|'email'|'phone'|'date'|'select'
                |'textarea'|'number'|'file', sortOrder }
Submission    { id, formId, submittedAt, status: 'new'|'read'|'archived',
                data: Record<string, unknown>, sourceUrl }
Attachment    { id, submissionId, fieldKey, filename, contentType, sizeBytes, blobKey }
```

Key design point: `Submission.data` is keyed by `FormField.key`. Forms are heterogeneous, so
there is no field-per-form type. One generic renderer joins FormField (label, type, sortOrder)
against the data record. This becomes a JSONB column later — keep it loose.

## Hierarchy

Store forms FLAT. Hierarchy is a projection over metadata, not a storage structure.
The browse UI is exactly two levels: Site -> Department, with forms as leaves.
Also implement global search across form name, department name, and submission content that
ignores the tree entirely. Keep `sitecorePath` as an alternative grouping option in the UI.

## Mock data generator — this carries the whole demo, invest here

`src/data/mock/generate.ts`. Use a SEEDED PRNG (implement a small mulberry32 or similar) so
output is identical on every reload — charts must not jump between renders. Generate once at
module load, not per request.

- 2 sites: bsu.edu, athletics.bsu.edu
- 6 departments: Admissions, Registrar, Financial Aid, Housing, Athletics, Student Life
- ~18 forms with plausible names (Request Information, Campus Visit Registration, Transcript
  Request, FAFSA Appeal, Housing Application, Parking Permit, Name Change Request, Enrollment
  Verification, Withdrawal Request, Athletics Recruit Questionnaire, Meal Plan Change, ...),
  3 of them archived, with realistic `sitecorePath` values of VARYING DEPTH so the
  content-tree grouping visibly looks messier than the department grouping
- Realistic field sets per form, varying from 3 to 14 fields with appropriate types
- ~1,200 submissions across 120 days with a REALISTIC SEASONAL SHAPE: admissions forms spike
  in Nov–Jan, housing spikes in Mar–Apr, weekday volume clearly above weekend. Uniform random
  noise makes the charts worthless — the shape is the point.
- ~30% unread, unevenly distributed across departments so the backlog chart has something to say
- ~180 attachment records (PDF/JPG/DOCX) with realistic filenames and sizes

ALL MOCK DATA MUST BE OBVIOUSLY SYNTHETIC — clearly fake names and student IDs. This app will
display FERPA-relevant student data in production; nobody should ever be unsure which mode
they are looking at.

## Attachments and the signed-URL round trip

Build the production-shaped mechanism now, against local files:

- Put 4–5 tiny real placeholder files in `/public/mock-files` (a small PDF, a JPG, a DOCX).
  Map every generated attachment onto one of them by content type.
- `POST /api/attachments/:id/signed-url` returns `{ url, expiresAt }` where url includes an
  expiring HMAC token, served by a GET route that validates it and 410s when expired.
- The UI must do the two-step: click download -> request signed URL -> trigger the download.
  Never render a plain `<a href>` to the file. This is the interaction shape that matters later,
  when the API never proxies bytes and the browser fetches blob storage directly.

## Screens (all under /standalone)

1. **Overview** — 4 KPI tiles (30-day submissions with delta, unread backlog, active vs total
   forms, total attachment storage) + submissions-over-time area chart (90 days, daily) +
   top-10-forms horizontal bar + unread-backlog-by-department stacked bar.
2. **Forms browser** — left panel with the Site > Department tree (plus a toggle to group by
   `sitecorePath` instead); right panel lists forms in the selected node with submission count,
   unread count, last-submission date, status badge.
3. **Form detail** — submissions table with columns driven by FormField (first 4 by sortOrder),
   filters for date range and status, click a row to open the submission.
4. **Submission detail** — drawer or page. All fields rendered with proper labels in sortOrder,
   attachments listed with filename/type/size and a download button using the flow above.
   Mark as read/archived, updating optimistically.

## API routes

```
GET   /api/context                              -> resolved app context
GET   /api/tree?groupBy=department|path
GET   /api/forms?departmentId=&q=&status=
GET   /api/forms/:id                            -> form + fields
GET   /api/forms/:id/submissions?from=&to=&status=&limit=&offset=
GET   /api/submissions/:id                      -> submission + attachments
PATCH /api/submissions/:id                      -> update status
POST  /api/attachments/:id/signed-url           -> { url, expiresAt }
GET   /api/files/:token                         -> validates HMAC, serves placeholder file
GET   /api/analytics/summary
GET   /api/analytics/timeseries?days=90
GET   /api/analytics/by-department
```

Note: status updates mutate the in-memory mock, so they persist until server restart. That is
fine and expected — say so in the README.

## Auth — a clearly-marked stub

Route every `/api` handler through a single `requireSession()` helper. For now it just resolves a
mock session. Put an explicit "POC ONLY — NOT PRODUCTION AUTH" comment block on it explaining
that the Sitecore context is resolved client-side and is therefore forgeable, and that
production requires server-side token validation plus per-department authorization.

## Sitecore registration

Include README.md covering: `npm install`, `npm run dev`, then registering the app in Cloud Portal
Developer Studio as a Custom App with deployment URL `http://localhost:3000` and route URLs
`/standalone` and `/dashboard-widget`. State clearly that the app must be opened from inside
Sitecore to get real context, that devtools must be pointed at the extension point iframe
rather than a localhost tab, and that all data is mock with the swap points named explicitly.

## Quality bar

- Blok/Chakra components throughout — it must look native to the Sitecore Portal, not like an
  embedded third-party page.
- Real loading skeletons and empty states, not spinners on white. The artificial latency exists
  so these get built properly.
- Every API call has error handling that surfaces a usable message.
- Charts: readable axes, tooltips, and tabular-nums on anything with digits.
- Fully responsive down to the widget's ~400px width.

Build in this order: scaffold + types + interfaces, then the mock generator, then the API
routes, then Overview, then the forms browser, then submission detail, then the widget.
Get the mock generator right early — every screen after it is only as good as its data.
