import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import {
  hashSharePin,
  verifySharePin,
  generatePinProof,
  proofDigest,
} from "../src/lib/share-links/pin";
import { applyPublicShareResponsePolicy } from "../src/lib/share-links/public-response-policy";
import { getPublicShareExportActions } from "../src/lib/share-links/public-export-actions";
import { requireTrustedIngress } from "../src/lib/share-links/trusted-ingress";
import {
  getTrustedIngressContext,
  parseCanonicalAddress,
} from "../src/lib/share-links/trusted-ingress-transport";
import {
  InvalidShareTokenError,
  ShareTokenConfigurationError,
  digestShareToken,
  generateShareToken,
  parseShareToken,
} from "../src/lib/share-links/tokens";
import { consumeShareFailureRateLimits } from "../src/lib/share-links/rate-limit";
import {
  configureShareTestEnvironment,
  createPublicShareHttpFixture,
  ingressRuntime,
  SHARE_TEST_TOKEN_KEYS,
  signedIngressRequest,
} from "./fixtures/eh151-scoped-share-links";

function replaceHeader(request: Request, name: string, value: string): Request {
  const headers = new Headers(request.headers);
  headers.set(name, value);
  return new Request(request.url, { headers });
}

async function main(): Promise<void> {
  configureShareTestEnvironment();
  const rateLimitCalls: Record<string, unknown>[] = [];
  const rateLimitStore = {
    rpc: async (_name: string, args: Record<string, unknown>) => {
      rateLimitCalls.push(args);
      return {
        data: { allowed: true, retry_after_seconds: 0, store_available: true },
        error: null,
      };
    },
  } as unknown as Parameters<typeof consumeShareFailureRateLimits>[0];
  await consumeShareFailureRateLimits(rateLimitStore, {
    tokenKey: null,
    requesterAddress: "198.51.100.9",
    userAgent: null,
    now: new Date("2026-09-28T00:00:00.000Z"),
  });
  assert.equal(rateLimitCalls.length, 1);
  assert.equal(rateLimitCalls[0].p_limit, 30);
  assert.match(String(rateLimitCalls[0].p_key_digest), /^[0-9a-f]{64}$/);
  rateLimitCalls.length = 0;
  await consumeShareFailureRateLimits(rateLimitStore, {
    tokenKey: "a".repeat(64),
    requesterAddress: "198.51.100.9",
    userAgent: null,
    now: new Date("2026-09-28T00:00:00.000Z"),
  });
  assert.deepEqual(
    rateLimitCalls.map((call) => call.p_limit),
    [30, 10],
  );

  const generated = generateShareToken();
  const parsed = parseShareToken(generated.token);
  assert.ok(parsed);
  assert.equal(parsed.tokenKeyVersion, "2026-1");
  assert.ok(Buffer.from(parsed.random, "base64url").length >= 32);
  assert.equal(
    digestShareToken(generated.token).tokenDigest,
    generated.tokenDigest,
  );
  assert.notEqual(generated.tokenDigest, generated.token);

  const oldToken = `v2025-1.${parsed.random}`;
  assert.equal(digestShareToken(oldToken).tokenKeyVersion, "2025-1");

  process.env.SHARE_TOKEN_KEY_RING = JSON.stringify({
    "2026-1": "test-share-token-key-2026-1-strong",
    "2025-1": "test-share-token-key-2025-1-strong",
    "2024-1": "stale-share-token-key-2024-1-strong",
  });
  assert.throws(
    () => digestShareToken(generated.token),
    ShareTokenConfigurationError,
  );
  process.env.SHARE_TOKEN_KEY_RING = SHARE_TEST_TOKEN_KEYS;
  assert.equal(parseShareToken("v2026-1.short"), null);
  assert.throws(
    () => digestShareToken("unkeyed-token"),
    InvalidShareTokenError,
  );
  assert.throws(
    () => digestShareToken(`vunknown.${parsed.random}`),
    InvalidShareTokenError,
  );

  const pin = await hashSharePin("2468");
  assert.equal(await verifySharePin("2468", pin.hash, pin.salt), true);
  assert.equal(await verifySharePin("1357", pin.hash, pin.salt), false);
  const proof = generatePinProof();
  assert.notEqual(proof.proof, proof.proofDigest);
  assert.equal(proof.proofDigest, proofDigest(proof.proof));

  const validIngressRequest = signedIngressRequest("198.51.100.9", "10.2.3.4");
  const trusted = getTrustedIngressContext(
    validIngressRequest,
    ingressRuntime("10.2.3.4"),
  );
  assert.equal("edgeVerifiedClientAddress" in trusted, true);
  if ("edgeVerifiedClientAddress" in trusted) {
    assert.equal(trusted.edgeVerifiedClientAddress, "198.51.100.9");
  }
  const untrusted = getTrustedIngressContext(
    validIngressRequest,
    ingressRuntime("192.0.2.9"),
  );
  assert.equal("ok" in untrusted, true);
  if ("ok" in untrusted) assert.equal(untrusted.ok, false);
  const spoofed = getTrustedIngressContext(
    replaceHeader(validIngressRequest, "X-Forwarded-For", "198.51.100.9"),
    ingressRuntime("10.2.3.4"),
  );
  assert.equal("edgeVerifiedClientAddress" in spoofed, true);
  const badSignature = getTrustedIngressContext(
    replaceHeader(validIngressRequest, "X-EH-Edge-Signature", "spoofed"),
    ingressRuntime("10.2.3.4"),
  );
  assert.equal("ok" in badSignature, true);
  if ("ok" in badSignature) assert.equal(badSignature.ok, false);
  const directOrigin = requireTrustedIngress(validIngressRequest);
  assert.equal(directOrigin.ok, false);
  assert.equal(directOrigin.status, 503);
  assert.equal(parseCanonicalAddress("198.51.100.9")?.family, 4);

  const response = applyPublicShareResponsePolicy(new Response("fixture"));
  assert.equal(response.headers.get("Cache-Control"), "no-store, private");
  assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
  assert.deepEqual(getPublicShareExportActions(["pdf", "json"]), [
    { format: "pdf", label: "PDF" },
    { format: "json", label: "JSON" },
  ]);

  await verifyPublicResourceBoundaries();
  console.log("EH-151 scoped share route fixtures passed");
}

async function verifyPublicResourceBoundaries(): Promise<void> {
  process.env.SKIP_ENV_VALIDATION = "1";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://eh151-supabase.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service-role-key";
  // Server modules capture environment at import time; these fixtures set an isolated transport first.
  const api = await import("../src/app/api/share/[token]/route");
  const raw = await import("../src/app/api/share/[token]/documents/[documentId]/route");
  const exports = await import("../src/app/api/share/[token]/export/route");
  const pin = await import("../src/app/api/share/[token]/pin/route");
  const authorization = await import("../src/lib/share-links/authorization");
  const reportRead = await import("../src/lib/report-read");
  const originalFetch = globalThis.fetch;
  const originalIngressRuntime = globalThis.__easyhealthTrustedIngressRuntime;
  const generated = generateShareToken();
  const hashedPin = await hashSharePin("2468");
  const fixture = createPublicShareHttpFixture(generated.tokenDigest, hashedPin);
  const { state, documentId } = fixture;
  const activeExpiry = state.share.expires_at;
  globalThis.fetch = fixture.fetch;
  globalThis.__easyhealthTrustedIngressRuntime = ingressRuntime("10.2.3.4");
  const context = { params: Promise.resolve({ token: generated.token }) };
  const rawContext = {
    params: Promise.resolve({ token: generated.token, documentId }),
  };
  const request = (
    suffix = "",
    cookie?: string,
    body?: { pin: string },
  ): NextRequest => {
    const headers = new Headers(
      signedIngressRequest("198.51.100.9", "10.2.3.4").headers,
    );
    if (cookie) headers.set("Cookie", cookie);
    if (body) headers.set("Content-Type", "application/json");
    return new NextRequest(
      `https://easyhealth.test/api/share/${generated.token}${suffix}`,
      {
        headers,
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
      },
    );
  };
  const resources = [
    { name: "API", read: (cookie?: string) => api.GET(request("", cookie), context) },
    {
      name: "JSON export",
      read: (cookie?: string) => exports.GET(request("/export?format=json", cookie), context),
    },
    {
      name: "raw document",
      read: (cookie?: string) => raw.GET(request(`/documents/${documentId}`, cookie), rawContext),
    },
  ];
  try {
    globalThis.__easyhealthTrustedIngressRuntime = undefined;
    for (const resource of resources) {
      assert.equal((await resource.read()).status, 503, resource.name);
    }
    assert.equal(
      (await pin.POST(request("/pin", undefined, { pin: "2468" }), context)).status,
      503,
    );
    assert.equal(state.calls.length, 0);
    globalThis.__easyhealthTrustedIngressRuntime = ingressRuntime("10.2.3.4");
    for (const [setting, invalidValue] of [
      ["SHARE_RATE_LIMIT_PEPPER", ""],
      ["SHARE_PIN_PROOF_PEPPER", ""],
      ["SHARE_PIN_PROOF_TTL_SECONDS", "59"],
      ["SHARE_RATE_LIMIT_WINDOW_SECONDS", "301"],
      ["SHARE_RATE_LIMIT_REQUESTER_FAILURES", "0"],
      ["SHARE_RATE_LIMIT_TOKEN_FAILURES", "101"],
    ]) {
      const previous = process.env[setting];
      process.env[setting] = invalidValue;
      state.calls.length = 0;
      for (const resource of resources) {
        assert.equal((await resource.read()).status, 503, setting);
      }
      assert.equal(state.calls.length, 0, setting);
      if (previous === undefined) delete process.env[setting];
      else process.env[setting] = previous;
    }

    const established = await pin.POST(
      request("/pin", undefined, { pin: "2468" }),
      context,
    );
    assert.equal(established.status, 200);
    assert.deepEqual(await established.json(), { ok: true });
    const setCookie = established.headers.get("set-cookie")!;
    assert.match(setCookie, /__Host-eh-share-pin=[A-Za-z0-9_-]{43}/);
    assert.match(setCookie, /;\s*Secure/i);
    assert.match(setCookie, /;\s*HttpOnly/i);
    assert.match(setCookie, /;\s*SameSite=Strict/i);
    assert.match(setCookie, /;\s*Path=\//i);
    assert.doesNotMatch(setCookie, /;\s*Domain=/i);
    assert.equal(established.headers.get("Cache-Control"), "no-store, private");
    assert.equal(state.share.last_accessed_at, null);
    assert.equal(state.calls.filter((name) => name === "consume_report_share_rate_limit").length, 2);
    const cookie = setCookie.split(";")[0];
    const proofValue = cookie.slice(cookie.indexOf("=") + 1);
    assert.equal(state.proofs.has(proofValue), false);
    assert.equal(state.proofs.has(proofDigest(proofValue)), true);

    for (const resource of resources) {
      state.calls.length = 0;
      state.share.last_accessed_at = null;
      const response = await resource.read(cookie);
      assert.equal(response.status, 200, resource.name);
      assert.equal(response.headers.get("Cache-Control"), "no-store, private");
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
      assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
      assert.ok(state.share.last_accessed_at);
      assert.equal(state.calls.filter((name) => name === "touch_report_share_last_accessed").length, 1);
      const bytes = await response.text();
      assert.ok(!bytes.includes(generated.token), resource.name);
      assert.ok(!bytes.includes(proofValue), resource.name);
      assert.ok(!bytes.includes(state.share.profile_id), resource.name);
      assert.ok(!bytes.includes("original.txt"), resource.name);
    }
    const structured = await reportRead.resolveReportRead({
      profileId: state.share.profile_id,
      reportId: state.share.report_id,
    });
    assert.equal(structured.status, "structured");
    assert.equal(structured.status === "structured" && structured.can_share, true);
    const recipientReport = await reportRead.resolveReportRead({
      profileId: state.share.profile_id,
      reportId: state.share.report_id,
      mode: "share",
    });
    assert.equal(
      recipientReport.status === "structured" && recipientReport.can_share,
      false,
    );

    const proofRow = state.proofs.get(proofDigest(proofValue))!;
    const proofExpiry = proofRow.expiresAt;
    for (const proofFailure of ["missing", "malformed", "wrong", "expired", "cross-share"]) {
      proofRow.expiresAt = proofFailure === "expired"
        ? new Date(Date.now() - 1_000).toISOString()
        : proofExpiry;
      proofRow.shareId = proofFailure === "cross-share"
        ? "88888888-8888-4888-8888-888888888888"
        : state.share.share_id;
      const failedCookie = proofFailure === "missing" ? undefined
        : proofFailure === "malformed" ? "__Host-eh-share-pin=bad"
          : proofFailure === "wrong" ? `__Host-eh-share-pin=${"x".repeat(43)}` : cookie;
      for (const resource of resources) {
        state.calls.length = 0;
        state.share.last_accessed_at = null;
        const response = await resource.read(failedCookie);
        assert.equal(response.status, 401, `${resource.name}: ${proofFailure}`);
        assert.deepEqual(await response.json(), { error: "PIN required" });
        if (failedCookie) assert.match(response.headers.get("set-cookie")!, /Max-Age=0/i);
        assert.ok(!state.calls.includes("read_report_snapshot"));
        assert.ok(!state.calls.includes("touch_report_share_last_accessed"));
        assert.equal(state.share.last_accessed_at, null);
      }
    }
    proofRow.shareId = state.share.share_id;
    proofRow.expiresAt = proofExpiry;

    for (const inactive of ["revoked", "expired"]) {
      state.share.revoked_at = inactive === "revoked" ? new Date().toISOString() : null;
      state.share.expires_at = inactive === "expired"
        ? new Date(Date.now() - 1_000).toISOString() : activeExpiry;
      for (const resource of resources) {
        state.calls.length = 0;
        const response = await resource.read(cookie);
        assert.equal(response.status, 404, `${resource.name}: ${inactive}`);
        assert.match(response.headers.get("set-cookie")!, /Max-Age=0/i);
        assert.ok(!state.calls.includes("read_report_snapshot"));
        assert.ok(!state.calls.includes("touch_report_share_last_accessed"));
      }
    }
    state.share.revoked_at = null;
    state.share.expires_at = activeExpiry;

    state.rateLimitAllowed = false;
    for (const resource of resources) {
      const response = await resource.read("__Host-eh-share-pin=bad");
      assert.equal(response.status, 429);
      assert.match(response.headers.get("set-cookie")!, /Max-Age=0/i);
    }
    state.calls.length = 0;
    assert.equal(
      (await pin.POST(request("/pin", cookie, { pin: "2468" }), context)).status,
      429,
    );
    assert.ok(!state.calls.includes("create_report_share_pin_proof"));
    state.rateLimitAllowed = true;
    state.rateLimitStoreAvailable = false;
    assert.equal(
      (await pin.POST(request("/pin", cookie, { pin: "2468" }), context)).status,
      503,
    );
    assert.equal(state.events.at(-1)?.p_result, "unavailable");
    state.rateLimitStoreAvailable = true;
    state.failDocumentRead = true;
    state.calls.length = 0;
    state.share.last_accessed_at = null;
    assert.equal((await resources[0].read(cookie)).status, 503);
    assert.ok(!state.calls.includes("touch_report_share_last_accessed"));
    assert.equal(state.share.last_accessed_at, null);
    state.failDocumentRead = false;

    state.sourceStatus = "archived";
    state.calls.length = 0;
    assert.equal((await resources[2].read(cookie)).status, 404);
    assert.ok(!state.calls.includes("original.txt"));
    assert.ok(!state.calls.includes("touch_report_share_last_accessed"));
    const historical = await resources[0].read(cookie);
    assert.equal(historical.status, 200);
    const historicalPayload = await historical.json();
    assert.equal(historicalPayload.report.content.validation.status, "limited");
    assert.ok(historicalPayload.report.content.limitations.some(
      (limitation: { code: string }) => limitation.code === "SOURCE_UNAVAILABLE",
    ));
    state.sourceStatus = "removed";
    assert.equal((await resources[2].read(cookie)).status, 404);
    state.sourceStatus = "accepted";

    state.mappingsAvailable = false;
    assert.equal((await resources[2].read(cookie)).status, 404);
    state.mappingsAvailable = true;
    state.share.document_ids = [];
    assert.equal((await resources[2].read(cookie)).status, 404);
    state.share.document_ids = [documentId];
    state.share.allowed_export_formats = [];
    assert.equal((await resources[1].read(cookie)).status, 404);
    state.share.allowed_export_formats = ["json"];
    state.share.download_policy = "none";
    assert.equal((await resources[1].read(cookie)).status, 404);
    assert.equal((await resources[2].read(cookie)).status, 404);
    state.share.download_policy = "documents";

    for (const race of ["revoke", "expire", "source-archive", "document-archive", "tombstone"]) {
      state.calls.length = 0;
      state.share.last_accessed_at = null;
      state.onStorageDownload = () => {
        if (race === "revoke") state.share.revoked_at = new Date().toISOString();
        if (race === "expire") state.share.expires_at = new Date(Date.now() - 1_000).toISOString();
        if (race === "source-archive") state.sourceStatus = "archived";
        if (race === "document-archive") state.documentAvailable = false;
        if (race === "tombstone") state.snapshotStatus = "document_unavailable";
      };
      const response = await resources[2].read(cookie);
      assert.equal(response.status, 404, race);
      assert.ok(!state.calls.includes("touch_report_share_last_accessed"), race);
      assert.equal(state.share.last_accessed_at, null);
      state.share.revoked_at = null;
      state.share.expires_at = activeExpiry;
      state.sourceStatus = "accepted";
      state.documentAvailable = true;
      state.snapshotStatus = "available";
    }
    state.onStorageDownload = null;
    const pending = await authorization.authorizeShareRead({
      token: generated.token,
      cookieHeader: cookie,
      resource: { kind: "export", format: "json" },
      clientClass: "browser",
      deferSuccessfulAccess: true,
    });
    proofRow.expiresAt = new Date(Date.now() - 1_000).toISOString();
    state.calls.length = 0;
    await assert.rejects(pending.complete, authorization.SharePinRequiredError);
    assert.ok(!state.calls.includes("touch_report_share_last_accessed"));
    proofRow.expiresAt = proofExpiry;

    state.calls.length = 0;
    state.events.length = 0;
    const unknownToken = generateShareToken().token;
    const unknownResponse = await api.GET(
      request(),
      { params: Promise.resolve({ token: unknownToken }) },
    );
    assert.equal(unknownResponse.status, 404);
    assert.equal(state.calls.filter((name) => name === "consume_report_share_rate_limit").length, 1);
    assert.deepEqual(state.events, []);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.__easyhealthTrustedIngressRuntime = originalIngressRuntime;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
