import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch as matches } from "next/experimental/testing/server";
import { config, middleware } from "../src/middleware";
import { approvedPreview, chartPoints, demoView, type DemoData } from "../src/lib/demo";
import { parseDemo } from "../src/lib/demo-data";

async function verify() {
  const data = parseDemo(readFileSync("data/interactive-demo.json"));
  assert(data);
  for (const change of [{ registryVersion: "unknown" }, { reports: [] }, { rows: [] }, { synthetic: false }]) {
    assert.equal(parseDemo(Buffer.from(JSON.stringify({ ...data, ...change }, null, 2) + "\n")), null);
  }
  const view = (query: string) => demoView(data, new URLSearchParams(query));
  for (const series of data.history) {
    for (const point of chartPoints(data, series.points)) {
      const state = view(point.source.href.split("?")[1]);
      assert(state.view === "source");
      const report: DemoData["reports"][number] | undefined =
        data.reports.find(r => r.id === state.source.document_id);
      assert.equal(report?.original_filename, point.source.filename);
      assert.equal(report?.observed_at, point.observed_at);
      assert.equal(state.source.id, point.id);
      assert.equal(state.source.value, point.native_value);
      assert.equal(state.source.unit, point.native_unit);
    }
  }
  const pair = view("row=demo-latest-glucose&compare=demo-baseline-glucose");
  assert(pair.view === "history");
  assert.deepEqual(pair.points.map(p => [p.displayValue, p.displayUnit]), [[5, "mmol/L"], [6.49, "mmol/L"]]);
  const pending = view("row=demo-latest-creatinine&compare=demo-baseline-creatinine");
  assert(pending.view === "history");
  assert.deepEqual(pending.points.map(p => p.displayValue), [76, 84]);
  assert(data.assessment.exclusions.some(item => item.id === pending.row));
  assert(!data.assessment.systems.some(system => system.markers.some(marker => marker.observation_id === pending.row)));
  for (const query of ["", "source=private", "source=demo-latest-glucose&row=x", "row=unknown", "row=demo-latest-glucose&compare=demo-baseline-creatinine", "row=demo-latest-glucose&compare=demo-latest-glucose", "row=demo-latest-glucose&row=x"]) {
    assert.equal(view(query).view, "results");
  }
  assert.equal(approvedPreview(data), null);
  const pathway = { title: "Example", description: "Read only", approved: false };
  assert.equal(approvedPreview({ ...data, pathway }), null);
  assert.equal(approvedPreview({ ...data, pathway: { ...pathway, approved: true } })?.title, "Example");

  for (const flag of [undefined, "false", "true"]) {
    if (flag) process.env.INTERACTIVE_DEMO_ENABLED = flag;
    else delete process.env.INTERACTIVE_DEMO_ENABLED;
    for (const url of ["/demo", "/demo/", "/demo?source=demo-latest-glucose"]) {
      assert(matches({ config, url }));
      for (const cookie of ["", "sb-test-auth-token=unreadable"]) {
        const response = await middleware(new NextRequest(`https://example.test${url}`, { headers: { cookie } }));
        assert.equal(response.status, flag === "true" ? 200 : 404);
        assert.equal(response.headers.get("cache-control"), "private, no-store");
        assert(!response.headers.has("set-cookie"));
      }
    }
  }
  assert(!matches({ config, url: "/demo-private" }));
  assert(matches({ config, url: "/app/profile" }));
  console.log("EH-186 fixture, source, navigation, preview and gate checks passed");
}

void verify();
