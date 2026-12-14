"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ReportBody, type ReportContent } from "@/components/report-body";
import { ReportExportActions } from "@/components/report-export-actions";
import {
  ReportShareCreate,
  type ShareableDocument,
} from "@/components/share-management/report-share-create";
import { attachmentFilename } from "@/lib/report-export/download-filename";
import type { ReportExportFormat } from "@/lib/report-export/types";
import {
  DETAIL_LEVEL_LABELS,
  REPORT_TYPE_LABELS,
  type DetailLevel,
  type ReportType,
} from "@/lib/report-prompts";

type ReportDetail = {
  id: string;
  title: string;
  report_type: ReportType;
  detail_level: DetailLevel;
  abnormal_only: boolean;
  content: ReportContent;
  created_at: string;
};

type ReportReadPayload = {
  status: "legacy" | "structured";
  can_share: boolean;
  can_export: boolean;
  shareable_documents: ShareableDocument[];
  report: ReportDetail;
};

const OWNER_EXPORT_FORMATS = [
  "pdf",
  "csv",
  "json",
] as const satisfies readonly ReportExportFormat[];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ReportDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [canExport, setCanExport] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [shareableDocuments, setShareableDocuments] = useState<
    ShareableDocument[]
  >([]);
  const [readStatus, setReadStatus] = useState<"legacy" | "structured" | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setReport(null);
    setReadStatus(null);
    setCanExport(false);
    setCanShare(false);
    setShareableDocuments([]);
    fetch(`/api/reports/${id}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Report unavailable");
        return (await response.json()) as ReportReadPayload;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setReadStatus(data.status);
        setReport(data.report);
        setCanExport(data.status === "structured" && data.can_export);
        setCanShare(data.status === "structured" && data.can_share);
        setShareableDocuments(data.shareable_documents);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : "Failed to load report");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const handleExport = useCallback(
    async (format: ReportExportFormat): Promise<void> => {
      const response = await fetch(
        `/api/reports/${id}/export?format=${encodeURIComponent(format)}`,
      );
      if (!response.ok) throw new Error("Export unavailable");
      const filename = attachmentFilename(
        response.headers.get("Content-Disposition"),
        `report.${format}`,
      );
      const url = URL.createObjectURL(await response.blob());
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.append(link);
        link.click();
        link.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [id],
  );

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading report…</p>;
  }

  if (error || !report) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{error ?? "Report not found"}</p>
        <Button asChild variant="secondary">
          <Link href="/app/reports">Back to reports</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
            <Link href="/app/reports">← Back to reports</Link>
          </Button>
          <h1 className="text-2xl font-bold">{report.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {REPORT_TYPE_LABELS[report.report_type]}
            </Badge>
            <Badge variant="outline">
              {DETAIL_LEVEL_LABELS[report.detail_level]}
            </Badge>
            {readStatus === "legacy" && (
              <Badge
                variant="outline"
                className="border-amber-300 text-amber-800"
              >
                Legacy format · sharing unavailable
              </Badge>
            )}
            {report.abnormal_only && (
              <Badge
                variant="outline"
                className="border-amber-300 text-amber-800"
              >
                Out-of-range only
              </Badge>
            )}
            <span className="text-sm text-muted-foreground">
              {formatDate(report.created_at)}
            </span>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href="/app/reports/create">Create another report</Link>
        </Button>
      </div>

      {canExport ? (
        <ReportExportActions
          formats={OWNER_EXPORT_FORMATS}
          onExport={handleExport}
        />
      ) : null}

      {canShare ? (
        <ReportShareCreate
          key={id}
          reportId={id}
          documents={shareableDocuments}
        />
      ) : null}

      <ReportBody content={report.content} />
    </div>
  );
}
