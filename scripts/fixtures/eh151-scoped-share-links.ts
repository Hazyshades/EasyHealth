import { createHmac, randomUUID } from "node:crypto";
import {
  assertDoctorVisitBrief,
  REPORT_SECTION_IDS,
} from "../../src/lib/report-contract";
import { MEDICAL_DISCLAIMER } from "../../src/lib/schemas/biomarkers";
import type { ShareRow } from "../../src/lib/share-links/repository";

export const SHARE_TEST_TOKEN_KEYS = JSON.stringify({
  "2026-1": "test-share-token-key-2026-1-strong",
  "2025-1": "test-share-token-key-2025-1-strong",
});
export const SHARE_TEST_CURRENT_KEY_VERSION = "2026-1";
export const SHARE_TEST_ATTESTATION_KEY =
  "test-trusted-ingress-attestation-key-strong";
export const SHARE_TEST_RATE_LIMIT_PEPPER =
  "test-rate-limit-pepper-strong-value";
export const SHARE_TEST_PIN_PROOF_PEPPER = "test-pin-proof-pepper-strong-value";

export function configureShareTestEnvironment(): void {
  process.env.SHARE_TOKEN_KEY_RING = SHARE_TEST_TOKEN_KEYS;
  process.env.SHARE_TOKEN_CURRENT_KEY_VERSION = SHARE_TEST_CURRENT_KEY_VERSION;
  process.env.SHARE_TRUSTED_PROXY_CIDRS = "10.0.0.0/8";
  process.env.SHARE_TRUSTED_PROXY_ATTESTATION_KEY = SHARE_TEST_ATTESTATION_KEY;
  process.env.SHARE_TRUSTED_PROXY_ATTESTATION_MAX_AGE_SECONDS = "30";
  process.env.SHARE_RATE_LIMIT_PEPPER = SHARE_TEST_RATE_LIMIT_PEPPER;
  process.env.SHARE_PIN_PROOF_PEPPER = SHARE_TEST_PIN_PROOF_PEPPER;
  process.env.SHARE_PIN_PROOF_TTL_SECONDS = "900";
  process.env.SHARE_RATE_LIMIT_WINDOW_SECONDS = "60";
  process.env.SHARE_RATE_LIMIT_REQUESTER_FAILURES = "30";
  process.env.SHARE_RATE_LIMIT_TOKEN_FAILURES = "10";
}

export function signedIngressRequest(
  clientAddress: string,
  peerAddress: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Request {
  const requestId = randomUUID();
  const timestamp = String(nowSeconds);
  const frame = `${requestId}.${timestamp}.${clientAddress}`;
  const signature = createHmac("sha256", SHARE_TEST_ATTESTATION_KEY)
    .update(frame, "utf8")
    .digest("base64url");
  return new Request("https://easyhealth.test/api/share/token", {
    headers: {
      "X-EH-Edge-Client-Address": clientAddress,
      "X-EH-Edge-Request-Id": requestId,
      "X-EH-Edge-Timestamp": timestamp,
      "X-EH-Edge-Signature": signature,
      "User-Agent": "Mozilla/5.0 fixture",
    },
  });
}

export function ingressRuntime(peerAddress: string) {
  return { getImmediatePeerAddress: () => peerAddress };
}

export function createPublicShareHttpFixture(
  tokenDigest: string,
  pin: { hash: string; salt: string },
) {
  const profileId = "11111111-1111-4111-8111-111111111111";
  const reportId = "22222222-2222-4222-8222-222222222222";
  const documentId = "33333333-3333-4333-8333-333333333333";
  const sourceRowId = "44444444-4444-4444-8444-444444444444";
  const shareId = "55555555-5555-4555-8555-555555555555";
  const proofId = "66666666-6666-4666-8666-666666666666";
  const sourceId = `src_${"a".repeat(32)}`;
  const content = assertDoctorVisitBrief({
    schema_version: "eh148.v1",
    report_kind: "doctor_visit_brief",
    generated_at: "2026-09-18T12:00:00.000Z",
    detail_level: "standard",
    requested_scope: { kind: "explicit", document_ids: [documentId] },
    source_document_ids: [documentId],
    sources: [{
      source_id: sourceId,
      kind: "finding",
      document_id: documentId,
      snapshot: {
        kind: "finding",
        label: "Synthetic document",
        observed_at: null,
        finding_text: "Synthetic finding.",
        impression: null,
      },
    }],
    claims: [{
      id: "claim-finding",
      section: "document_summary",
      kind: "source_fact",
      origin: "generated",
      factual: true,
      citations: [{ source_id: sourceId, document_id: documentId }],
      status: "supported",
      template_id: "source_fact_snapshot",
      template_params: { source_id: sourceId, include_date: false },
      text: "Synthetic finding.",
    }],
    sections: REPORT_SECTION_IDS.map((id) =>
      id === "document_summary"
        ? { id, items: [{ type: "claim_ref", claim_id: "claim-finding" }] }
        : id === "source_ledger"
          ? { id, items: [{ type: "source_ref", source_id: sourceId }] }
          : { id, items: [], empty_state: "no_data" },
    ),
    limitations: [],
    disclaimer: MEDICAL_DISCLAIMER,
    validation: { status: "valid", version: "eh150.v1", issue_codes: [] },
    overview: "Synthetic report.",
  });
  const share: ShareRow = {
    share_id: shareId,
    profile_id: profileId,
    report_id: reportId,
    token_key_version: SHARE_TEST_CURRENT_KEY_VERSION,
    pin_hash: pin.hash,
    pin_salt: pin.salt,
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    revoked_at: null,
    download_policy: "documents",
    allowed_export_formats: ["json"],
    document_ids: [documentId],
    last_accessed_at: null,
  };
  const state = {
    share,
    content,
    snapshotStatus: "available",
    sourceStatus: "accepted",
    documentAvailable: true,
    failDocumentRead: false,
    mappingsAvailable: true,
    rateLimitAllowed: true,
    rateLimitStoreAvailable: true,
    onStorageDownload: null as (() => void) | null,
    calls: [] as string[],
    events: [] as Record<string, unknown>[],
    proofs: new Map<string, { shareId: string; expiresAt: string }>(),
  };
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== "https://eh151-supabase.test") {
      throw new Error(`Unexpected fixture request origin: ${url.origin}`);
    }
    const name = url.pathname.split("/").at(-1)!;
    state.calls.push(name);
    if (url.pathname.includes("/storage/v1/")) {
      state.onStorageDownload?.();
      return new Response("synthetic-document-bytes");
    }
    if (!url.pathname.includes("/rpc/")) {
      if (name === "report_evidence_sources") {
        return Response.json(state.mappingsAvailable ? [{
          source_id: sourceId,
          source_kind: "finding",
          source_row_id: sourceRowId,
          document_id: documentId,
        }] : []);
      }
      if (name === "document_extracted_findings") {
        if (state.sourceStatus === "removed") return Response.json([]);
        return Response.json([{
          id: sourceRowId,
          profile_id: profileId,
          document_id: documentId,
          status: state.sourceStatus,
        }]);
      }
      if (name === "documents") {
        if (state.failDocumentRead) {
          return Response.json({ message: "Synthetic store failure" }, { status: 503 });
        }
        return Response.json(state.documentAvailable ? [{
          id: documentId,
          profile_id: profileId,
          original_filename: "synthetic.txt",
          mime_type: "text/plain",
          storage_path: `${profileId}/${documentId}/original.txt`,
          original_storage_path: `${profileId}/${documentId}/original.txt`,
          lifecycle_state: "active",
          upload_state: "complete",
          archived_at: null,
        }] : []);
      }
      throw new Error(`Unexpected fixture table: ${name}`);
    }
    const args = await request.json() as Record<string, unknown>;
    switch (name) {
      case "read_report_share_by_digest":
        return Response.json(args.p_token_digest === tokenDigest ? state.share : null);
      case "read_report_snapshot":
        return Response.json({
          status: state.snapshotStatus,
          report: {
            id: reportId,
            title: "Synthetic shared report",
            report_type: "doctor_visit_brief",
            detail_level: "standard",
            abnormal_only: false,
            content: state.content,
            summary_preview: "Synthetic report.",
            created_at: "2026-09-18T12:00:00.000Z",
            actual_source_document_ids: [documentId],
            source_scope_known: true,
            validation_status: state.content.validation.status,
            validation_version: state.content.validation.version,
            validation_issue_codes: state.content.validation.issue_codes,
            invalidated_at: null,
          },
        });
      case "create_report_share_pin_proof":
        state.proofs.set(String(args.p_proof_digest), {
          shareId: String(args.p_share_id),
          expiresAt: String(args.p_expires_at),
        });
        return Response.json([{ proof_id: proofId, expires_at: args.p_expires_at }]);
      case "read_report_share_pin_proof": {
        const proof = state.proofs.get(String(args.p_proof_digest));
        return Response.json(proof && proof.shareId === args.p_share_id ? {
          proof_id: proofId,
          share_id: proof.shareId,
          expires_at: proof.expiresAt,
        } : null);
      }
      case "consume_report_share_rate_limit":
        return Response.json({
          allowed: state.rateLimitAllowed,
          retry_after_seconds: state.rateLimitAllowed ? 0 : 60,
          store_available: state.rateLimitStoreAvailable,
        });
      case "touch_report_share_last_accessed":
        state.share.last_accessed_at = String(args.p_observed_at);
        return Response.json([{
          share_id: shareId,
          last_accessed_at: state.share.last_accessed_at,
        }]);
      case "write_report_share_access_event":
        state.events.push(args);
        return Response.json("77777777-7777-4777-8777-777777777777");
      default:
        throw new Error(`Unexpected fixture RPC: ${name}`);
    }
  };
  return { state, fetch, documentId };
}
