# Proposal

## Why

EH-189 (#319, Sprint 10) needs a reproducible answer to which required pathway groups have usable evidence on a given date. Coverage must stay separate from Health Profile scoring.

## What Changes

- Evaluate authorized observations against an approved pathway version and an explicit as-of date.
- Return group statuses with reasons and source references, plus a required-group ratio.
- Keep optional groups, duplicates and Health Profile scores out of the coverage count.

## Capabilities

### New Capabilities
- `health-pathway-coverage`: dated pathway evidence coverage in the health-profile domain.

### Modified Capabilities
None. Pathway publication, Registry resolution, assessment admission and scoring keep their current contracts.

## Impact

Adds a library function, deterministic checks and QA evidence. No pathway UI, clinical approval, score change or patient data.
