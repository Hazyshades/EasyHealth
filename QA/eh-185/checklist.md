# EH-185: Trace demo charts to synthetic reports

**Roadmap status:** In progress, local dataset verified, publication pending Data / QA review  
**Build / environment:** `eh-185-demo-dataset` on `b5c6972`, Windows x64, Node 24.21.0, pnpm 9.15.4  
**Test run date:** 2026-12-30  
**Tester:** Coding assistant (local checks only)

## What this checklist covers

[Issue #315](https://github.com/Hazyshades/EasyHealth/issues/315) supplies a [static demo dataset](../../data/interactive-demo.json). It does not expose a visitor interface.

## Before you start

Use only the synthetic demo. Do not sign in, upload records or open a patient account. Stop publication on any real identifier or difference from the reviewed file.

## Test data

| Report | Laboratory | Expected results |
| --- | --- | --- |
| demo-baseline, 2024-02-20 | Synthetic Lab A | Glucose 90 mg/dL, creatinine 76 µmol/L |
| demo-followup, 2026-08-14 | Synthetic Lab B | Glucose 5 mmol/L |
| demo-latest, 2026-11-25 | Synthetic Lab A | Glucose 117 mg/dL above range, creatinine 84 µmol/L pending verification |

## Interface checks

**Blocked:** No demo screen in EH-185. Product QA owns the retest once the visitor demo is available.

1. Open the synthetic demo and choose glucose history. Expect three dates in order and equal first and second values in SI units.
2. Select each point. Expect the matching report, laboratory, original value, unit and reference interval, without opening a private document.
3. Open the assessment. Expect incomplete metabolic and kidney systems, high latest glucose and outdated baseline creatinine. The latest creatinine must remain visible as unverified, not replace the older assessed result.

## Developer evidence required

- PASS: `pnpm generate:demo-dataset` twice, identical SHA-256 `1b909911173667b67088826c35ffe1abc5572769bb61e2fed8e538e4419505d4`. No service, upload or account needed. Evaluation date `2026-12-01`, Registry `2026-08-23.0` with manifest digest in JSON.
- PASS: `pnpm check:demo-dataset` compared two builds and the checked bytes, resolved all five points, rejected missing and mismatched sources and an injected author field. Both creatinine values appear in history. Only the outdated baseline enters the assessment. Run this before publication, without regenerating first.
- PASS: inspected all three document headers. Only demo IDs, synthetic filenames, study dates, synthetic laboratory labels and document type are present. No embedded document files or patient identifiers.
- PASS: direct `tsc --noEmit` and `pnpm check:eh147`. No EH-147 fixtures or approvals were regenerated. The package `pretypecheck` hook could not find a standalone `pnpm` on PATH. The other scripts ran via `corepack.cmd pnpm`.

## Out of scope or not manually testable yet

Data / QA must review the exact digest before release. No UI, patient persistence, Registry changes or publication in this task.
