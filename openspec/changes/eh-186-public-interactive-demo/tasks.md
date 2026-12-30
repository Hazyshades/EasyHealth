# Tasks

## 1. Auth-shell and privacy

- [x] 1.1 Add a `/demo` release gate, default-on only for Railway production, and document enablement, rollback and cache invalidation. Verify disabled entry and deep links cannot serve the example.
- [ ] 1.2 Bypass middleware session refresh and root auth initialization only for the demo. Test direct entry, transitions from the app, errors and adjacent private routes with and without session cookies; verify private session continuity.
- [x] 1.3 Start `QA/eh-186/checklist.md` from the roadmap template. Include safe test accounts, numbered UI steps and expected outcomes, with separate developer evidence and explicit blocked statuses for unavailable interfaces.

## 2. Documents and fixture integration

- [x] 2.1 Bind the read-only adapter to the reviewed EH-185 version and local assets. Test every point against its expected report, page and row; reject missing data, version mismatch and broken references without live fallback.
- [x] 2.2 Share viewer and results presentation without mounting private loaders. Test selection, focus and missing report assets; confirm synthetic labels and absence of upload, edit, export and share controls in menus and overlays. Regression-test private review actions.

## 3. Health-profile and history

- [x] 3.1 Render the supplied profile and history through shared views. Verify the incomplete system, exclusion explanation and two-date values and units match EH-185; test synthetic labels and read-only controls.
- [x] 3.2 Connect chart points to source rows with touch and keyboard equivalents. Test focus transfer and return, including multiple results from one date.
- [x] 3.3 Render only approved read-only pathway content. Test approved, unapproved and absent inputs without enrollment or live requests.

## 4. Auth-shell navigation

- [x] 4.1 Encode fixture selections in demo-only URLs. Test direct links, reload, Back, reset and unknown or inconsistent IDs; run `pnpm test:eh131` for private navigation regression coverage.

## 5. Integrated release evidence

- [x] 5.1 Run the production build and exercise result → comparison → source → Back on desktop and mobile, including keyboard navigation. Record build, environment, outcomes and redacted evidence in `QA/eh-186/checklist.md`.
- [ ] 5.2 Compare anonymous and signed-in network traces and server evidence for normal, missing-fixture and invalid-link flows. Verify identical synthetic content and zero auth, account creation, patient reads/writes, OCR or AI operations. Confirm disabling the route blocks cached and direct entry.
- [ ] 5.3 Reconcile the delivered scope with this change, link the reviewed deliverable and QA evidence on #316 and name blocked retest owners. Require EH-185 approval and Frontend/Privacy isolation sign-off before closing the issue. Disable on isolation failure.
