# EH-186: Explore a synthetic health history

**Roadmap status:** In progress  
**Build / environment:** Local production builds `p1Jn-TvXpIFa_ZHPcxL8p` (initial flows) and `Ndyr9qnaTQHRfU84TtvNQ` (PR #325 retest), Next 15.5.24, Node 24.21.0, Windows, Orca. Loopback-only preview; environment validation skipped, no live Supabase credentials.
**Test run date / tester:** 2026-12-30, coding assistant (browser and CLI); independent review pending.

## What this checklist covers

A visitor can compare results and trace a point to its report without sharing records. Signing in must not change the example.

## Before you start

- Use a clean browser and a separate browser signed into a dedicated QA account containing only synthetic data. Never upload real documents.
- Obtain the reviewed EH-185 example, its expected values and source rows, and the isolated preview URL from Frontend. Use desktop and a touch phone.

## Test data

| ID | Setup | Purpose |
| --- | --- | --- |
| A | Approved example with two comparable dates | Trace a point |
| B | Preview with a missing report asset | Safe error |
| C | Private QA account with a distinct synthetic document | Detect mixing |

## Interface checks

### EH186-UI-01: Compare and return

**Precondition:** A enabled in preview. Repeat anonymously and with C.

1. Open `/demo`. Inspect the profile, results, history and report, including menus.
2. Select a result and compare two dates. Activate each point and open its source.
3. Refresh the source, press Back, reopen the source address in a new tab and reset. Reload.
4. Repeat with Tab and Enter on desktop and by touch on the phone.

**Expected:** Every view says synthetic. No private document, upload, edit, export or share action appears. Values and units match A. Each point focuses the correct highlighted report row. Back restores the comparison, direct links restore the row and reset clears selections. The incomplete system and exclusion reason match A. Only approved pathways have a preview.

**Result:** Passed anonymously on desktop and a 390 × 844 viewport. Signed-in and physical touch retests pending.
**Evidence:** Selected glucose on 2026-11-25 and compared 2024-02-20. Two points (6.49 and 5 mmol/L) remained. The latest point focused `demo-latest-glucose` (117 mg/dL); reload and Back restored the pair and source link focus. Enter on the baseline source focused `demo-baseline-glucose`. Reset and reload restored results. The latest creatinine source focused the other row (84 µmol/L). Profile showed incomplete systems, outdated creatinine and the pending verification explanation. No approved pathway in this pack.

### EH186-UI-02: Isolation and failures

**Precondition:** Frontend supplies B and a disabled deployment. Repeat with both browsers.

1. Open a source link with an unknown row in A, then open the missing report in B.
2. Visit `/demo` and a saved source link on the disabled deployment.
3. Return to the private app in C.

**Expected:** Unknown selections return to A's initial view. B identifies the synthetic report as unavailable. Neither disabled link opens the example. C remains signed in with its original records.

**Result:** Unknown ID restored results. Removing the local pack returned “Synthetic example unavailable” for direct and source requests. With the flag off, both returned 404 and `private, no-store`. Signed-in continuity and deployed cache retest blocked.

## Developer evidence required

- 2026-12-31, local build `1CS6LELk6PgIaHHQTbHZZ`: 15 synthetic cookie checks (five URLs × valid lifetime, near expiry and expired). Results, profile, history, source and unknown source each returned 200 with the same main content as anonymous requests, no cookie echo and no Set-Cookie. These inputs exercise expiry handling, not authentication.
- Signed-in test blocked: the local login showed “Failed to fetch”. The configured Supabase health endpoint on loopback port 54321 refused connections. Before retesting, start a dedicated QA auth backend and allow `http://127.0.0.1:3186/auth/callback`. Use a QA account, not production session cookies.

- Production, 2026-12-30: anonymous GET requests to `/demo` and `/demo?source=demo-latest-glucose` on `easyhealth-production.up.railway.app` both returned HTTP 404 with `private, no-cache, no-store, max-age=0, must-revalidate`. This verifies public unavailability only. It does not identify the deployed build or prove rollback from an enabled release.

- PR #325 retest: opening the 2026-11-25 pending creatinine result showed two chart points. Activating the latest point focused `demo-latest-creatinine` (84 µmol/L); Back restored history. The profile still explained why the result was excluded.

- Reviewed input: [EH-185 PR #325](https://github.com/Hazyshades/EasyHealth/issues/315#issuecomment-8217219542), SHA-256 `1b909911173667b67088826c35ffe1abc5572769bb61e2fed8e538e4419505d4`. Each original report is a single JSON sheet. The loader rejects changes to any report, reference or version. Pending creatinine appears in history but not in assessment. Data / QA publication approval remains required.
- Passed `pnpm build`, `pnpm test:eh186`, `test:eh131`, `test:eh129`, `test:eh117`, `test:document-review`, `test:eh146`. `test:user-onboarding-platform-tour` fails on an unrelated callback expectation (`/` vs `/login` on auth exchange failure).
- Anonymous browser trace: demo HTML, demo RSC requests and static assets; no auth, record, OCR or AI requests observed. Middleware checks with an unreadable cookie are not a signed-in session.

- Frontend: attach build ID, environment, test results, redacted desktop/mobile captures and fixture version. Verify every point, missing manifest, version mismatch, broken references and approved/absent/unapproved previews.
- Privacy: compare redacted browser traffic and server logs for both sessions, reloads and failures. Require no session operations, account creation, private reads/writes, OCR or AI. Exclude cookies, tokens and personal details from attachments.
- Release exception: the owner requested production validation before signed-in sign-off. Railway production starts with the demo on unless explicitly disabled. Elsewhere set `INTERACTIVE_DEMO_ENABLED=true` to opt in. To roll back, set `INTERACTIVE_DEMO_ENABLED=false`, redeploy, purge CDN entries for `/demo` including query and RSC variants, then verify previously opened and fresh links return 404 with `private, no-store` in both sessions.

## Out of scope or not manually testable yet

Data / QA owns fixture approval. Frontend owns signed-in and touch retests on the deployed build; Privacy owns server and network verification. Disable immediately if isolation fails. Deployment does not constitute sign-off.
