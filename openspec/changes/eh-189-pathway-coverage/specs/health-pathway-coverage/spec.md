# Spec Delta

## Purpose

Explain which required pathway groups have usable laboratory evidence on a stated date without changing Health Profile scores.

## ADDED Requirements

### Requirement: Dated pathway coverage
The coverage engine SHALL accept authorized observations, an approved pathway definition and an explicit as-of date. It SHALL reuse existing eligibility and freshness policies and document any semantic difference.

#### Scenario: Usable current evidence
- **WHEN** a required group has a matching, eligible and current observation
- **THEN** the group status is Available and the result cites that observation without clinical values

### Requirement: Group status and precedence
Each group SHALL resolve to Available, Missing, Outdated, Needs review, Incompatible or Not assessable, with a reason. Competing observations SHALL follow a deterministic precedence. Specimen or modifier mismatch SHALL be Incompatible. Absent authorized evidence SHALL be Missing. An evaluation that cannot run SHALL stay distinct from Missing.

#### Scenario: Competing rows
- **WHEN** one group has duplicate, outdated and current eligible rows
- **THEN** the group is Available once and the selected source is stable across input order

#### Scenario: Unavailable evaluation
- **WHEN** the as-of date is invalid or the pathway is not an approved definition
- **THEN** the result is an unavailable evaluation and does not report Missing groups

### Requirement: Required-only ratio
Coverage SHALL count each satisfied required group once and exclude optional groups from the denominator. A zero denominator SHALL return N/A. Coverage SHALL NOT change Health Profile scores or imply risk.

#### Scenario: Two of three required groups
- **WHEN** two of three required groups are Available and optional or duplicate rows are also present
- **THEN** the ratio is 2/3

#### Scenario: Score neutrality
- **WHEN** the same synthetic observations are scored before and after coverage evaluation
- **THEN** the Health Profile output is unchanged

### Requirement: Profile isolation
Coverage SHALL ignore observations that belong to another profile and SHALL NOT cite their sources.

#### Scenario: Mixed profile rows
- **WHEN** a second profile has the only matching observation
- **THEN** the first profile's group stays Missing
