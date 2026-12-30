# Proposal

## Why

EH-187 (#317) needs to distinguish visitors exploring synthetic records from patients uploading and reviewing their own results. Counting demo interactions as real activity would distort beta activation.

## What Changes

- Offer Explore Demo and Upload Your Results on the landing page. Offer signup from the demo and gate personal guest trials on verified isolation.
- Count seven demo stages once per session, including completion on the final Health Profile view. Keep demo records out of accounts and events out of activation.
- Release tracking only after payload review and subject to consent. Keep navigation available without analytics.

## Capabilities

### New Capabilities

- `demo-conversion`: public entry, clean trial handoff and privacy-safe demo measurement.

### Modified Capabilities

None. No published capability in `openspec/specs/` owns this funnel.

## Impact

Domain: `auth-shell`. Integrates landing #294, read-only demo #316, analytics #306 and activation reporting #307. Guest entry additionally requires #300 and #304. No changes to clinical storage or real funnel definitions.
