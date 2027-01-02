# Design

## Context

EH-188 publishes approved pathway versions. Health Profile already decides assessment eligibility and freshness. Coverage consumes those rules. It does not admit observations or score systems.

## Goals / Non-Goals

**Goals:** Deterministic group status, required-only counts, profile isolation, unchanged scores.

**Non-Goals:** Pathway screens, enrollment, new freshness windows, Registry edits.

## Decisions

Reuse `evaluateAssessmentEligibility` and `evaluateObservationFreshness`. Pathway coverage does not require a Health Profile score binding: a reviewed pathway measurement can cover a group without becoming a score input. Document that difference.

Match a group alternative by measurement key, then reuse Registry identity normalization. Canonicalize modifiers with `snakeCaseToken` and the `postprandial` alias. When the alternative requires a modifier, the observation must state that modifier. When the alternative modifier is null, accept stated non-timing modifiers such as `percent` or `total`; reject only a meal-timing modifier that conflicts with the measurement timing. Treat blank, `none`, `unknown` or `unspecified` specimen as unstated: the resolved measurement key already carries specimen identity. A stated specimen that disagrees with the alternative stays Incompatible.

Classify each matching observation, then pick the best status: Available, Needs review, Outdated, Incompatible, Not assessable. Missing means no remaining authorized row. Deleted rows are absent. Among equal statuses, keep the later observation date, then the stable observation id.

Use the strictest freshness window among the pathway's related named systems. Health Profile still uses one window per system.

Ignore observations from another profile. An invalid as-of date, missing pathway or draft pathway returns an unavailable evaluation, not Missing.

Count a required group once when its status is Available. Optional groups never enter the denominator. A zero denominator returns N/A.

## Risks / Trade-offs

Callers must pass only authorized rows. The engine still drops foreign profile ids so a mixed list cannot leak sources.
