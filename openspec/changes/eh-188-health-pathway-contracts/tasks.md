# Tasks

## 1. Health Profile: pathway catalog

- [x] 1.1 Define the localized versioned contract and validate IDs, required fields, review provenance and group membership.
- [x] 1.2 Check each measurement against reviewed Registry 2.0 definitions, specimen and required modifiers. Validate named system IDs and public knowledge article references without changing their sources.
- [x] 1.3 Reject reused versions, changed released membership, release removal and demotion. Implement approved-only list and exact/default reads with numeric version selection and immutable results.
- [x] 1.4 Validate the authored catalog against an independent release baseline before build or activation. Do not enable test data.

## 2. Regression and release evidence

- [x] 2.1 Add the synthetic approved fixture and a focused package check covering round trips, alternatives, unknown references, wrong constraints, duplicates, empty groups, missing translations and approval metadata.
- [x] 2.2 Cover direct draft access, version ordering, mutation safety and same-version membership edits. Compare full Health Profile output for fixed synthetic inputs before and after registration.
- [x] 2.3 Integrate checks with existing CI coverage. Run the focused tests and check the build gate. Record environment, results, redacted evidence and any blocked retests with owners in QA/eh-188/checklist.md. Mark pathway UI unavailable.
- [x] 2.4 Reconcile tasks and validate the OpenSpec change against issue #318. Keep public review links and issue updates for the selected deliverable only.
