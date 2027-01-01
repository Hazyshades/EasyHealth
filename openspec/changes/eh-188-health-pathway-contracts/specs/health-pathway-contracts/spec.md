# Spec Delta

## Purpose

Describe reviewed groups of laboratory measurements without changing the meaning or score of a Health Profile.

## ADDED Requirements

### Requirement: Versioned pathway definitions
The catalog SHALL preserve stable pathway and group IDs, positive integer versions, localized nonblank titles and descriptions, required and optional groups, alternative measurements, related system and article IDs, review status and approval provenance through JSON round trips.

#### Scenario: Alternatives survive serialization
- **WHEN** an approved definition with two alternatives in a required group and an optional group is serialized and read back
- **THEN** identifiers, version, groups, constraints, links and review details are unchanged

#### Scenario: Missing content or provenance
- **WHEN** a translation is missing or blank, or approval lacks reviewer identity or a valid review date
- **THEN** validation fails before publication

### Requirement: Validate references and membership before enabling a catalog
The build SHALL reject unknown or ineligible Registry measurements, incompatible specimen or modifier constraints, duplicate group IDs, empty groups, duplicate alternative membership within or across groups, unknown systems and invalid or nonpublic knowledge links. Approved pathways SHALL have at least one required group.

#### Scenario: Invalid reference or group
- **WHEN** a definition violates any reference, constraint or membership rule
- **THEN** catalog validation fails with an actionable diagnostic and no partial catalog is published

#### Scenario: Optional groups alone
- **WHEN** approval is requested with no required group
- **THEN** publication fails

### Requirement: Approved reads and immutable membership
Public lists and lookups SHALL return only approved definitions, choosing the highest approved version per ID unless an exact version is requested. A pathway ID and version SHALL be unique. Released membership, including required flags and alternatives, SHALL NOT change at the same version.

#### Scenario: Newer draft
- **WHEN** version 2 is a draft and version 1 is approved
- **THEN** public lists and default lookup select version 1 and explicit lookup of version 2 returns no result

#### Scenario: Draft only
- **WHEN** a caller knows the ID of an unpublished pathway
- **THEN** neither direct lookup nor listing exposes it

#### Scenario: Version reuse
- **WHEN** a previously released group changes membership without a version increment, even if the old entry was edited in place
- **THEN** the release check rejects it; a new version can add the change while preserving the previous release

### Requirement: Score neutrality
Registration SHALL NOT modify measurement resolution, assessment inputs or Health Profile calculations.

#### Scenario: Same observations before and after registration
- **WHEN** the same synthetic observations and evaluation time are used before and after a valid pathway registration
- **THEN** the entire Health Profile output is identical
