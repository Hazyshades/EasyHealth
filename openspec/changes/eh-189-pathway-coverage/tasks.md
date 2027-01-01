# Tasks

## 1. Health Profile: pathway coverage

- [x] 1.1 Evaluate authorized observations against an approved pathway and as-of date, reusing eligibility and freshness and documenting semantic differences.
- [x] 1.2 Return the six group statuses with reasons, source references and deterministic precedence. Keep unavailable evaluation distinct from Missing.
- [x] 1.3 Count required groups once, exclude optional groups, return N/A for a zero denominator, and isolate profiles.

## 2. Regression and release evidence

- [x] 2.1 Cover permutations, freshness boundaries, specimen and modifier mismatch, censored text, corrections, deleted evidence and two profiles.
- [x] 2.2 Assert stable output, unchanged Health Profile and EH-147 results, and wire the suite into CI.
- [x] 2.3 Record QA evidence for #319. Mark pathway UI unavailable.
