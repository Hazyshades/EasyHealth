# Design

## Context

`src/app/page.tsx` currently exports the auth entry. The pending `integrate-lending-landing` spec targets `/` and `/landing/`. Integrate with that landing and #294 rather than replacing the root. `src/components/auth-entry-page.tsx` posts to a shared guest account in `src/app/api/auth/guest-login/route.ts`. That is not an isolated trial. #316, #306 and #307 are open dependencies, not available contracts on this branch.

## Goals / Non-Goals

**Goals:** Separate navigation from telemetry and synthetic state from authenticated state.

**Non-Goals:** Implementing the viewer, consent service, guest provisioning or activation calculations.

## Decisions

- Link both landing entries to #316 and the normal personal upload flow respectively. Use a fixed upload destination after authentication, not a return URL carrying demo state. Offer signup without the shared guest form. Require server-confirmed #300 availability and #304 isolation approval for guest entry, including direct requests. Discard viewer caches on exit and reload personal data from the destination session.
- Observe visible steps rather than clicks or prefetches. Record conversion on explicit departure from the demo into signup or an accepted personal guest start, not on account completion or direct landing uploads. Do not await telemetry before navigating.
- Use #306's approved opaque session key scoped to one tab visit, not a user identifier. Keep it across refresh, back and viewer reset; start fresh in an independent session. Deduplicate by session and event name at ingestion and suppress repeated dispatch locally. Use distinct keys for profile view and completion on the same transition.
- Register a demo-only event allowlist with #306, separate from #307 eligible events. Accept only the reviewed envelope and event name, never viewer props. Check approval, consent and kill switch before collection and delivery. Drop pending retries on withdrawal; never backfill untracked actions.

## Risks / Trade-offs

- Missing session storage or analytics outage → skip measurement rather than risk duplicates or block exploration.
- Shared login exposed through a generic auth link → test the whole redirect chain with guest access disabled.

## Migration Plan

Deliver navigation after landing and demo integration. Default guest and analytics switches off independently. Enable guest only after isolation evidence; enable measurement only after payload review and comparison against #307. Roll back either switch without disabling the demo.
