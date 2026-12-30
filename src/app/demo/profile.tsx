import { BODY_MAP_VIEWBOX, BodySilhouette } from "@/components/body-silhouette";
import type { DemoData } from "@/lib/demo";

function ResultSource({ data, row }: { data: DemoData; row: DemoData["rows"][number] }) {
  const report = data.reports.find((item) => item.id === row.document_id)!;
  return (
    <a
      href={`/demo?source=${encodeURIComponent(row.id)}`}
      className="inline-flex min-h-11 items-center text-sm font-medium text-teal-800 underline underline-offset-4"
    >
      View {row.name} source ({report.observed_at})
    </a>
  );
}

export function DemoProfile({ data }: { data: DemoData }) {
  const { systems, overall_state_score, exclusions } = data.assessment;
  return (
    <section aria-labelledby="demo-profile-title">
      <h2 id="demo-profile-title" className="text-xl font-semibold">Health Profile</h2>
      <p className="mt-1 text-sm text-slate-600">
        As of <time dateTime={data.asOf}>{data.asOf}</time> · Overall score: {overall_state_score ?? "Unavailable"}
      </p>
      <div className="mt-5 grid items-start gap-6 md:grid-cols-[minmax(18rem,2fr)_3fr]">
        <nav aria-label="Jump to a body system" className="relative mx-auto grid w-full max-w-sm grid-cols-2 gap-y-5 py-8">
          <svg aria-hidden="true" viewBox={BODY_MAP_VIEWBOX} className="absolute inset-0 mx-auto h-full w-full">
            <BodySilhouette />
          </svg>
          {systems.map((system) => (
            <a
              key={system.id}
              href={`#profile-${system.id}`}
              className="relative inline-flex min-h-11 items-center justify-self-start rounded-full border border-slate-300 bg-white px-2 text-sm font-medium capitalize text-slate-800 odd:justify-self-end hover:border-teal-700 hover:text-teal-800 sm:px-3"
            >
              {system.id}
            </a>
          ))}
        </nav>
        <div className="divide-y divide-slate-200">
          {systems.map((system) => (
            <section
              key={system.id}
              id={`profile-${system.id}`}
              tabIndex={-1}
              className="scroll-mt-24 px-2 py-3 target:bg-teal-50"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold capitalize">{system.id}</h3>
                <span className="text-sm text-slate-600">
                  {system.state_score ?? (system.scoreability === "non_scoreable" ? "Not scored" : "Incomplete")}
                </span>
              </div>
              {system.reasons.includes("missing") && (
                <p className="text-sm text-slate-600">Required results are missing.</p>
              )}
              {system.markers.map((marker) => {
                const row = data.rows.find((item) => item.id === marker.observation_id)!;
                return (
                  <div key={row.id} className="mt-2 text-sm">
                    <p className="font-medium tabular-nums">
                      {row.name}: {marker.value} {marker.unit}
                    </p>
                    <p>
                      {marker.status === "in_range" ? "Within" : "Outside"} the lab reference range
                      {" · "}{marker.freshness_status === "current" ? "Current" : "Outdated"}
                    </p>
                    <ResultSource data={data} row={row} />
                  </div>
                );
              })}
            </section>
          ))}
          {exclusions.map((exclusion) => {
            const row = data.rows.find((item) => item.id === exclusion.id)!;
            return (
              <section key={row.id} className="px-2 py-3">
                <h3 className="font-semibold">Excluded from this assessment</h3>
                <p className="mt-1 text-sm">{row.name}: {row.value} {row.unit}. {exclusion.explanation}</p>
                <ResultSource data={data} row={row} />
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
