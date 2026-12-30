# Spec Delta

## Purpose

Let visitors explore synthetic results and start a personal trial without counting demo activity as patient activation.

## ADDED Requirements

### Requirement: Separate public entry paths
The landing SHALL offer Explore Demo and Upload Your Results as distinct actions.

#### Scenario: Explore without an account
- **WHEN** a visitor chooses Explore Demo
- **THEN** the public read-only synthetic demo opens without starting guest authentication

#### Scenario: Upload directly
- **WHEN** a visitor chooses Upload Your Results
- **THEN** the personal upload flow opens with authentication as needed and no demo attribution

### Requirement: Clean conversion handoff
The demo SHALL offer signup and SHALL permit guest entry only when isolated personal guest access is enabled and verified. Neither path SHALL transfer synthetic records or previews into personal sessions.

#### Scenario: Isolation unavailable
- **WHEN** guest readiness is false or unknown
- **THEN** signup remains available, guest entry is hidden and direct trial requests cannot create a shared session

#### Scenario: Personal session opens
- **WHEN** a visitor signs up or starts an approved isolated guest trial after viewing a sample
- **THEN** the account shows only its own data and contains no imported sample records

### Requirement: Session stage counts
With tracking permitted, reporting SHALL count each reached event once per demo session. Completion SHALL occur only upon reaching the final Health Profile step.

#### Scenario: Partial journey
- **WHEN** a visitor enters the demo, views a document and opens a biomarker before leaving
- **THEN** reporting counts demo_started, demo_document_viewed and demo_biomarker_viewed but no demo_completed

#### Scenario: Final step and replay
- **WHEN** a visitor reaches the final profile, refreshes, navigates back, resets and repeats the journey in the same session
- **THEN** demo_health_profile_viewed and demo_completed each count once and earlier stages do not repeat

#### Scenario: Conversion starts
- **WHEN** a visitor repeatedly initiates signup from the demo or repeatedly starts an accepted isolated guest trial
- **THEN** the corresponding demo_signup_started or demo_guest_started counts once, with no guest event for denied attempts

#### Scenario: Independent visit
- **WHEN** a new independent demo session reaches a previously counted stage
- **THEN** that stage counts once for the new session even if delivery retries

### Requirement: Approved collection only
Demo analytics SHALL require payload approval, enabled analytics and current consent. Events SHALL contain only reviewed event names and approved bounded analytics metadata.

#### Scenario: Tracking disabled or unavailable
- **WHEN** approval or consent is missing, the visitor opts out, tracking is switched off or analytics is unavailable
- **THEN** exploration and conversion remain usable without event transmission or later replay of suppressed actions

#### Scenario: Disallowed payload
- **WHEN** a proposed event includes clinical values, document IDs, free text, URLs or unapproved fields
- **THEN** collection rejects it before transmission

### Requirement: Independent activation reporting
Demo events SHALL never contribute to real activation stages or their denominators.

#### Scenario: Compare equivalent cohorts
- **WHEN** the same eligible signup, upload and review activity is measured with and without demo journeys
- **THEN** every real activation count and rate remains identical while demo counts appear separately
