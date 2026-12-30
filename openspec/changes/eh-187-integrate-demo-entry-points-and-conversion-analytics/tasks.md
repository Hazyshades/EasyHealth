# Tasks

## 1. Auth-shell: landing and trial handoff

- [ ] 1.1 Connect Explore Demo and Upload Your Results on the #294 landing. Browser-test both public entries, verifying #316 opens without auth and direct upload resumes after login without entering the demo.
- [ ] 1.2 Add demo signup and gate isolated guest entry on #300 and #304. Test disabled, unknown and enabled states through redirects and direct requests; ensure no path uses shared guest login.
- [ ] 1.3 Clear demo state at handoff. Test signup and isolated guest transitions with identifiable synthetic fixtures and verify no sample previews or persisted account records survive.
- [x] 1.4 Create QA/eh-187/checklist.md from the roadmap template with safe test accounts, numbered browser steps, expected results and explicit unavailable interfaces. Separate developer evidence for storage and direct requests.

## 2. Auth-shell: demo analytics

- [ ] 2.1 Register the seven specified events with #306, disabled until review. Verify payload rejection for clinical values, document IDs, text, URLs and extra fields. Record the reviewed schema and approval status in the QA evidence.
- [ ] 2.2 Gate dispatch and retries on consent and release controls. Test opt-out before and during exploration, kill switch, unavailable storage and transport failure; verify usable navigation and no suppressed-event replay.
- [ ] 2.3 Bind visible demo steps and conversion starts to session-scoped deduplication. Test early exit, final profile, refresh, back, reset, repeated clicks, denied guest, duplicate delivery and independent sessions against exact stage counts.
- [ ] 2.4 Keep demo counts separate from #307. Compare identical eligible cohorts with and without demo traffic and assert unchanged activation numerators, denominators and rates. Add redacted count comparisons to developer evidence.

## 3. Integrated release verification

- [ ] 3.1 Replay the checklist on the target build with tracking disabled and in an approved test environment with tracking enabled. Record build, environment, outcomes, redacted evidence and blocked retest owners; keep production tracking off without payload approval.
- [ ] 3.2 Reconcile delivered behavior with the delta and task statuses, run strict OpenSpec validation and link the reviewed deliverable, QA evidence and outstanding retest owners on #317.
