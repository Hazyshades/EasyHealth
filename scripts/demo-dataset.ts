import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  buildPersistedResolverDecisionTrace,
  MEASUREMENT_CATALOG_MANIFEST_VERSION,
  MEASUREMENT_RESOLVER_VERSION,
  MEASUREMENT_NORMALIZATION_VERSION,
  presentObservation,
  resolveMeasurementDefinition,
} from "../src/lib/biomarkers";
import { MEASUREMENT_CATALOG_MANIFEST_DIGEST } from "../src/lib/biomarkers/measurement-registry-release";
import { buildMeasurementComparisonSeries, type ComparisonObservation } from "../src/lib/biomarker-comparison";
import { ASSESSMENT_EXCLUSION_LABELS } from "../src/lib/health-profile-assessment-eligibility";
import { projectHealthProfileLaboratoryAdmission } from "../src/lib/health-profile-input";
import { buildHealthProfile, type ObservationInput } from "../src/lib/health-systems";

const file = new URL("../data/interactive-demo.json", import.meta.url);
const asOf = "2026-12-01";
const registryVersion = "2026-08-23.0";

function report(id: string, observed_at: string, lab: "A" | "B") {
  return { id, observed_at, lab_name: `Synthetic Lab ${lab}`, original_filename: `${id}.json`, document_type: "lab_result" };
}

const reports = [
  report("demo-baseline", "2024-02-20", "A"),
  report("demo-followup", "2026-08-14", "B"),
  report("demo-latest", "2026-11-25", "A"),
];

function row(document_id: string, name: "Glucose" | "Creatinine", value: number,
  unit: "mg/dL" | "mmol/L" | "µmol/L", ref_low: number, ref_high: number,
  verification: "user_verified" | "pending" = "user_verified") {
  return { id: `${document_id}-${name.toLowerCase()}`, document_id, name, value, unit, ref_low, ref_high, verification };
}

const rows = [
  row("demo-baseline", "Glucose", 90, "mg/dL", 70, 99),
  row("demo-baseline", "Creatinine", 76, "µmol/L", 45, 110),
  row("demo-followup", "Glucose", 5, "mmol/L", 3.9, 5.5),
  row("demo-latest", "Glucose", 117, "mg/dL", 70, 99),
  row("demo-latest", "Creatinine", 84, "µmol/L", 45, 110, "pending"),
];

function admit(source: typeof rows[number], observed_at: string) {
  const resolution = resolveMeasurementDefinition({
    rawLabel: source.name, rawUnit: source.unit, specimen: "serum", valueKind: "numeric",
  });
  assert.equal(resolution.result, "resolved", source.id);
  const key = resolution.measurementDefinitionKey;
  const trace = buildPersistedResolverDecisionTrace(resolution, {
    inputEvidenceHash: createHash("sha256").update(JSON.stringify(source)).digest("hex"),
    catalogManifestVersion: registryVersion,
    catalogManifestDigest: MEASUREMENT_CATALOG_MANIFEST_DIGEST,
    resolverVersion: MEASUREMENT_RESOLVER_VERSION,
  });
  return projectHealthProfileLaboratoryAdmission({
    labUnitSystem: "si",
    observation: {
      ...source, observed_at, measurement_definition_key: key, resolution_status: resolution.result,
      observation_kind: "lab", specimen: "serum", modifier: "none", ordinal: null,
      value_kind: "numeric", value_text: String(source.value), raw_reference_text: `${source.ref_low}-${source.ref_high}`,
    },
    relation: {
      observation_id: source.id,
      is_active: true, resolver_result: resolution.result, verification_status: source.verification,
      measurement_definition_key: key, analyte_key: resolution.analyteKey,
      input_evidence_hash: trace.inputEvidenceHash, input_identity_format_version: "1",
      catalog_manifest_version: trace.catalogManifestVersion, catalog_manifest_digest: trace.catalogManifestDigest,
      resolver_version: trace.resolverVersion, normalization_version: MEASUREMENT_NORMALIZATION_VERSION,
      resolver_decision_trace: trace, resolver_trace_schema_version: trace.schemaVersion,
      resolver_evidence: {
        version: 2, selectedCandidateKey: key, outcome: resolution.result,
        candidates: trace.candidates.map(({ candidateKey }) => ({ candidateKey })),
      },
    },
  });
}

function build() {
  assert.equal(MEASUREMENT_CATALOG_MANIFEST_VERSION, registryVersion);
  const inputs: ObservationInput[] = [];
  const observations: ComparisonObservation[] = [];
  const exclusions = [];
  for (const source of rows) {
    const document = reports.find((r) => r.id === source.document_id);
    assert(document, source.id);
    const decision = admit(source, document.observed_at);
    if (decision.kind === "excluded") {
      exclusions.push({ id: source.id, reason: decision.reason, explanation: ASSESSMENT_EXCLUSION_LABELS[decision.reason] });
    } else {
      inputs.push(decision.input);
    }
    const { outcome, resolution } = decision.evidence;
    const display = decision.kind === "accepted" ? decision.input : presentObservation({
      ...source, resolved_measurement_binding: outcome.resolvedMeasurementBinding,
    }, "si");
    observations.push({
      ...display, id: source.id, name: source.name, document_id: document.id, documents: document,
      observed_at: document.observed_at, measurement_definition_key: outcome.measurementDefinitionKey,
      trend_eligible: resolution.eligibility.trendEligible,
      conversion_eligible: resolution.eligibility.conversionEligible,
      original_value: source.value, original_unit: source.unit,
      original_ref_low: source.ref_low, original_ref_high: source.ref_high,
    });
  }
  const history = buildMeasurementComparisonSeries(observations).map(({ points, ...series }) => ({
    ...series,
    points: points.map(({ source, ...point }) => {
      assert(source);
      return { ...point, documentId: source.documentId };
    }),
  }));
  const profile = buildHealthProfile(inputs, reports, { freshnessAsOf: asOf, freshnessEvaluatedAt: `${asOf}T00:00:00.000Z` });
  const systems = profile.systems.map(({ id, scoreability, state_score, score_readiness, markers }) => ({
    id, scoreability, state_score, reasons: score_readiness.reasons.map(({ code }) => code),
    markers: markers.map(({ observation_id, key, status, freshness_status, value, unit }) =>
      ({ observation_id, key, status, freshness_status, value, unit })),
  }));
  return {
    synthetic: true, subject: "demo-person", asOf, registryVersion, registryDigest: MEASUREMENT_CATALOG_MANIFEST_DIGEST,
    reports, rows, history, assessment: { overall_state_score: profile.overall_state_score, systems, exclusions },
  };
}

const data = build();
type DemoDataset = typeof data;

function validate(data: DemoDataset) {
  const docs = new Map(data.reports.map((r) => [r.id, r]));
  const sources = new Map(data.rows.map((r) => [r.id, r]));
  assert.equal(docs.size, data.reports.length);
  assert.equal(sources.size, data.rows.length);
  assert(new Set(data.reports.map((r) => r.observed_at)).size >= 3);
  assert(new Set(data.reports.map((r) => r.lab_name)).size >= 2);
  for (const r of data.reports) {
    assert.match(r.id, /^demo-(baseline|followup|latest)$/);
    assert.match(r.observed_at, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(r.lab_name, /^Synthetic Lab [AB]$/);
    assert.deepEqual(r, report(r.id, r.observed_at, r.lab_name === "Synthetic Lab A" ? "A" : "B"), "Unexpected metadata");
  }
  for (const r of data.rows) assert(docs.has(r.document_id));
  for (const series of data.history) {
    for (const p of series.points) {
      const source = sources.get(p.id);
      assert(source && source.document_id === p.documentId, "Broken source link");
      assert.equal(docs.get(p.documentId)?.observed_at, p.observedAt);
      assert.deepEqual([p.nativeValue, p.nativeUnit, p.nativeReferenceLow, p.nativeReferenceHigh],
        [source.value, source.unit, source.ref_low, source.ref_high]);
    }
  }
  const creatinine = data.history.find((s) => s.measurementDefinitionKey === "creatinine_serum");
  assert.deepEqual(creatinine?.points.map((p) => p.id), ["demo-baseline-creatinine", "demo-latest-creatinine"]);
  const glucose = data.history.find((s) => s.measurementDefinitionKey === "glucose_serum");
  assert(glucose?.normalized && glucose.unit === "mmol/L");
  assert.deepEqual(glucose.points.map((p) => p.id), ["demo-baseline-glucose", "demo-followup-glucose", "demo-latest-glucose"]);
  assert.equal(glucose.points[0]!.displayValue, glucose.points[1]!.displayValue);
  const { systems, exclusions } = data.assessment;
  assert(systems.some((s) => s.scoreability === "incomplete"));
  const markers = systems.flatMap((s) => s.markers);
  for (const m of markers) assert(m.observation_id && sources.get(m.observation_id)?.verification === "user_verified");
  assert(markers.some((m) => m.status === "out_of_range"));
  assert(markers.some((m) => m.observation_id === "demo-baseline-creatinine" && m.freshness_status === "outdated"));
  assert.deepEqual(exclusions.map((e) => [e.id, e.reason]), [["demo-latest-creatinine", "verification_required"]]);
  for (const e of exclusions) assert(e.explanation && sources.get(e.id)?.verification === "pending");
}

function serialize(dataset: DemoDataset) {
  return JSON.stringify(dataset, null, 2) + "\n";
}

validate(data);
const bytes = serialize(data);
if (process.argv[2] === "--write") {
  writeFileSync(file, bytes);
} else {
  assert.equal(process.argv[2], "--check");
  assert.equal(serialize(build()), bytes);
  assert(readFileSync(file, "utf8") === bytes, "Demo fixture drift: review before publishing");
  const broken = structuredClone(data);
  broken.history[0]!.points[0]!.id = "missing";
  assert.throws(() => validate(broken), /Broken source link/);
  broken.history[0]!.points[0]!.id = "demo-followup-glucose";
  broken.history[0]!.points[0]!.documentId = "demo-baseline";
  assert.throws(() => validate(broken), /Broken source link/);
  const unsafe = structuredClone(data);
  Object.assign(unsafe.reports[0]!, { author: "unexpected" });
  assert.throws(() => validate(unsafe), /Unexpected metadata/);
}
console.log(`EH-185 ${process.argv[2]}: ${createHash("sha256").update(bytes).digest("hex")}`);
