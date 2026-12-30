# Design

## Context

`src/app/layout.tsx` wraps children in `AuthProvider`. The provider constructs a browser Supabase client before session effects run. `src/middleware.ts` can refresh cookies via `getUser()`. `DocumentViewer` fetches file and observation endpoints and saves review mode. Hiding buttons in these containers would still allow requests.

## Goals / Non-Goals

**Goals:** Make the public rendering path independent of identity and resolve every visible point through the same checked source index.

**Non-Goals:** Generate the EH-185 pack, recalculate assessments, approve pathway content, or change signed-in navigation and permissions.

## Decisions

1. Bypass session refresh for the exact demo pathname before constructing a server client. Split the root provider into a route switch and an inner authenticated component so demo requests, including disabled and error states, never mount auth hooks. Preserve other routes. Use full document navigation across the demo boundary to unload existing session listeners rather than inheriting an app shell.
2. Bind a read-only adapter to the reviewed EH-185 static manifest and local assets. Validate version and source references before publication. Index point → observation → document, page and row by stable IDs, never date alone. Consume the supplied history and profile snapshots. Missing required data blocks rendering; optional preview content requires explicit approval in reviewed inputs. Never construct asset URLs from query values.
3. Extract data-only views from the document viewer, results table, `biomarker-chart.tsx` and Health Profile where needed. Keep loaders, mutation callbacks and app links in private containers. Give the public views selection and source callbacks only. Keep the synthetic label visible in narrow layouts and overlays. Provide focusable point equivalents and move focus to the selected source row; restore focus on return.
4. Store view, row, point and comparison dates in `/demo` query parameters validated together against the fixture. Push meaningful transitions, derive state on Back and reload, and replace with bare `/demo` on reset. Invalid combinations return to the initial example without echoing input. This avoids persistent browser state and private `/app` return paths.

## Risks / Trade-offs

- Shared components can acquire live effects → test network allowlists and server-side calls separately, including signed-in cookies and failure states.
- Refactoring the root provider can disrupt private pages → verify session continuity outside the demo and check adjacent route names.
- An asset can disappear after validation → show a labelled unavailable state, never retry against patient endpoints.

## Migration Plan

The owner authorized production validation before final sign-off. The Railway production server defaults to enabled; all other environments default to off. An explicit `INTERACTIVE_DEMO_ENABLED=false` overrides the production default. Disable and invalidate cached demo responses on any isolation failure; retest both session states before reopening. No data migration.
