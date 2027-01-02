# EH-189: Pathway data coverage

**Roadmap status:** Local implementation on `eh-189-pathway-coverage`, pending review for [#319](https://github.com/Hazyshades/EasyHealth/issues/319)  
**Build / environment:** Windows x64, Node 24.21.0, Corepack pnpm 9.15.4  
**Test run date:** 2027-01-01  
**Tester:** Coding assistant (local checks only)

## What this checklist covers

EH-189 counts which required pathway groups have usable laboratory evidence on a stated date. It does not show a pathway screen and does not change Health Profile scores.

## Before you start

- [ ] Use only synthetic observations from `scripts/verify-eh189-pathway-coverage.ts`.
- [ ] Do not upload patient documents or open a real profile.

## Test data

| ID | Test document or setup | Purpose |
| --- | --- | --- |
| `COV-01` | Synthetic glucose, creatinine and optional fasting rows | Two of three required groups |
| `COV-02` | Outdated, pending, censored, mismatched, deleted and foreign-profile rows | Safe failure paths |

## Interface checks

**Not manually testable yet. Result: N/A.** There is no pathway coverage screen. Product QA owns the retest when EH-190 ships the overview and detail pages.

## Developer evidence required

Architecture and Backend own reproduction from the repository root.

- PASS: `pnpm test:eh189`. Two required groups plus an optional fasting row and a duplicate glucose row returned `2/3`. Input order did not change the result. Sources cite observation and document ids only.
- PASS: same run. Freshness day 365 stayed Available, day 366 became Outdated. Specimen or modifier mismatch was Incompatible. Pending verification was Needs review. Censored text was Not assessable. A manually corrected row covered the group. Deleted and foreign-profile rows stayed Missing and were not cited.
- PASS: invalid as-of date and a draft pathway returned an unavailable evaluation, not Missing. A pathway with no required groups returned N/A.
- PASS: `pnpm test:eh188` and `pnpm check:eh147`. Health Profile output stayed the same after coverage evaluation. EH-147 pack hash `6fcbe8567c0173062bfbfce6a9c9f9469843ff49d02faba60369f51be506a7ed`, 22 cases.
- PASS: direct `tsc --noEmit`, `pnpm check:ci-suite-coverage` (`test:eh189` covered), `pnpm check:ci-suite-coverage-contract`, `pnpm check:fail-fast-verification`, strict OpenSpec validation.

Semantic difference: pathway coverage reuses assessment eligibility and freshness, but it does not require a Health Profile score binding. It uses the strictest freshness window among the pathway related systems. Specimen and modifier matching reuse Registry identity normalization, including unstated CBC specimen, `post-prandial`, and stated non-timing modifiers such as `percent` or `random`.

## Out of scope or not manually testable yet

No pathway UI, clinical pathway publication, enrollment, Registry edits or score changes. EH-190 owns the later interface retest.
