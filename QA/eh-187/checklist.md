# EH-187: Explore a demo and start a personal trial

**Roadmap status:** In progress  
**Build / environment:** No integrated build available  
**Test run date:** Not run  
**Tester:** Unassigned

## What this checklist covers

Visitors can explore sample results or upload their own. Starting a personal trial must not copy the sample into the account. Declining analytics must not block exploration.

## Before you start

- [ ] Record build, environment, date and tester above. Use staging and a clean browser session for each case.
- [ ] Use only dedicated test accounts and synthetic data. Record only redacted evidence.
- [ ] Ask the release owner for guest-disabled and isolation-approved configurations. Repeat with tracking off and, only after review, enabled on staging.

## Test data

| ID | Setup | Purpose |
| --- | --- | --- |
| SAMPLE | Built-in synthetic example; note its visible title and date | Detect carryover |
| NEW | Unused test mailbox with beta access | Empty account |
| OWN | Dedicated account with one processed synthetic document distinct from SAMPLE | Existing history |

## Interface checks

### EH187-UI-01: Explore and replay

**Precondition:** Signed out. Repeat from `/` and `/landing/`.

1. Choose **Explore Demo**. Open SAMPLE and select a result twice.
2. Refresh, use Back and revisit the result. Leave before reaching Health Profile.
3. Reopen the demo, reach the final Health Profile, reset and repeat.

**Expected result:** No login prompt. Examples stay labelled synthetic and read-only. Navigation and reset remain usable without opening a personal account.

**Result:** Blocked (#316). **Evidence:** Pending Frontend replay.

### EH187-UI-02: Upload without exploring

**Precondition:** Signed out, guest access disabled.

1. Choose **Upload Your Results** from the landing page.
2. Sign in as OWN and return to the upload screen. Cancel file selection and open Documents.

**Expected result:** No demo or shared guest choice. Upload resumes after login. Only the original OWN document appears.

**Result:** Blocked (landing actions unavailable). **Evidence:** Pending Frontend replay.

### EH187-UI-03: Sign up after opting out

**Precondition:** Guest access disabled. Repeat with analytics declined before entry and withdrawn during exploration.

1. Explore SAMPLE through the final profile. Use the privacy controls at the chosen point.
2. Choose signup from the demo and register with NEW. Use a fresh mailbox for each run.
3. Check Documents and Health Profile, refresh, then navigate back and return to the account.

**Expected result:** Exploration and signup work without analytics. No guest option appears. SAMPLE, its previews and results never appear in the account.

**Result:** Blocked (#306, #316). **Evidence:** Pending Frontend replay.

### EH187-UI-04: Isolated guest trial

**Precondition:** Release owner confirms isolated guest access. Never use shared guest login.

1. View SAMPLE and start a guest trial from the demo.
2. Inspect Documents and Health Profile. Repeat in an independent browser session.

**Expected result:** Both trials start empty, with no sample previews or prior account data.

**Result:** Blocked (#300, #304, #316). **Evidence:** Pending Auth replay.

## Developer evidence required

- [ ] Frontend: attach `pnpm test:eh187` results for the local name-only contract and per-session replay. This does not prove delivery.
- [ ] Auth: verify disabled and unknown readiness deny direct guest requests and redirects. For approved trials and signup, compare redacted storage and database snapshots before and after handoff. No shared session, cached previews or copied sample rows.
- [ ] Privacy: payload approval PENDING. Proposed demo body: `name` only, one of `demo_started`, `demo_document_viewed`, `demo_biomarker_viewed`, `demo_health_profile_viewed`, `demo_completed`, `demo_guest_started`, `demo_signup_started`. Review the complete #306 envelope separately. Reject clinical values, document IDs, text, URLs and extra fields. Keep tracking off until approved.
- [ ] Data: attach redacted #306 delivery counts. UI-01 before profile: one start, document and biomarker, zero completions. Final step adds one profile and one completion. Refresh, reset, Back, repeated clicks and retries add no duplicates. Independent sessions count anew. Only accepted guest and explicit signup starts count; UI-02 adds no demo events.
- [ ] Privacy: confirm no transmission or later replay during opt-out, kill switch, unavailable storage or missing approval. Verify withdrawal cancels retries and transport failure does not block navigation.
- [ ] Data: compare #307 eligible cohorts with and without demo traffic. Attach stage counts, denominators and rates; all real metrics must match.

## Out of scope or not manually testable yet

Public demo, isolated guest and consent interfaces are not available together. Do not mark checks passed from local tests. Ingestion deduplication and activation attribution require developer evidence. Release owner to link the reviewed build, evidence and blocked retest owners on #317.
