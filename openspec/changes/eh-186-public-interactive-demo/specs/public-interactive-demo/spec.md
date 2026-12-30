# Spec Delta

## Purpose

Let visitors trace synthetic health results to their original reports without signing in or exposing personal records.

## ADDED Requirements

### Requirement: Session-independent public access
The enabled `/demo` route SHALL present the same reviewed synthetic example regardless of session. It MUST NOT initialize guest auth, create accounts, refresh sessions, read or write patient data, or invoke OCR or AI.

#### Scenario: Anonymous visit
- **WHEN** a signed-out visitor opens and explores the demo
- **THEN** the example works without sign-in, account creation, session requests, patient operations or processing requests

#### Scenario: Existing session
- **WHEN** a signed-in visitor follows the same link
- **THEN** the same example appears without personal details, session changes, live record access or processing requests

### Requirement: Read-only synthetic views
Every demo screen and overlay SHALL visibly identify synthetic data and exclude upload, editing, export and sharing actions.

#### Scenario: Inspect the case
- **WHEN** a visitor switches among the viewer, results table, history chart and Health Profile
- **THEN** each view identifies the example as synthetic and offers none of the prohibited actions, including through keyboard menus

### Requirement: Traceable comparisons
Visitors SHALL be able to select a result, compare dates and trace each history point to the exact report page and row on mobile and desktop using touch, pointer or keyboard as applicable.

#### Scenario: Follow a measurement
- **WHEN** a visitor selects a row and compares two available dates
- **THEN** the history shows the selected measurement's values, units and dates
- **WHEN** the visitor activates a point and opens its source
- **THEN** the matching synthetic report opens with its source row highlighted and focused

### Requirement: Restorable exploration
The demo SHALL preserve valid selections across deep links, refresh and browser Back and provide a reset to the initial example.

#### Scenario: Return from source
- **WHEN** a visitor opens a source from a comparison, refreshes and presses Back
- **THEN** the prior comparison and selection return

#### Scenario: Reopen and reset
- **WHEN** a visitor opens a valid source link directly
- **THEN** the same report and row appear
- **WHEN** the visitor resets and reloads
- **THEN** the initial example appears without the previous selection or comparison

#### Scenario: Unknown selection
- **WHEN** a link contains unknown or mismatched identifiers
- **THEN** the initial synthetic view appears without any lookup outside the example

### Requirement: Approved pathway preview
The demo SHALL show a read-only synthetic pathway preview only when approved content for the example is available.

#### Scenario: Approved content present
- **WHEN** the example has approved pathway content
- **THEN** the visitor can inspect the labelled preview without enrolling

#### Scenario: Content missing or unapproved
- **WHEN** approved content is unavailable
- **THEN** the preview is absent and the rest of the example remains usable

### Requirement: Fail closed
The public route SHALL serve only the reviewed fixture. Railway production MAY enable the route for owner-authorized validation before final sign-off. Explicit disablement MUST override this default. Runtime failures SHALL never fall back to live data.

#### Scenario: Release blocked
- **WHEN** the release owner disables the route after an isolation failure or withdrawn fixture approval
- **THEN** neither direct entry nor a deep link serves the demo

#### Scenario: Broken fixture
- **WHEN** required fixture data, a source reference or a report asset is missing at runtime
- **THEN** the affected view displays a synthetic example unavailable message without requesting a replacement from any patient service
