import { NextRequest, NextResponse } from "next/server";
import { getSessionProfileId } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveReportRead } from "@/lib/report-read";
import { noStoreJson } from "@/lib/documents/access";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteParams) {
  const profileId = await getSessionProfileId();
  if (!profileId) {
    return noStoreJson({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const result = await resolveReportRead({
      profileId,
      reportId: id,
      mode: "owner",
    });
    if (result.status === "unavailable") {
      return noStoreJson(
        {
          error:
            result.reason === "not_found"
              ? "Report not found"
              : "Report unavailable",
        },
        { status: result.reason === "not_found" ? 404 : 410 },
      );
    }
    let shareableDocuments: { id: string; label: string }[] = [];
    if (result.status === "structured" && result.can_share) {
      const { data, error } = await createAdminClient()
        .from("documents")
        .select("id, original_filename")
        .eq("profile_id", profileId)
        .eq("lifecycle_state", "active")
        .eq("upload_state", "complete")
        .in("id", result.report.content.source_document_ids);
      if (error) throw error;
      shareableDocuments = (data ?? []).map((document) => ({
        id: document.id,
        label: document.original_filename,
      }));
    }
    return noStoreJson({
      status: result.status,
      can_share: result.can_share,
      can_export: result.can_export,
      shareable_documents: shareableDocuments,
      report: result.report,
    });
  } catch {
    return noStoreJson({ error: "Report unavailable" }, { status: 500 });
  }
}
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  const profileId = await getSessionProfileId();
  if (!profileId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { error } = await createAdminClient().rpc("delete_owner_report", {
    p_profile_id: profileId,
    p_report_id: id,
  });

  if (error) {
    const notFound = error.message.includes("report_not_found");
    return NextResponse.json(
      { error: notFound ? "Report not found" : "Report deletion unavailable" },
      { status: notFound ? 404 : 409 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
