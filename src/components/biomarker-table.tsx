"use client";

import Link from "next/link";
import { isCensoredLabValueCell } from "@/lib/biomarkers";
import {
  ASSESSMENT_EXCLUSION_LABELS,
  type AssessmentExclusionReason,
} from "@/lib/health-profile-assessment-eligibility";
import { buildHealthNavigationPath } from "@/lib/health-navigation";
import { getKnowledgeArticleHref } from "@/lib/knowledge-base/links";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { SurfaceCard } from "@/components/ui/surface-card";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/ui/data-table";

type Observation = {
  id: string;
  name: string;
  measurement_definition_key: string | null;
  analyte_key: string | null;
  resolution_status: string | null;
  verification_status?: string | null;
  registry_binding_ready?: boolean;
  assessment_eligible?: boolean;
  assessment_exclusion_reason?: AssessmentExclusionReason | null;
  value: number | null;
  unit: string;
  ref_low: number | null;
  ref_high: number | null;
  observed_at: string;
  document_id: string | null;
  documents?: { id: string; original_filename: string } | null;
  converted?: boolean;
  conversion_note?: string | null;
  original_value?: number | null;
  original_unit?: string | null;
  value_kind?: string | null;
  value_text?: string | null;
  specimen?: string | null;
  modifier?: string | null;
};

type StatusInfo = {
  label: string;
  variant: "success" | "warning" | "info" | "neutral";
};

function displayValue(
  o: Pick<Observation, "value_text" | "value_kind" | "value" | "unit">,
): string {
  if (isCensoredLabValueCell(o.value_text)) {
    return o.value_text?.trim() || "—";
  }
  if (o.value_kind && o.value_kind !== "numeric") {
    return o.value_text?.trim() || "—";
  }
  if (o.value == null) return o.value_text?.trim() || "—";
  return `${o.value}${o.unit ? ` ${o.unit}` : ""}`;
}

function biomarkerStatus(o: Observation): StatusInfo {
  if (isCensoredLabValueCell(o.value_text)) {
    return { label: "Threshold result", variant: "neutral" };
  }
  if (!o.registry_binding_ready) {
    if (o.resolution_status === "partial") {
      return { label: "More details needed", variant: "info" };
    }
    if (o.resolution_status === "ambiguous") {
      return { label: "Multiple possible matches", variant: "warning" };
    }
    if (o.resolution_status === "unmapped") {
      return { label: "Measurement not recognized", variant: "neutral" };
    }
    return { label: "Needs review", variant: "warning" };
  }
  if (o.value_kind && o.value_kind !== "numeric") {
    return { label: "Text result", variant: "neutral" };
  }
  if (o.value == null || (o.ref_low == null && o.ref_high == null)) {
    return { label: "No range", variant: "neutral" };
  }
  if (o.ref_low != null && o.value < o.ref_low) {
    return { label: "Low", variant: "info" };
  }
  if (o.ref_high != null && o.value > o.ref_high) {
    return { label: "Attention", variant: "warning" };
  }
  return { label: "Normal", variant: "success" };
}
function observationSourceHref(
  observation: Observation,
  returnTo: string,
): string | null {
  if (!observation.documents?.id) return null;
  // prettier-ignore
  return buildHealthNavigationPath(`/app/documents/${observation.documents.id}`, {
    measurement: observation.measurement_definition_key,
    observation: observation.id,
    returnTo,
  });
}

export function BiomarkerTable({
  observations,
  selectedObservationId = null,
  sourceReturnTo = "/app/biomarkers",
}: {
  observations: Observation[];
  selectedObservationId?: string | null;
  sourceReturnTo?: string;
}) {
  if (!observations.length) {
    return (
      <SurfaceCard padding="lg" className="border-dashed text-center">
        <p className="text-[var(--eh-text-secondary)] mb-4">
          No biomarkers match your filters.
        </p>
        <Button
          asChild
          className="rounded-xl bg-[var(--eh-brand)] hover:bg-[var(--eh-brand)]/90"
        >
          <Link href="/app/upload">Upload your first lab</Link>
        </Button>
      </SurfaceCard>
    );
  }

  return (
    <BiomarkerTableView
      selectedObservationId={selectedObservationId}
      rows={observations.map((o) => ({
        ...o,
        status: biomarkerStatus(o),
        sourceHref: observationSourceHref(o, sourceReturnTo),
        knowledgeHref: getKnowledgeArticleHref(o.measurement_definition_key),
        assessmentExclusion: o.assessment_exclusion_reason
          ? ASSESSMENT_EXCLUSION_LABELS[o.assessment_exclusion_reason]
          : null,
      }))}
    />
  );
}

type ResultRow = Omit<
  Observation,
  "measurement_definition_key" | "analyte_key" | "resolution_status"
> & {
  status: StatusInfo;
  sourceHref: string | null;
  sourceLabel?: string;
  historyHref?: string;
  knowledgeHref?: string | null;
  assessmentExclusion?: string | null;
};

function ResultName({ row, selected }: { row: ResultRow; selected: boolean }) {
  return row.historyHref ? (
    <Link
      href={row.historyHref}
      aria-current={selected ? "true" : undefined}
      aria-label={`${row.name} history, ${row.observed_at}`}
      className="inline-block py-2 text-[var(--eh-brand)] underline underline-offset-4"
    >
      {row.name}
    </Link>
  ) : (
    <span>{row.name}</span>
  );
}

export function BiomarkerTableView({
  rows,
  selectedObservationId,
}: {
  rows: ResultRow[];
  selectedObservationId: string | null;
}) {
  return (
    <>
      <div className="hidden md:block">
        <DataTable>
          <DataTableHead>
            <tr>
              <DataTableHeaderCell>Biomarker</DataTableHeaderCell>
              <DataTableHeaderCell>Value</DataTableHeaderCell>
              <DataTableHeaderCell>Reference</DataTableHeaderCell>
              <DataTableHeaderCell>Status</DataTableHeaderCell>
              <DataTableHeaderCell>Date</DataTableHeaderCell>
              <DataTableHeaderCell>Source</DataTableHeaderCell>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {rows.map((o) => {
              const { status, sourceHref, knowledgeHref, assessmentExclusion } = o;
              const selected = o.id === selectedObservationId;
              return (
                <DataTableRow
                  key={o.id}
                  className={selected ? "bg-[var(--eh-brand-soft)]" : undefined}
                >
                  <DataTableCell className="font-medium">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <ResultName row={o} selected={selected} />
                      {knowledgeHref ? (
                        <Link
                          href={knowledgeHref}
                          aria-label={`Learn about ${o.name}`}
                          className="text-xs font-medium text-[var(--eh-brand)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eh-brand)]"
                        >
                          Learn
                        </Link>
                      ) : null}
                    </div>
                    {(o.specimen && o.specimen !== "unspecified") ||
                    (o.modifier && o.modifier !== "none") ? (
                      <span className="mt-0.5 block text-caption font-normal text-[var(--eh-text-secondary)]">
                        {[
                          o.specimen !== "unspecified" ? o.specimen : null,
                          o.modifier !== "none" ? o.modifier : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    ) : null}
                  </DataTableCell>
                  <DataTableCell>
                    <span>{displayValue(o)}</span>
                    {o.converted && o.original_unit != null && (
                      <span
                        className="mt-0.5 block text-caption text-[var(--eh-text-secondary)]"
                        title={o.conversion_note ?? undefined}
                      >
                        Lab: {o.original_value} {o.original_unit}
                      </span>
                    )}
                  </DataTableCell>
                  <DataTableCell className="text-[var(--eh-text-secondary)]">
                    {o.ref_low != null && o.ref_high != null
                      ? `${o.ref_low} – ${o.ref_high}`
                      : o.ref_low != null
                        ? `≥ ${o.ref_low}`
                        : o.ref_high != null
                          ? `≤ ${o.ref_high}`
                          : "—"}
                  </DataTableCell>
                  <DataTableCell>
                    <StatusChip variant={status.variant}>
                      {status.label}
                    </StatusChip>
                    {assessmentExclusion ? (
                      <p className="mt-1 max-w-56 text-xs text-[var(--eh-text-muted)]">
                        Not used in assessment: {assessmentExclusion}
                      </p>
                    ) : null}
                  </DataTableCell>
                  <DataTableCell className="text-[var(--eh-text-secondary)]">
                    {o.observed_at}
                  </DataTableCell>
                  <DataTableCell className="text-[var(--eh-text-secondary)]">
                    {sourceHref ? (
                      <Link
                        href={sourceHref}
                        aria-label={o.sourceLabel}
                        aria-current={selected && !o.historyHref ? "true" : undefined}
                        className="text-[var(--eh-brand)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eh-brand)]"
                      >
                        {o.documents?.original_filename}
                      </Link>
                    ) : (
                      (o.documents?.original_filename ?? "—")
                    )}
                  </DataTableCell>
                </DataTableRow>
              );
            })}
          </DataTableBody>
        </DataTable>
      </div>

      <ul className="space-y-3 md:hidden">
        {rows.map((o) => {
          const { status, sourceHref, knowledgeHref, assessmentExclusion } = o;
          const selected = o.id === selectedObservationId;
          return (
            <li key={o.id}>
              <SurfaceCard
                padding="sm"
                className={
                  selected
                    ? "border-[var(--eh-brand)] bg-[var(--eh-brand-soft)]"
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-medium text-[var(--eh-text-primary)]">
                        <ResultName row={o} selected={selected} />
                      </p>
                      {knowledgeHref ? (
                        <Link
                          href={knowledgeHref}
                          aria-label={`Learn about ${o.name}`}
                          className="text-xs font-medium text-[var(--eh-brand)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eh-brand)] focus-visible:ring-offset-1"
                        >
                          Learn
                        </Link>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--eh-text-primary)]">
                      {displayValue(o)}
                      {o.converted && o.original_unit != null && (
                        <span className="mt-0.5 block text-caption text-[var(--eh-text-secondary)]">
                          Lab: {o.original_value} {o.original_unit}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-[var(--eh-text-muted)]">
                      {o.observed_at}
                      {sourceHref ? (
                        <>
                          {" · "}
                          <Link
                            href={sourceHref}
                            aria-label={o.sourceLabel}
                            aria-current={selected && !o.historyHref ? "true" : undefined}
                            className="break-words text-[var(--eh-brand)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eh-brand)]"
                          >
                            {o.documents?.original_filename}
                          </Link>
                        </>
                      ) : o.documents?.original_filename ? (
                        ` · ${o.documents.original_filename}`
                      ) : null}
                    </p>
                  </div>
                  <div className="max-w-52 text-right">
                    <StatusChip variant={status.variant}>
                      {status.label}
                    </StatusChip>
                    {assessmentExclusion ? (
                      <p className="mt-1 text-xs text-[var(--eh-text-muted)]">
                        Not used in assessment: {assessmentExclusion}
                      </p>
                    ) : null}
                  </div>
                </div>
              </SurfaceCard>
            </li>
          );
        })}
      </ul>
    </>
  );
}
