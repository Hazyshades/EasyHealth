# Proposal

## Why

Visitors need to see how a history point relates to an original report before trusting EasyHealth with their records. EH-186 [#316](https://github.com/Hazyshades/EasyHealth/issues/316) gives them that experience without an account or upload.

## What Changes

- Serve `/demo` independently of session state using only the reviewed EH-185 example. Mark every view as synthetic.
- Reuse the document viewer, results table, history chart and Health Profile for read-only exploration. Include a pathway preview only with approved content.
- Support selection, date comparison, source tracing, deep links, refresh, Back and reset on desktop and mobile, including keyboard use.
- Exclude personal data access, authentication, processing and mutation controls. Validate signed-in isolation on Railway production under the owner-authorized release exception; disable on failure.

## Capabilities

### New Capabilities
- `public-interactive-demo`: public exploration of one synthetic case with source provenance and session isolation.

### Modified Capabilities
None. `health-profile-reported-results` and `health-profile-score-readiness` retain their authenticated contracts.

## Impact

Primary domain: auth-shell (route, middleware and provider boundary). Documents and health-profile share presentation only. Depends on EH-185 [#315](https://github.com/Hazyshades/EasyHealth/issues/315); no new patient API, database changes or scoring rules. Frontend and Privacy own release evidence.
