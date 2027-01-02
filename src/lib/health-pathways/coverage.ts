import { getMeasurementDefinition } from "../biomarkers/measurement-resolution";
import { snakeCaseToken } from "../biomarkers/normalize";
import type { ResolverResult } from "../biomarkers/types";
import { coerceClinicalModifier, type ValueKind } from "../biomarkers/qualitative";
import { evaluateAssessmentEligibility } from "../health-profile-assessment-eligibility";
import {
  evaluateObservationFreshness,
  getFreshnessMaxAgeDays,
  isCompleteCalendarDate,
  HEALTH_PROFILE_FRESHNESS_POLICY,
} from "../health-profile-freshness";
import type { PathwayDefinition } from "./index";

export const PATHWAY_COVERAGE_STATUSES = [
  "Available",
  "Needs review",
  "Outdated",
  "Incompatible",
  "Not assessable",
  "Missing",
] as const;

export type PathwayCoverageStatus = (typeof PATHWAY_COVERAGE_STATUSES)[number];

export type PathwayCoverageObservation = Readonly<{
  profileId: string;
  observationId: string;
  documentId: string | null;
  measurementDefinitionKey: string | null;
  specimen: string | null;
  modifier: string | null;
  observedAt: string | null;
  deleted?: boolean;
  hasActiveRevision: boolean;
  outcome: ResolverResult | null;
  registryBindingReady: boolean;
  verificationStatus: string | null;
  valueKind: ValueKind | null;
  value: unknown;
  valueText?: string | null;
  rawReferenceText: string | null;
  refLow: unknown;
  refHigh: unknown;
}>;

export type PathwayCoverageSource = Readonly<{
  observationId: string;
  documentId: string | null;
}>;

export type PathwayCoverageGroup = Readonly<{
  id: string;
  required: boolean;
  status: PathwayCoverageStatus;
  reason: string;
  sources: readonly PathwayCoverageSource[];
}>;

export type PathwayCoverageResult = Readonly<{
  evaluation: "evaluated" | "unavailable";
  reason: string | null;
  profileId: string;
  pathwayId: string | null;
  version: number | null;
  asOf: string;
  groups: readonly PathwayCoverageGroup[];
  coverage: Readonly<{
    satisfied: number;
    required: number;
    ratio: string;
  }>;
}>;

const STATUS_RANK: Record<PathwayCoverageStatus, number> = {
  Available: 5,
  "Needs review": 4,
  Outdated: 3,
  Incompatible: 2,
  "Not assessable": 1,
  Missing: 0,
};

const REVIEW_REASONS: Readonly<Record<string, true>> = {
  no_active_revision: true,
  incomplete_resolution: true,
  candidate_only_identity: true,
  verification_required: true,
};

function unavailable(
  profileId: string,
  asOf: string,
  reason: string,
  pathway: PathwayDefinition | null,
): PathwayCoverageResult {
  return {
    evaluation: "unavailable",
    reason,
    profileId,
    pathwayId: pathway?.id ?? null,
    version: pathway?.version ?? null,
    asOf,
    groups: [],
    coverage: { satisfied: 0, required: 0, ratio: "N/A" },
  };
}

function canonicalModifier(value: string | null | undefined): string | null {
  const coerced = coerceClinicalModifier(value);
  if (coerced === "none") return null;
  const token = snakeCaseToken(coerced);
  if (!token || token === "none") return null;
  return token === "postprandial" ? "post_prandial" : token;
}

function mealTimingModifier(
  value: string | null | undefined,
): "fasting" | "post_prandial" | null {
  const modifier = canonicalModifier(value);
  return modifier === "fasting" || modifier === "post_prandial" ? modifier : null;
}

function modifierCompatible(
  measurementKey: string,
  expected: string | null,
  actual: string | null,
): boolean {
  if (expected !== null) return canonicalModifier(actual) === expected;
  const definition = getMeasurementDefinition(measurementKey);
  if (!definition) return false;
  if (definition.requiredModifiers?.length) {
    const modifier =
      mealTimingModifier(actual) ?? snakeCaseToken(actual ?? "");
    return (
      !!modifier &&
      modifier !== "none" &&
      definition.requiredModifiers.includes(modifier)
    );
  }
  const timing = mealTimingModifier(actual);
  return !timing || definition.timing === timing;
}

function specimenCompatible(expected: string, actual: string | null): boolean {
  const stated = snakeCaseToken(actual ?? "");
  if (!stated || stated === "unspecified" || stated === "none" || stated === "unknown")
    return true;
  return stated === snakeCaseToken(expected);
}

function pathwayMaxAgeDays(pathway: PathwayDefinition): number {
  if (pathway.systemIds.length === 0) {
    return HEALTH_PROFILE_FRESHNESS_POLICY.defaultMaxAgeDays;
  }
  return Math.min(
    ...pathway.systemIds.map((systemId) => getFreshnessMaxAgeDays(systemId)),
  );
}

function compareRecency(
  left: PathwayCoverageObservation,
  right: PathwayCoverageObservation,
): number {
  const leftDate = left.observedAt;
  const rightDate = right.observedAt;
  const leftHasDate = isCompleteCalendarDate(leftDate);
  const rightHasDate = isCompleteCalendarDate(rightDate);
  if (!leftHasDate && rightHasDate) return -1;
  if (leftHasDate && !rightHasDate) return 1;
  if (leftHasDate && rightHasDate) {
    const byDate = leftDate.trim().localeCompare(rightDate.trim());
    if (byDate !== 0) return byDate;
  }
  return left.observationId.localeCompare(right.observationId);
}

function classify(
  observation: PathwayCoverageObservation,
  alternatives: PathwayDefinition["groups"][number]["alternatives"],
  asOf: string,
  maxAgeDays: number,
): { status: PathwayCoverageStatus; reason: string } | null {
  const alternative = alternatives.find(
    (item) => item.measurementKey === observation.measurementDefinitionKey,
  );
  if (!alternative) return null;
  if (
    !specimenCompatible(alternative.specimen, observation.specimen) ||
    !modifierCompatible(
      alternative.measurementKey,
      alternative.modifier,
      observation.modifier,
    )
  ) {
    return {
      status: "Incompatible",
      reason: "Specimen or modifier does not match this pathway group.",
    };
  }

  const eligibility = evaluateAssessmentEligibility({
    hasActiveRevision: observation.hasActiveRevision,
    outcome: observation.outcome,
    registryBindingReady: observation.registryBindingReady,
    hasReviewedAssessmentBinding: true,
    verificationStatus: observation.verificationStatus,
    valueKind: observation.valueKind,
    value: observation.value,
    valueText: observation.valueText,
    rawReferenceText: observation.rawReferenceText,
    refLow: observation.refLow,
    refHigh: observation.refHigh,
  });
  if (!eligibility.eligible && eligibility.exclusionReason) {
    if (REVIEW_REASONS[eligibility.exclusionReason] === true) {
      return {
        status: "Needs review",
        reason: "This result still needs review before it can cover the group.",
      };
    }
    return {
      status: "Not assessable",
      reason: "This result cannot be used as numeric pathway evidence.",
    };
  }

  const freshness = evaluateObservationFreshness({
    measuredAt: observation.observedAt,
    asOf,
    maxAgeDays,
  });
  if (freshness === "outdated") {
    return {
      status: "Outdated",
      reason: "The matching result is older than the pathway freshness window.",
    };
  }
  if (freshness !== "current") {
    return {
      status: "Not assessable",
      reason: "Currentness could not be evaluated for this result.",
    };
  }
  return {
    status: "Available",
    reason: "A current eligible result covers this group.",
  };
}

export function evaluatePathwayCoverage(options: {
  profileId: string;
  pathway: PathwayDefinition | null | undefined;
  observations: readonly PathwayCoverageObservation[];
  asOf: string;
}): PathwayCoverageResult {
  const { profileId, pathway, observations, asOf } = options;
  if (!isCompleteCalendarDate(asOf)) {
    return unavailable(profileId, asOf, "The as-of date is not a calendar date.", pathway ?? null);
  }
  if (!pathway || pathway.status !== "approved") {
    return unavailable(
      profileId,
      asOf,
      "Coverage needs an approved pathway definition.",
      pathway ?? null,
    );
  }

  const authorized = observations.filter(
    (observation) =>
      observation.profileId === profileId && observation.deleted !== true,
  );
  const maxAgeDays = pathwayMaxAgeDays(pathway);
  const groups = [...pathway.groups]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((group) => {
      let selected: {
        observation: PathwayCoverageObservation;
        status: PathwayCoverageStatus;
        reason: string;
      } | null = null;
      for (const observation of authorized) {
        const classified = classify(observation, group.alternatives, asOf, maxAgeDays);
        if (!classified) continue;
        if (
          !selected ||
          STATUS_RANK[classified.status] > STATUS_RANK[selected.status] ||
          (classified.status === selected.status &&
            compareRecency(observation, selected.observation) > 0)
        ) {
          selected = { observation, ...classified };
        }
      }
      if (!selected) {
        return {
          id: group.id,
          required: group.required,
          status: "Missing" as const,
          reason: "No authorized result covers this group.",
          sources: [],
        };
      }
      return {
        id: group.id,
        required: group.required,
        status: selected.status,
        reason: selected.reason,
        sources: [
          {
            observationId: selected.observation.observationId,
            documentId: selected.observation.documentId,
          },
        ],
      };
    });

  const required = groups.filter((group) => group.required);
  const satisfied = required.filter((group) => group.status === "Available").length;
  return {
    evaluation: "evaluated",
    reason: null,
    profileId,
    pathwayId: pathway.id,
    version: pathway.version,
    asOf,
    groups,
    coverage: {
      satisfied,
      required: required.length,
      ratio: required.length === 0 ? "N/A" : `${satisfied}/${required.length}`,
    },
  };
}
