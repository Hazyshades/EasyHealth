import type pack from "../../data/interactive-demo.json";

export type DemoData = typeof pack & {
  pathway?: { approved: boolean; title: string; description: string };
};

export function approvedPreview({ pathway }: DemoData) {
  return pathway?.approved === true ? pathway : null;
}

export function isDemoRoute(pathname: string | null) {
  return pathname === "/demo" || pathname === "/demo/";
}

export function demoView(data: DemoData, query: Pick<URLSearchParams, "get" | "keys">) {
  const results = { view: "results" } as const;
  let count = 0;
  for (const key of query.keys()) {
    if (!key || ++count > 2) return results;
  }
  if (count === 1) {
    if (query.get("view") === "profile") return { view: "profile" } as const;
    const source = data.rows.find(row => row.id === query.get("source"));
    if (source) return { view: "source", source } as const;
  }
  const row = query.get("row");
  const compare = query.get("compare");
  if (count !== (compare === null ? 1 : 2)) return results;
  const series = data.history.find(item => item.points.some(point => point.id === row));
  if (!row || !series) return results;
  if (compare !== null && (compare === row || !series.points.some(p => p.id === compare))) return results;
  const points = compare === null ? series.points : series.points.filter(p => p.id === row || p.id === compare);
  return { view: "history", series, row, compare, points } as const;
}

export function chartPoints(data: DemoData, points: DemoData["history"][number]["points"]) {
  return points.map(point => {
    const report = data.reports.find(item => item.id === point.documentId)!;
    return {
      id: point.id,
      observed_at: point.observedAt,
      value: point.displayValue,
      unit: point.displayUnit,
      native_value: point.nativeValue,
      native_unit: point.nativeUnit,
      native_ref_low: point.nativeReferenceLow,
      native_ref_high: point.nativeReferenceHigh,
      laboratory: report.lab_name,
      source: { href: `/demo?source=${point.id}`, filename: report.original_filename },
    };
  });
}
