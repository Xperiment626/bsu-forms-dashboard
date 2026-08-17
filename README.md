# BSU Forms Dashboard — Sitecore Marketplace app (POC)

A form submissions dashboard for a university that is migrating its website forms into an
external system. Built as a Sitecore Marketplace app: Sitecore loads it in a sandboxed iframe
and supplies context over `postMessage`; everything else is this app's own.

**All data in this POC is mock.** No database, no blob storage, no ETL, no external services.

---

## Quick start

```bash
npm install
```

```bash
npm run dev
```

That's it — there is nothing else to configure. The `dev` script regenerates the placeholder
attachment files, and the mock dataset is built in memory at boot.

Open <http://localhost:3000> for a signpost page, or go straight to:

| Route | Extension point | What it is |
| --- | --- | --- |
| `/standalone` | Standalone | The full dashboard |
| `/dashboard-widget` | Dashboard widget | Compact tile, sized for ~400×300 |

### Other scripts

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run build
```

```bash
npm run mock:files
```

```bash
npm run deps:check
```

```bash
npm run verify:export path/to/export.xlsx "Preferred visit date=2026-08-19"
```

---

## Registering the app in Sitecore

1. In the **Sitecore Cloud Portal**, open **Developer Studio**.
2. Create an app, name it, and choose **Custom App**.
3. Set the **Deployment URL** to `http://localhost:3000` (or your deployed HTTPS origin).
4. Add two extension points with these **Route URLs**:
   - **Standalone** → `/standalone`
   - **Dashboard widget** → `/dashboard-widget`
5. Install the app for your organization.

You do **not** need to grant XM Cloud API access. This app only reads `application.context`
and `host.user`; it never calls Sitecore's content APIs.

### Two things that will waste your time if you don't know them

**Open the app from inside Sitecore, not from a localhost tab.** Loading
`localhost:3000/standalone` directly means there is no parent window, so the SDK handshake
can never complete. The app detects this and falls back to a clearly-labelled **standalone
dev mode** with substituted context — good for UI work, useless for testing the integration.

**Point devtools at the iframe, not the page.** When debugging inside Sitecore, the app is a
nested browsing context. In Chrome devtools use the frame selector (top-left of the Console
panel) to switch context to the app's iframe, or you will be inspecting the Portal shell and
wondering why none of your logs appear.

---

## Architecture

```
Browser
  Sitecore Cloud Portal (parent)  ←── postMessage ──→  this app (iframe)
                                                            │
                                                       HTTPS /api/*
                                                            │
                                              Next.js Route Handlers (BFF)
                                                            │
                                            ┌─── the swap seam ───┐
                                            │   FormsRepository   │
                                            │   StorageAdapter    │
                                            └──────────┬──────────┘
                                     ┌─────────────────┴─────────────────┐
                              Mock fixtures                    PostgreSQL + Blob
                              (active today)                   (phase 2, not wired)
```

The Marketplace SDK supplies **context only** — organization, site, user. It is not, and was
never going to be, the source of form data. That is why mock data costs so little here: the
Sitecore integration surface is small and completely independent of where submissions live.

### Where things are

| Path | What |
| --- | --- |
| `src/data/types.ts` | Domain types — shaped like the tables they will become |
| `src/data/repository.ts` | `FormsRepository` and `StorageAdapter` interfaces |
| **`src/data/index.ts`** | **The swap point.** The only file that names an implementation |
| `src/data/mock/catalog.ts` | Sites, departments, form definitions, seasonality |
| `src/data/mock/generate.ts` | Deterministic dataset generation |
| `src/data/mock/repository.ts` | `MockFormsRepository` |
| `src/server/session.ts` | `requireSession()` — **stub, see the warning below** |
| `src/server/signing.ts` | HMAC download tokens (stands in for SAS / presigned URLs) |
| `src/server/excel.ts` | Spreadsheet export |
| `src/hooks/useMarketplaceClient.ts` | SDK init, retry, dev-mode fallback |
| `src/app/api/*` | Route handlers |

### The rule this codebase is built around

**Mock fixtures are never imported into React components.** Everything goes through
`FormsRepository`, over HTTP, via route handlers. Two consequences worth keeping:

- Replacing the mock with PostgreSQL touches `src/data/index.ts` plus one new file. No route
  handler and no component moves.
- Every read takes an `allowedDepartmentIds` argument. The mock always passes `'all'`, but
  because the parameter is already threaded through, per-department authorization later is a
  filter — not a refactor.

The mock repository also adds **150–400ms of jittered latency** on purpose. Without it, every
screen resolves instantly and the loading and error states never get built. Real data will not
be free either.

---

## What to swap in phase 2

| Today | Phase 2 |
| --- | --- |
| `MockFormsRepository` | `PostgresFormsRepository` implementing the same interface |
| `MockStorageAdapter` + `/api/files/[token]` | `AzureBlobStorageAdapter` returning a real SAS URL |
| `Submission.data` as a loose record | A JSONB column, indexed |
| `requireSession()` returning a mock | Server-side token validation + real department scope |

The attachment flow is already production-shaped: the UI never renders a plain link to a file.
It asks the API to authorize and mint a short-lived URL, then fetches. Today that URL resolves
to a local placeholder file; in phase 2 it points at blob storage and **the API stops seeing
file bytes entirely**. `src/components/AttachmentRow.tsx` does not change.

---

## Hierarchy

Forms are stored **flat**. Hierarchy is a projection over metadata, not a storage structure,
which is why the browse tree has a **Group by** toggle:

- **Department** — `Site → Department`, two levels, forms as leaves. The default, because it
  matches how a university actually delegates work, and because department is the natural
  access-control boundary later.
- **Content path** — mirrors `sitecorePath` from Sitecore. Included so the two can be compared:
  the mock deliberately generates paths of uneven depth (some forms under
  `/Home/Forms/`, others under `/Home/Registrar/Academic/Records/Forms/`) because that is what
  a real migration produces. Switch between the two and the argument for department makes
  itself.

Global search ignores the tree entirely and looks across form names, departments, and the
contents of submissions. The tree is for orientation; search is how anyone finds a specific thing.

---

## Export to Excel

Each form's detail screen has an **Export to Excel** button that produces a real `.xlsx`
workbook — not a CSV with a spreadsheet extension.

`GET /api/forms/:id/export?from=&to=&status=&q=`

**It exports what you are looking at.** The export takes the same filter parameters as the
table and runs them through the *same predicate* in the repository, so the two can never
disagree about what a filter means. It ignores pagination, though: exporting page 1 of 8
would be useless, so you get every matching row, and the button is labelled with that count.

The workbook has two sheets:

- **Submissions** — one column per form field, in `sortOrder`, driven by the same `form_fields`
  metadata that drives the table. File-typed fields are replaced by an attachment count and a
  list of filenames. The header row is frozen.
- **Export details** — which form, which filters were applied, how many rows, when it was
  generated, and a prominent notice that the contents are synthetic. An exported file outlives
  the screen it came from, so it has to carry its own provenance.

**Cells are typed, not stringified.** Numbers are numbers and dates are real Excel dates, so
sorting and filtering in Excel behave. Two details that are easy to get wrong:

- *Date-only fields are anchored to UTC midnight.* An Excel date is a serial number and the
  writer derives it using UTC accessors. Anchoring to local midnight instead leaves a
  fractional remainder equal to the server's offset — harmless west of Greenwich, but east of
  it that fraction borrows from the integer part and every date renders **a day early**. This
  is verified from a `TZ=Europe/Berlin` server, not assumed.
- *Timestamps are UTC*, and the workbook says so, because the dashboard renders them in local
  time and a silent mismatch between the two is worse than a stated one.

**Caps are never silent.** Exports are capped at `EXPORT_ROW_LIMIT` (10,000). When the cap
bites, the response headers say so (`X-Export-Truncated`), the UI shows a warning toast with
both counts, and the workbook itself carries a red TRUNCATED notice naming how many rows were
left behind.

`npm run verify:export <file>` parses a generated workbook back — resolving cell styles through
`cellXfs` and decoding date serials — and can assert an expected date, so a timezone regression
fails loudly instead of quietly shifting everyone's dates by a day.

> **Phase 2:** an export is a bulk read of FERPA-relevant records leaving the system as a file.
> It is the most audit-worthy action in this app. Log who exported which form, with which
> filters, and how many rows, before real data is connected.

---

## The mock dataset

Deterministic. A seeded PRNG (`mulberry32`) drives everything, and **each calendar day is
seeded independently** — so reloading never changes the data, and rolling the window forward
adds new days without rewriting history behind them.

Roughly what it produces:

- 2 sites, 6 departments, **21 forms** (3 archived), 3–14 fields each
- **~3,900 submissions across 365 days**, ~1,000 of them in the trailing 90
- **~1,570 attachment records**, ~1.3 GB of notional storage
- ~21% unread, deliberately uneven: Housing sits around 40% while Admissions is near 10%

**Seasonality is the point.** Each department has a monthly volume profile taken from a real
academic year — application deadlines in late autumn, FAFSA in the new year, room selection in
spring, move-in and enrollment checks in August — multiplied by a weekday rhythm (weekends run
at roughly a quarter of weekday volume). Uniform random noise would make every chart worthless.

Two deliberate deviations from the original brief, both in the direction of a better demo:
history spans **365 days rather than 120**, so every window has data with real shape; and
attachment count scales with it.

### All personal data is synthetic by construction

- Emails use `example.edu` — IANA-reserved, can never route
- Phone numbers use the `555-01xx` range reserved for fiction
- Student IDs carry an explicit `BSU-MOCK-` prefix
- Surnames are drawn from an obviously fictional pool (`Fixture`, `Ipsumly`, `Draftman`…)

A persistent **Sample data** banner sits above every screen. Nobody should ever be unsure
whether they are looking at real student records.

### Status changes persist until restart

Marking a submission read or archived mutates the in-memory dataset. It survives navigation
and hot reloads (the dataset is held on `globalThis`), and is lost on server restart. That is
expected.

---

## ⚠️ POC only — not production auth

`src/server/session.ts` authorizes nothing, and cannot be promoted as written:

1. A Marketplace app is served from a **publicly reachable URL**. Sitecore loads it in an
   iframe; nothing stops anyone else from loading it directly.
2. The Sitecore context is resolved **in the browser**, over postMessage, by client-side code.
   Anything the client tells this server can be forged. The handshake proves something to the
   iframe — it proves nothing to us.
3. So there is currently **no server-side evidence of who is calling**. That is acceptable only
   because every byte served is synthetic.

Before real submissions are connected:

- Adopt the full-stack authorization flow from the Marketplace SDK docs; validate the token's
  signature, issuer, audience and expiry **server-side**.
- Map the validated organization and user onto a department list and return it as
  `allowedDepartmentIds` instead of `'all'`.
- Add an audit record for every submission viewed, every attachment downloaded, and every
  spreadsheet exported.

These are **FERPA-relevant student records** — transcript requests, financial aid appeals,
housing applications. A dashboard that lists them is an access-controlled system, not a
reporting tool. Field-level redaction in list views and a retention policy belong in the same
piece of work.

---

## Deliberately not built

No write-back to Sitecore, no saved views, no email notifications, no real ETL, and pagination
no more sophisticated than limit/offset.

---

## Dependencies

`npm install` is clean: no `ERESOLVE`, and **0 vulnerabilities**. Four decisions get it there,
and all four matter if you change the stack.

**`write-excel-file` generates the spreadsheets.** Chosen over the alternatives on dependency
weight: SheetJS's npm-registry `xlsx` is stuck at 0.18.5 with open advisories (they moved
distribution off npm), and `exceljs` pulls nine dependencies including `archiver` and
`unzipper` for what is a write-only job. `write-excel-file` has one (`fflate`) and audits clean.

**Chakra is pinned to v2.** `@sitecore/blok-theme` is a Chakra UI **v2** theme. Chakra v3 is a
breaking rewrite that removed the APIs Blok is built on, so `@chakra-ui/react` stays on
`2.10.10`. Do not let a tool "helpfully" bump it.

**React stays on 18, even though Next is on 16.** Next 16 accepts `react@^18.2.0`, so the
framework is current while Chakra v2 and Blok keep running against the React version they are
proven on. Upgrading to React 19 is a separate decision with its own testing.

**`@chakra-ui/cli` is deliberately not installed.** Blok declares four peers. Three are real
runtime requirements and we declare them ourselves. The fourth exists only for Blok's
postinstall typegen — and resolving it drags in:

```
@chakra-ui/cli -> cli-welcome -> clear-any-console -> command-code -> ai
```

A theme-token CLI pulling the Vercel AI SDK into a forms dashboard, via a package called
"clear-any-console". That chain accounted for **every one of the 35 advisories** `npm audit`
reported, and ~250 packages. `.npmrc` therefore sets:

- `legacy-peer-deps=true` — do not auto-install peers (we declare the real ones by hand)
- `ignore-scripts=true` — required, because Blok's postinstall shells out to the CLI we
  declined and would otherwise abort the install

What that costs: editor autocomplete for Blok theme tokens, and npm's own peer-mismatch
warnings. What replaces the latter:

```bash
npm run deps:check
```

It walks the installed tree, verifies every non-optional peer is satisfied, prints the one
documented exception, and self-tests its own version matching before trusting its results.

Because `ignore-scripts` also disables npm's `pre*`/`post*` hooks, placeholder-file generation
is chained directly into `dev` and `build` rather than living in a `predev` hook. If you ever
add a dependency that genuinely needs its install script, run it explicitly instead of removing
that line.

## Tech notes

- **`next lint` is gone** in Next 16, and `eslint-config-next@16` ships native flat config, so
  linting is plain `eslint .` against `eslint.config.mjs` on ESLint 9.
- **Dynamic route `params` are a Promise** (Next 15+). Every `[id]` / `[token]` handler awaits
  them.
- **`src/app/page.tsx` uses plain anchors, not `as={NextLink}`.** It is a Server Component, and
  passing a component into Chakra's client-side `Link` violates the RSC boundary. Every other
  file using `as={NextLink}` is a Client Component, where it is fine.
- **CSP** in `next.config.mjs` sets `frame-ancestors` for Sitecore Cloud origins. Adjust the
  list to match your tenant. Notably it does *not* send `X-Frame-Options`, which cannot express
  an allowlist and would block the iframe outright.
- **`server-only`** is imported by `src/data/index.ts` and `src/server/*`. If a client component
  ever imports them, the build fails rather than silently shipping the mock dataset — and later,
  database credentials — to the browser.
