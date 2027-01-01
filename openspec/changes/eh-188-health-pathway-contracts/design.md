# Design

## Context

Registry 2.0 owns measurement identity. Public knowledge content has its own publication policy. Health Profile already handles assessment admission and scoring. EH-188 consumes identifiers, not patient records.

## Goals / Non-Goals

**Goals:** Validate authored definitions before enabling them, preserve historical identity and make draft leakage impossible through the public reader.

**Non-Goals:** No new score, clinical approvals, UI, HTTP endpoint, database, Registry edits or automatic enrollment. Use synthetic examples in tests only.

## Decisions

- Expose `createPathwayCatalog(definitions, released)` from `src/lib/health-pathways/index.ts`. Both inputs are arrays of definitions; `released` is an independent baseline of prior approvals. Invalid input throws. Return `list()` and `get(id, version?)`, with `undefined` for inaccessible or missing entries. No mutable aliases of internal state. Do not prescribe internal algorithms.
- Common JSON shape: `{id, version, title, description, groups, systemIds, articleIds, status, review?}`. Use nonblank `en` and `ru` strings for title and description in this contract. Each group has `{id, required, alternatives}`. Each alternative has `{measurementKey, specimen, modifier}` using the Registry's exact identity, with `null` for an absent modifier. A measurement may occur only once per pathway version. Use canonical named system IDs and public knowledge article IDs. Status is `draft` or `approved`; approval requires `review: {reviewerId, reviewedAt}` with a nonblank reviewer and ISO UTC timestamp.
- Keep an independently reviewed release baseline, not a copy computed from current inputs during validation. Retain all previously approved versions. Compare group IDs, required flags and measurement membership independent of array order. A changed membership needs a higher version. Validate before public selection, then select numerically, not by input order.
- Make the production build validate the authored catalog against real dependencies and the release baseline. Ship no invented clinical approvals. Provide a synthetic valid example exported as `approvedFixture` in `scripts/fixtures/eh188.ts` with a required group containing at least two alternatives, one optional group and valid system and article links for independent mutation tests.

## Risks / Trade-offs

- A mutable release baseline could hide an incompatible edit. Review baseline changes separately from the definitions. Reject removal or demotion of earlier approvals.
- Public content may be withdrawn. Fail validation on broken links rather than exposing drafts.
- Fix evaluation time in the profile regression so clock changes cannot mask or simulate scoring differences.
