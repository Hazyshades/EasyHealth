import assert from "node:assert/strict";
import {
  evaluatePathwayCoverage,
  type PathwayCoverageObservation,
  type PathwayDefinition,
} from "../src/lib/health-pathways";
import { buildHealthProfile } from "../src/lib/health-systems";
import { approvedFixture } from "./fixtures/eh188";

const asOf = "2026-12-01";
const profileId = "profile-a";

const pathway = {
  ...approvedFixture,
  id: "synthetic-coverage",
  groups: [
    approvedFixture.groups[0],
    {
      id: "kidney",
      required: true,
      alternatives: [
        {
          measurementKey: "creatinine_serum",
          specimen: "serum",
          modifier: null,
        },
      ],
    },
    {
      id: "a1c",
      required: true,
      alternatives: [
        {
          measurementKey: "hba1c_whole_blood",
          specimen: "whole_blood",
          modifier: null,
        },
      ],
    },
    approvedFixture.groups[1],
  ],
} satisfies PathwayDefinition;

function observation(
  id: string,
  overrides: Partial<PathwayCoverageObservation> = {},
): PathwayCoverageObservation {
  return {
    profileId,
    observationId: id,
    documentId: `doc-${id}`,
    measurementDefinitionKey: "glucose_serum",
    specimen: "serum",
    modifier: "none",
    observedAt: "2026-11-20",
    hasActiveRevision: true,
    outcome: "resolved",
    registryBindingReady: true,
    verificationStatus: "user_verified",
    valueKind: "numeric",
    value: 5,
    valueText: "5",
    rawReferenceText: "3.9-5.5",
    refLow: 3.9,
    refHigh: 5.5,
    ...overrides,
  };
}

function cover(
  observations: readonly PathwayCoverageObservation[],
  definition: PathwayDefinition | null = pathway,
  date = asOf,
  profile = profileId,
) {
  return evaluatePathwayCoverage({
    profileId: profile,
    pathway: definition,
    observations,
    asOf: date,
  });
}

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
    { freshnessAsOf: asOf, freshnessEvaluatedAt: `${asOf}T00:00:00.000Z` },
  );
}

const glucose = observation("g1");
const kidney = observation("k1", {
  measurementDefinitionKey: "creatinine_serum",
  specimen: "serum",
  value: 80,
  valueText: "80",
  rawReferenceText: "45-110",
  refLow: 45,
  refHigh: 110,
});
const a1c = observation("a1", {
  measurementDefinitionKey: "hba1c_whole_blood",
  specimen: "whole_blood",
  value: 5.4,
  valueText: "5.4",
  rawReferenceText: "4.0-5.6",
  refLow: 4,
  refHigh: 5.6,
});
const optional = observation("o1", {
  measurementDefinitionKey: "fasting_glucose",
  specimen: "plasma",
  modifier: "fasting",
});

const twoOfThree = cover([glucose, kidney, optional, glucose]);
assert.equal(twoOfThree.evaluation, "evaluated");
assert.equal(twoOfThree.coverage.ratio, "2/3");
assert.equal(
  twoOfThree.groups.find((group) => group.id === "a1c")?.status,
  "Missing",
);
assert.equal(
  twoOfThree.groups.find((group) => group.id === "fasting")?.status,
  "Available",
);
assert.deepEqual(
  twoOfThree.groups.find((group) => group.id === "glucose")?.sources,
  [{ observationId: "g1", documentId: "doc-g1" }],
);
assert.equal(JSON.stringify(twoOfThree).includes("5.5"), false);

const shuffled = cover([optional, kidney, glucose, glucose]);
assert.deepEqual(shuffled, twoOfThree);

const boundaryCurrent = cover([
  observation("edge", { observedAt: "2025-12-01" }),
  kidney,
  a1c,
]);
assert.equal(
  boundaryCurrent.groups.find((group) => group.id === "glucose")?.status,
  "Available",
);
const boundaryOutdated = cover([
  observation("old", { observedAt: "2025-11-30" }),
  kidney,
  a1c,
]);
assert.equal(
  boundaryOutdated.groups.find((group) => group.id === "glucose")?.status,
  "Outdated",
);
assert.equal(boundaryOutdated.coverage.ratio, "2/3");

const incompatible = cover([
  observation("wrong-specimen", { specimen: "plasma" }),
  observation("wrong-specimen-a1c", {
    measurementDefinitionKey: "hba1c_whole_blood",
    specimen: "serum",
  }),
  kidney,
]);
assert.equal(
  incompatible.groups.find((group) => group.id === "glucose")?.status,
  "Incompatible",
);
assert.equal(
  incompatible.groups.find((group) => group.id === "a1c")?.status,
  "Incompatible",
);
assert.equal(
  cover([
    observation("wrong-modifier", {
      measurementDefinitionKey: "fasting_glucose",
      specimen: "plasma",
      modifier: "none",
    }),
  ]).groups.find((group) => group.id === "fasting")?.status,
  "Incompatible",
);
assert.equal(
  cover([
    observation("pp", {
      measurementDefinitionKey: "post_prandial_glucose_plasma",
      specimen: "plasma",
      modifier: "post-prandial",
    }),
  ]).groups.find((group) => group.id === "fasting")?.status,
  "Missing",
);
const postMeal = {
  ...pathway,
  groups: [
    {
      id: "post-meal",
      required: true,
      alternatives: [
        {
          measurementKey: "post_prandial_glucose_plasma",
          specimen: "plasma",
          modifier: "post_prandial",
        },
      ],
    },
  ],
} satisfies PathwayDefinition;
assert.equal(
  cover(
    [
      observation("pp", {
        measurementDefinitionKey: "post_prandial_glucose_plasma",
        specimen: "plasma",
        modifier: "post-prandial",
      }),
    ],
    postMeal,
  ).groups[0]?.status,
  "Available",
);
const hemoglobin = {
  ...pathway,
  groups: [
    {
      id: "hemoglobin",
      required: true,
      alternatives: [
        {
          measurementKey: "hemoglobin_whole_blood",
          specimen: "whole_blood",
          modifier: null,
        },
      ],
    },
  ],
} satisfies PathwayDefinition;
const hemoglobinRow = {
  measurementDefinitionKey: "hemoglobin_whole_blood",
  specimen: "unspecified",
  value: 138,
  valueText: "138",
  rawReferenceText: "120-160",
  refLow: 120,
  refHigh: 160,
};
assert.equal(
  cover([observation("hb", hemoglobinRow)], hemoglobin).groups[0]?.status,
  "Available",
);
assert.equal(
  cover([observation("hb-none", { ...hemoglobinRow, specimen: "none" })], hemoglobin)
    .groups[0]?.status,
  "Available",
);
const neutrophils = {
  ...pathway,
  groups: [
    {
      id: "neutrophils",
      required: true,
      alternatives: [
        {
          measurementKey: "neutrophils_percent",
          specimen: "whole_blood",
          modifier: null,
        },
      ],
    },
  ],
} satisfies PathwayDefinition;
assert.equal(
  cover(
    [
      observation("neu", {
        measurementDefinitionKey: "neutrophils_percent",
        specimen: "whole_blood",
        modifier: "percent",
        value: 55,
        valueText: "55",
        rawReferenceText: "40-70",
        refLow: 40,
        refHigh: 70,
      }),
    ],
    neutrophils,
  ).groups[0]?.status,
  "Available",
);
assert.equal(
  cover([observation("random-glucose", { modifier: "random" })]).groups.find(
    (group) => group.id === "glucose",
  )?.status,
  "Available",
);
assert.equal(
  cover([observation("fasting-on-random", { modifier: "fasting" })]).groups.find(
    (group) => group.id === "glucose",
  )?.status,
  "Incompatible",
);

const censored = cover([
  observation("censored", { value: "<5", valueText: "<5" }),
  kidney,
  a1c,
]);
assert.equal(
  censored.groups.find((group) => group.id === "glucose")?.status,
  "Not assessable",
);

const pending = cover([
  observation("pending", { verificationStatus: "pending" }),
  kidney,
  a1c,
]);
assert.equal(
  pending.groups.find((group) => group.id === "glucose")?.status,
  "Needs review",
);

const corrected = cover([
  observation("corrected", { verificationStatus: "manually_corrected" }),
  kidney,
  a1c,
]);
assert.equal(corrected.coverage.ratio, "3/3");

const deleted = cover([
  observation("gone", { deleted: true }),
  kidney,
  a1c,
]);
assert.equal(
  deleted.groups.find((group) => group.id === "glucose")?.status,
  "Missing",
);

const isolated = cover([
  observation("foreign", { profileId: "profile-b" }),
  kidney,
  a1c,
]);
assert.equal(
  isolated.groups.find((group) => group.id === "glucose")?.status,
  "Missing",
);
assert.equal(
  isolated.groups
    .flatMap((group) => group.sources)
    .some((source) => source.observationId === "foreign"),
  false,
);

const competing = cover([
  observation("stale", { observedAt: "2024-01-01" }),
  observation("fresh-b", { observedAt: "2026-11-21" }),
  observation("fresh-a", { observedAt: "2026-11-21" }),
  kidney,
  a1c,
]);
assert.equal(
  competing.groups.find((group) => group.id === "glucose")?.sources[0]
    ?.observationId,
  "fresh-b",
);

const unavailableDate = cover([glucose], pathway, "01-12-2026");
assert.equal(unavailableDate.evaluation, "unavailable");
assert.equal(unavailableDate.groups.length, 0);
assert.equal(unavailableDate.coverage.ratio, "N/A");

const draft = cover([glucose], { ...pathway, status: "draft", review: undefined });
assert.equal(draft.evaluation, "unavailable");

const optionalOnly = {
  ...pathway,
  groups: pathway.groups.map((group) => ({ ...group, required: false })),
} satisfies PathwayDefinition;
assert.equal(cover([glucose, kidney, a1c], optionalOnly).coverage.ratio, "N/A");

const before = profile();
cover([glucose, kidney, a1c]);
assert.deepEqual(profile(), before);

console.log("EH-189 pathway coverage checks passed");
