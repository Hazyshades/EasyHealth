"use client";

import { useEffect, useRef } from "react";
import { BiomarkerTableView } from "@/components/biomarker-table";
import {
  DocumentSourceFrame,
  SourcePageNumber,
} from "@/components/documents/review/document-source-pane";
import type { DemoData } from "@/lib/demo";

export function DemoResults({
  data,
  selected,
  source,
}: {
  data: DemoData;
  selected: string;
  source: boolean;
}) {
  const selectedRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (source) selectedRow.current?.focus();
  }, [selected, source]);

  const reports = new Map(data.reports.map((report) => [report.id, report]));
  if (!source) {
    return (
      <section aria-labelledby="demo-results" className="min-w-0 space-y-3">
        <h2 id="demo-results" className="text-lg font-semibold">Lab results</h2>
        <p className="text-sm text-[var(--eh-text-secondary)]">
          Select a biomarker to see its history or a filename to open the original report.
        </p>
        <BiomarkerTableView
          selectedObservationId={selected}
          rows={data.rows.map((row) => {
            const document = reports.get(row.document_id)!;
            const pending = row.verification === "pending";
            return {
              ...row,
              observed_at: document.observed_at,
              documents: document,
              historyHref: `/demo?row=${row.id}`,
              sourceHref: `/demo?source=${row.id}`,
              sourceLabel: `${document.original_filename}, source for ${row.name}`,
              status: pending
                ? { label: "Pending", variant: "warning" }
                : { label: "Verified", variant: "success" },
            };
          })}
        />
      </section>
    );
  }

  const result = data.rows.find((row) => row.id === selected);
  const report = result && reports.get(result.document_id);
  if (!report) return <p role="alert">Synthetic example unavailable.</p>;

  return (
    <DocumentSourceFrame
      toolbar={
        <>
          <h2 className="break-all font-medium">{report.original_filename}</h2>
          <SourcePageNumber currentPage={1} pageCount={1} />
        </>
      }
    >
      <article className="mx-auto max-w-3xl rounded-lg bg-white px-2 py-6 text-slate-900 sm:p-8">
        <h3 className="text-lg font-semibold">{report.lab_name}</h3>
        <time className="text-sm" dateTime={report.observed_at}>{report.observed_at}</time>
        <table className="mt-6 w-full text-left text-xs tabular-nums sm:text-sm">
          <thead>
            <tr className="border-b border-slate-300">
              <th scope="col" className="p-1">Test</th>
              <th scope="col" className="p-1">Result</th>
              <th scope="col" className="p-1">Reference</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.filter((row) => row.document_id === report.id).map((row) => {
              const pinned = row.id === selected;
              return (
                <tr
                  key={row.id}
                  id={row.id}
                  ref={pinned ? selectedRow : undefined}
                  tabIndex={pinned ? -1 : undefined}
                  aria-current={pinned ? "true" : undefined}
                  className={pinned ? "scroll-mt-32 bg-amber-100 outline-2 outline-amber-600" : undefined}
                >
                  <th scope="row" className="px-1 py-4 font-medium">{row.name}</th>
                  <td className="p-1">{row.value} {row.unit}</td>
                  <td className="p-1">{row.ref_low} – {row.ref_high} {row.unit}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </article>
    </DocumentSourceFrame>
  );
}
