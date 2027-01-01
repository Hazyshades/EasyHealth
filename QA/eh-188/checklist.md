# EH-188: Health pathway contracts

**Roadmap status:** Local implementation, pending release checks for [#318](https://github.com/Hazyshades/EasyHealth/issues/318)  
**Build / environment:** Local `eh-188-graphify`, Windows x64, Node 24.21.0, Corepack pnpm 9.15.4  
**Test run date:** 2027-01-01 local  
**Tester:** Orca implementation worker

## Interface checks

**Not manually testable yet. Result: N/A.** There is no pathway screen, registration control or endpoint. No account or patient document is needed. The catalog describes which measurements belong together. It does not change Health Profile scores.

## Developer evidence required

Architecture owns reproduction from the repository root with dependencies installed. Use only `scripts/fixtures/eh188.ts` and the synthetic observation in `scripts/verify-eh188-health-pathways.ts`. Do not add the fixture to the authored catalog or release baseline.

1. Run `pnpm test:eh188`. **Pass.** The EN/RU JSON round trip preserved two required-group alternatives, an optional fasting measurement, links and review details. Invalid IDs, versions, blank or missing translations, missing approval evidence, invalid dates, unknown or provisional measurements, wrong specimen or modifier, unknown systems, inaccessible articles, empty groups, duplicate membership and optional-only approval were rejected.
2. In the same run, verify public reads and history. **Pass.** Draft-only and exact draft reads returned no result. Version 10 outranked 2. Input and returned-object mutations did not change results. Reordering passed; edited membership, changed required flags, duplicate versions, removal and demotion failed. A higher version retained the old release.
   - Keep draft v1 alongside approved v2, then record v2 in the release baseline. Both catalogs must expose only v2. Direct v1 lookup must return no result. Publishing a new lower version or demoting a released version must still fail.
   - The test fixes the article review clock at `2026-09-11T12:00:00Z`. The production build must use the current date and reject stale links.
3. Compare the entire Health Profile before and after registration. **Pass.** One synthetic fasting glucose marker was present. Both outputs matched at `2026-09-11T12:00:00Z`.
4. Run `pnpm prebuild`. **Pass.** Knowledge Base: 10 published, 0 stale. Health pathways: 0 public. `definitions.json` and `released.json` are separate empty inputs under `src/lib/health-pathways/`. Clinical Product must review the release snapshot separately before adding an approval. A full Next.js build was not run.
5. Run `pnpm typecheck`, `pnpm check:fail-fast-verification` and `pnpm check:ci-suite-coverage-contract`. **Pass.** On this host a temporary PATH shim forwarded nested `pnpm` calls to `corepack.cmd pnpm` for prebuild and typecheck.
6. Run `pnpm check:ci-suite-coverage`. **Fail, unrelated to EH-188.** 139 covered, including `test:eh188` in `verify`. The only orphan was `test:eh187` (`scripts/verify-eh187-demo-conversion.ts`). **Retest owner:** EH-187 maintainer and CI owner, restore workflow coverage and rerun this command before release.

## Out of scope

No pathway UI, clinical approval, scoring, Registry changes, enrollment or patient data. Remote CI and the public review link belong to the selected deliverable; the release owner supplies them after independent review.
