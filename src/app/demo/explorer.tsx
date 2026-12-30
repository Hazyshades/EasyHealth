"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { BiomarkerChart } from "@/components/biomarker-chart";
import { approvedPreview, chartPoints, demoView, type DemoData } from "@/lib/demo";
import { DemoProfile } from "./profile";
import { DemoResults } from "./results";

export function DemoExplorer({ data }: { data: DemoData }) {
  const query = useSearchParams();
  const router = useRouter();
  const state = demoView(data, query);
  const preview = approvedPreview(data);
  const previousSource = useRef<string | null>(null);
  const source = state.view === "source" ? state.source.id : null;
  useEffect(() => {
    const previous = previousSource.current;
    previousSource.current = source;
    if (!source && previous) {
      const links = document.querySelectorAll<HTMLElement>(`a[href="/demo?source=${previous}"]`);
      Array.from(links).find(link => link.getClientRects().length)?.focus();
    }
  }, [source]);

  const history = state.view === "history" ? state : null;
  const points = history && chartPoints(data, history.points);
  const tabs = [
    ["results", "Results", "/demo"],
    ["history", "History", `/demo?row=${history?.row ?? "demo-latest-glucose"}`],
    ["profile", "Health Profile", "/demo?view=profile"],
  ];
  return (
    <div className="min-h-screen bg-eh-canvas-bg text-eh-text-primary">
      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <span className="font-semibold text-eh-brand">EasyHealth</span>
          <span className="text-center text-sm font-medium">Synthetic data · Read only</span>
          <Link href="/demo" replace className="p-2 text-sm font-semibold text-eh-brand underline">Reset</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10 [&_a]:scroll-mt-24">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Lab results across three visits</h1>
        <p className="mt-2 text-eh-text-secondary">Compare measurements or open a report to see the lab’s original values.</p>
        <nav aria-label="Example views" className="mb-6 mt-4 flex flex-wrap gap-5 border-b">
          {tabs.map(([view, label, href]) => (
            <Link key={view} href={href} aria-current={state.view === view ? "page" : undefined}
              className="border-b-2 border-transparent py-3 font-medium aria-[current=page]:border-eh-brand aria-[current=page]:text-eh-brand">
              {label}
            </Link>
          ))}
        </nav>
        {state.view === "profile" && <>
          <DemoProfile data={data} />
          {preview && <section className="mt-6 border-t pt-4"><h2 className="font-semibold">Pathway preview: {preview.title}</h2><p>{preview.description}</p></section>}
        </>}
        {(state.view === "results" || state.view === "source") && (
          <DemoResults data={data} source={!!source} selected={source ?? ""} />
        )}
        {history && points && <section className="rounded-xl border bg-white p-3 sm:p-6">
          <h2 className="text-xl font-semibold">{history.series.label}</h2>
          <div className="my-4 flex flex-wrap gap-4">
            {(["row", "compare"] as const).map(field => (
              <label className="flex flex-col gap-1 text-sm font-medium" key={field}>
                {field === "row" ? "Study date" : "Compare with"}
                <select className="rounded-md border bg-white p-2" value={history[field] ?? ""}
                  onChange={event => {
                    const value = event.target.value;
                    const row = field === "row" ? value : history.row;
                    const compare = field === "compare" ? value : history.compare;
                    router.push(`/demo?row=${row}${compare && compare !== row ? `&compare=${compare}` : ""}`, { scroll: false });
                  }}>
                  {field === "compare" && <option value="">All dates</option>}
                  {history.series.points.map(point => (
                    <option key={point.id} value={point.id} disabled={field === "compare" && point.id === history.row}>{point.observedAt}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <BiomarkerChart data={points} points={points} selectedObservationId={history.row} biomarkerName={history.series.label} linkPoints />
        </section>}
      </main>
    </div>
  );
}
