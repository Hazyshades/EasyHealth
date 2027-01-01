import assert from "node:assert/strict";
import { mock } from "node:test";
import { createPathwayCatalog } from "../src/lib/health-pathways";
import { buildHealthProfile } from "../src/lib/health-systems";
import { approvedFixture as original } from "./fixtures/eh188";

const evaluatedAt = "2026-09-11T12:00:00Z";
mock.timers.enable({ apis: ["Date"], now: Date.parse(evaluatedAt) });

function profile() {
  const source = {
    id: "synthetic-document",
    original_filename: "synthetic.pdf",
    observed_at: "2026-09-10",
    lab_name: "Synthetic",
    document_type: "lab_result",
  };
  return buildHealthProfile(
    [
      {
        observation_id: "synthetic-observation",
        observation_kind: "lab",
        resolution_status: "resolved",
        measurement_definition_key: "fasting_glucose",
        biomarker_key: "fasting_glucose",
        name: "Fasting glucose",
        specimen: "plasma",
        modifier: "fasting",
        value_kind: "numeric",
        value: 5,
        unit: "mmol/L",
        ref_low: 3.9,
        ref_high: 5.5,
        document_id: source.id,
        observed_at: source.observed_at,
      },
    ],
    [source],
    { freshnessEvaluatedAt: evaluatedAt },
  );
}

const before = profile();
assert.equal(before.biomarker_observation_count, 1);
assert.ok(
  before.systems.some((system) =>
    system.markers.some(
      (marker) => marker.measurement_definition_key === "fasting_glucose",
    ),
  ),
);
const input = JSON.parse(JSON.stringify(original));
const catalog = createPathwayCatalog([input], []);
assert.deepEqual(profile(), before);
const { id, groups } = original;
input.groups[0].alternatives.length = 0;
input.title.en = "altered";
assert.deepEqual(catalog.get(id), original);
assert.deepEqual(catalog.list(), [original]);
assert.equal(Reflect.set(catalog.list(), 0, null), false);
assert.equal(
  Reflect.set(
    catalog.get(id, 1)!.groups[0].alternatives[0],
    "specimen",
    "other",
  ),
  false,
);
assert.deepEqual(catalog.get(id), original);

const [required, optional] = groups;
const [serum] = required.alternatives;
const [fasting] = optional.alternatives;
function invalid(patch: Record<string, unknown>, reason: RegExp) {
  assert.throws(
    () =>
      createPathwayCatalog(
        [
          { ...original, id: "valid" },
          { ...original, ...patch },
        ],
        [],
      ),
    reason,
  );
}
for (const version of [0, -1, 1.5, "1", Number.MAX_SAFE_INTEGER + 1])
  invalid({ version }, /version/);
for (const badId of ["", " ", "contains space"]) {
  invalid({ id: badId }, /Invalid ID/);
  invalid({ groups: [{ ...required, id: badId }] }, /Invalid ID/);
}
for (const field of ["title", "description"]) {
  for (const locale of ["en", "ru"]) {
    for (const value of [" \t", undefined])
      invalid({ [field]: { ...original.title, [locale]: value } }, /en|ru/);
  }
}
invalid({ status: "published" }, /status/);
invalid({ review: undefined }, /review provenance/);
invalid({ review: { ...original.review, reviewerId: " " } }, /reviewerId/);
for (const reviewedAt of [
  undefined,
  "2026-09-10",
  "2026-02-29T12:00:00Z",
  "2026-09-10T12:00:00+02:00",
]) {
  invalid({ review: { ...original.review, reviewedAt } }, /reviewedAt/);
}
invalid({ systemIds: ["general"] }, /unknown named system/);
invalid({ systemIds: ["unknown"] }, /unknown named system/);
for (const article of [
  "measurement:en:missing",
  "panel:en:cbc",
  "https://example.invalid",
]) {
  invalid({ articleIds: [article] }, /nonpublic article/);
}
invalid({ groups: [] }, /groups/);
invalid({ groups: [optional] }, /required group/);
invalid(
  { groups: [required, { ...optional, id: required.id }] },
  /duplicate group/,
);
invalid({ groups: [{ ...required, alternatives: [] }] }, /alternatives/);
invalid(
  { groups: [{ ...required, alternatives: [serum, serum] }] },
  /duplicate measurement/,
);
invalid(
  { groups: [required, { ...optional, alternatives: [serum] }] },
  /duplicate measurement/,
);
for (const [alternative, reason] of [
  [{ ...serum, measurementKey: "unknown" }, /unreviewed measurement/],
  [
    {
      ...serum,
      measurementKey: "total_protein_unspecified",
      specimen: "unspecified",
    },
    /unreviewed measurement/,
  ],
  [{ ...serum, specimen: "plasma" }, /expected specimen/],
  [{ ...serum, modifier: "fasting" }, /expected modifier/],
  [{ ...serum, modifier: undefined }, /modifier/],
  [{ ...fasting, modifier: null }, /expected modifier/],
  [{ ...fasting, modifier: "post_prandial" }, /expected modifier/],
] as const) {
  invalid({ groups: [{ ...required, alternatives: [alternative] }] }, reason);
}

const draft = { ...original, version: 2, status: "draft", review: undefined };
const hidden = { ...draft, id: "draft-only", groups: [optional] };
const mixed = createPathwayCatalog([draft, hidden, original], [original]);
assert.deepEqual(mixed.list(), [original]);
assert.deepEqual(mixed.get(id), original);
assert.equal(mixed.get(id, 2), undefined);
assert.equal(mixed.get(hidden.id), undefined);
assert.equal(mixed.get(hidden.id, 2), undefined);
assert.equal(mixed.get(id, 3), undefined);
invalid({ status: "draft", articleIds: ["panel:en:cbc"] }, /nonpublic article/);
assert.throws(
  () => createPathwayCatalog([original, { ...draft, version: 1 }], []),
  /duplicate version/,
);
assert.throws(
  () => createPathwayCatalog([original], [original, original]),
  /duplicate release/,
);
assert.throws(
  () => createPathwayCatalog([draft], [draft]),
  /baseline contains a draft/,
);
assert.throws(
  () => createPathwayCatalog([draft], [original]),
  /release removed/,
);
assert.throws(
  () => createPathwayCatalog([{ ...draft, version: 1 }], [original]),
  /release demoted/,
);

const reordered = {
  ...original,
  groups: [
    optional,
    { ...required, alternatives: [...required.alternatives].reverse() },
  ],
};
assert.deepEqual(
  createPathwayCatalog([reordered], [original]).get(id),
  reordered,
);
const edited = structuredClone(original);
edited.groups[0].alternatives.pop();
for (const changed of [
  edited.groups,
  [required],
  [required, { ...optional, required: true }],
  [required, { ...optional, id: "renamed" }],
  [
    { ...required, alternatives: optional.alternatives },
    { ...optional, alternatives: required.alternatives },
  ],
]) {
  assert.throws(
    () => createPathwayCatalog([{ ...original, groups: changed }], [original]),
    /membership changed/,
  );
}
const second = { ...edited, version: 2 };
const tenth = { ...original, version: 10 };
const retainedDraft = { ...draft, version: 1 };
for (const released of [[], [second]]) {
  const withDraft = createPathwayCatalog([retainedDraft, second], released);
  assert.deepEqual(withDraft.list(), [second]);
  assert.deepEqual(withDraft.get(id), second);
  assert.equal(withDraft.get(id, 1), undefined);
}
const versions = createPathwayCatalog([tenth, original, second], [original]);
assert.deepEqual(versions.list(), [tenth]);
assert.deepEqual(versions.get(id), tenth);
assert.deepEqual(versions.get(id, 2), second);
assert.deepEqual(versions.get(id, 1), original);
assert.throws(
  () => createPathwayCatalog([tenth, second], [tenth]),
  /must exceed/,
);
mock.timers.reset();
console.log(
  "EH-188 passed: JSON, references, release history, visibility, immutable reads and full Health Profile equality",
);
