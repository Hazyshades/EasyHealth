import { z } from "zod";
import { getMeasurementDefinition } from "../biomarkers/measurement-resolution";
import { NAMED_BODY_SYSTEMS } from "../biomarkers/registry-v2-runtime";
import {
  articleIdentity,
  listPublishedKnowledgeBaseArticles,
} from "../knowledge-base/catalog";

const text = z.string().regex(/\S/, "Expected nonblank text");
const id = z
  .string()
  .regex(/^[a-zA-Z0-9]+(?:[._-][a-zA-Z0-9]+)*$/, "Invalid ID");
const localized = z.object({ en: text, ru: text }).strict().readonly();
const review = z
  .object({ reviewerId: text, reviewedAt: z.string().datetime() })
  .strict()
  .readonly();
const alternative = z
  .object({
    measurementKey: id,
    specimen: text,
    modifier: text.nullable(),
  })
  .strict()
  .readonly();
const group = z
  .object({
    id,
    required: z.boolean(),
    alternatives: z.array(alternative).min(1).readonly(),
  })
  .strict()
  .readonly();
const definition = z
  .object({
    id,
    version: z.number().int().positive().safe(),
    title: localized,
    description: localized,
    groups: z.array(group).min(1).readonly(),
    systemIds: z.array(id).readonly(),
    articleIds: z.array(text).readonly(),
    status: z.enum(["draft", "approved"]),
    review: review.optional(),
  })
  .strict()
  .readonly();

export type PathwayDefinition = z.infer<typeof definition>;

function validate(pathway: PathwayDefinition, articles: ReadonlySet<string>) {
  const { id, version, groups, status, review } = pathway;
  const key = `${id}@${version}`;
  if (status === "approved") {
    if (!review) throw new Error(`${key}: approval requires review provenance`);
    if (!groups.some((group) => group.required))
      throw new Error(`${key}: missing required group`);
  }
  for (const system of pathway.systemIds) {
    if (!NAMED_BODY_SYSTEMS.some((name) => name === system))
      throw new Error(`${key}: unknown named system ${system}`);
  }
  for (const article of pathway.articleIds) {
    if (!articles.has(article))
      throw new Error(`${key}: unknown or nonpublic article ${article}`);
  }

  const groupIds = new Set<string>();
  const measurements = new Set<string>();
  for (const group of groups) {
    if (groupIds.has(group.id))
      throw new Error(`${key}: duplicate group ${group.id}`);
    groupIds.add(group.id);
    for (const { measurementKey, specimen, modifier } of group.alternatives) {
      const location = `${key}/${group.id}: ${measurementKey}`;
      if (measurements.has(measurementKey))
        throw new Error(`${location}: duplicate measurement`);
      measurements.add(measurementKey);
      const measurement = getMeasurementDefinition(measurementKey);
      if (
        measurement?.maturity !== "reviewed" ||
        measurement.sourceProvenance.kind !== "registry_v2_review"
      ) {
        throw new Error(`${location}: unknown or unreviewed measurement`);
      }
      if (measurement.specimen !== specimen)
        throw new Error(
          `${location}: expected specimen ${measurement.specimen}`,
        );
      const modifiers = measurement.requiredModifiers;
      if (
        modifiers?.length
          ? modifier === null || !modifiers.includes(modifier)
          : modifier !== null
      ) {
        throw new Error(
          `${location}: expected modifier ${modifiers?.join(" or ") || "null"}`,
        );
      }
    }
  }
  return key;
}

function membership({ groups }: PathwayDefinition) {
  return JSON.stringify(
    groups
      .map(({ id, required, alternatives }) => ({
        id,
        required,
        alternatives: [...alternatives].sort((a, b) =>
          a.measurementKey.localeCompare(b.measurementKey),
        ),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  );
}

export function createPathwayCatalog(
  definitions: readonly unknown[],
  released: readonly unknown[],
) {
  const schema = z.array(definition);
  const inputs = z
    .object({ definitions: schema, released: schema })
    .parse({ definitions, released });
  const articles = new Set<string>();
  if (
    inputs.definitions.some((p) => p.articleIds.length) ||
    inputs.released.some((p) => p.articleIds.length)
  ) {
    for (const article of listPublishedKnowledgeBaseArticles())
      articles.add(articleIdentity(article));
  }
  const baseline = new Map<string, PathwayDefinition>();
  const highestRelease = new Map<string, number>();
  for (const previous of inputs.released) {
    const key = validate(previous, articles);
    if (previous.status !== "approved")
      throw new Error(`${key}: baseline contains a draft`);
    if (baseline.has(key)) throw new Error(`${key}: duplicate release`);
    baseline.set(key, previous);
    highestRelease.set(
      previous.id,
      Math.max(highestRelease.get(previous.id) ?? 0, previous.version),
    );
  }

  const seen = new Set<string>();
  const approved = new Map<string, PathwayDefinition>();
  const latest = new Map<string, PathwayDefinition>();
  for (const pathway of inputs.definitions) {
    const key = validate(pathway, articles);
    if (seen.has(key)) throw new Error(`${key}: duplicate version`);
    seen.add(key);
    const previous = baseline.get(key);
    if (pathway.status === "draft") {
      if (previous) throw new Error(`${key}: release demoted`);
      continue;
    }
    if (previous) {
      if (membership(previous) !== membership(pathway))
        throw new Error(`${key}: released membership changed`);
    } else if (pathway.version <= (highestRelease.get(pathway.id) ?? 0)) {
      throw new Error(`${key}: new version must exceed the latest release`);
    }
    approved.set(key, pathway);
    if (pathway.version > (latest.get(pathway.id)?.version ?? 0))
      latest.set(pathway.id, pathway);
  }
  for (const key of baseline.keys()) {
    if (!approved.has(key)) throw new Error(`${key}: release removed`);
  }

  const list = Object.freeze([...latest.values()]);
  return {
    list: () => list,
    get: (id: string, version?: number) =>
      version === undefined ? latest.get(id) : approved.get(`${id}@${version}`),
  };
}

export {
  evaluatePathwayCoverage,
  PATHWAY_COVERAGE_STATUSES,
  type PathwayCoverageGroup,
  type PathwayCoverageObservation,
  type PathwayCoverageResult,
  type PathwayCoverageSource,
  type PathwayCoverageStatus,
} from "./coverage";
