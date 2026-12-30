# Spec Delta

## Purpose

Provide a reproducible synthetic history that visitors can trace to laboratory rows without patient data.

## ADDED Requirements

### Requirement: Offline demo story
The fixture SHALL contain one fictional subject, three study dates, two laboratories, equivalent units and pinned Registry and assessment inputs.

#### Scenario: Rebuild without services
- **WHEN** the generator runs twice against unchanged inputs
- **THEN** both outputs match the checked JSON, including an out-of-range result, outdated data, an incomplete system and an explained exclusion

### Requirement: Publication checks
The validator SHALL reject drift, unexpected document metadata and invalid source references.

#### Scenario: Broken source
- **WHEN** a chart point references a missing or different report row
- **THEN** validation fails before publication
