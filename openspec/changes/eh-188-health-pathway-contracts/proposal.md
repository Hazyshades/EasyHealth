# Proposal

## Why

EH-188 (#318, Sprint 10) needs a stable way to describe which existing measurements cover a health pathway. A pathway must not turn a display grouping into a clinical scoring rule.

## What Changes

- Define versioned, localized pathways with required and optional groups, alternative measurements, related systems and articles, and review provenance.
- Validate the complete catalog before publication, including historical membership and references to existing Registry 2.0 definitions and public knowledge content.
- Expose only approved versions through public reads, including direct ID lookups.

## Capabilities

### New Capabilities
- `health-pathway-contracts`: definition validation, version selection and public visibility in the health-profile domain.

### Modified Capabilities
None. Registry resolution, assessment admission and scoring retain their current contracts.

## Impact

Adds an application library, a build validation gate, deterministic regression checks and QA evidence. No clinical content approval, new screens, data migration or patient data is required.
