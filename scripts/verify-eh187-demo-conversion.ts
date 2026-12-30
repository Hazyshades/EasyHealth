import assert from "node:assert/strict";
import { claimDemoStage, parseDemoEvent } from "../src/lib/demo/conversion";

const data = new Map<string, string>();
const storage = () => ({
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => data.set(key, value),
});
const visit = (stage: Parameters<typeof claimDemoStage>[0], session = "a") =>
  claimDemoStage(stage, session, storage).map((event) => parseDemoEvent(event)?.name);

assert.deepEqual([...visit("started"), ...visit("document"), ...visit("biomarker")], [
  "demo_started",
  "demo_document_viewed",
  "demo_biomarker_viewed",
]);
assert.deepEqual(visit("finalProfile"), ["demo_health_profile_viewed", "demo_completed"]);
assert.deepEqual(visit("signupStarted"), ["demo_signup_started"]);
assert.deepEqual(visit("guestAccepted"), ["demo_guest_started"]);
for (const stage of ["document", "started", "biomarker", "finalProfile", "signupStarted", "guestAccepted"] as const) {
  assert.deepEqual(visit(stage), []);
}
assert.deepEqual(visit("started", "b"), ["demo_started"]);
assert.deepEqual(visit("started", "a"), []);
assert.deepEqual(visit("started", ""), []);

const unavailable = (): never => { throw new Error("storage disabled"); };
assert.deepEqual(claimDemoStage("started", "c", unavailable), []);
assert.deepEqual(claimDemoStage("started", "c", () => ({ ...storage(), setItem: unavailable })), []);
assert.deepEqual(visit("document", "c"), ["demo_document_viewed"]);

for (const extra of [{ value: 42 }, { documentId: "sample" }, { text: "note" }, { url: "https://example.org" }, { other: false }]) {
  assert.equal(parseDemoEvent({ name: "demo_started", ...extra }), null);
}
for (const name of ["review_completed", "upload_accepted", "demo_started sample", null, 42]) {
  assert.equal(parseDemoEvent({ name }), null);
}
assert.equal(parseDemoEvent(Object.create({ name: "demo_started" })), null);
console.log("EH-187: demo payload and session checks passed");
