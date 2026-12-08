"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OneTimeShareLink } from "@/components/share-management/one-time-share-link";
import type { ShareDownloadPolicy, ShareExportFormat } from "@/lib/share-management/projection";

export type ShareableDocument = { id: string; label: string };

export function ReportShareCreate({
  reportId,
  documents = [],
}: {
  reportId: string;
  documents?: readonly ShareableDocument[];
}) {
  const [expires, setExpires] = useState("");
  const [pin, setPin] = useState("");
  const [policy, setPolicy] = useState<ShareDownloadPolicy>("none");
  const [formats, setFormats] = useState<ShareExportFormat[]>([]);
  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (policy === "documents" && documentIds.length === 0) {
      setError("Select at least one original document, or choose another download permission.");
      return;
    }
    submitting.current = true;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}/share`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expires_at: new Date(expires).toISOString(),
          pin: pin || null,
          download_policy: policy,
          allowed_export_formats: policy === "none" ? [] : formats,
          document_ids: policy === "documents" ? documentIds : [],
        }),
      });
      if (!response.ok) throw new Error("creation_failed");
      const result = await response.json();
      if (typeof result.share_url !== "string") throw new Error("creation_failed");
      setLink(result.share_url);
      setMessage("Share created. Save the link before leaving this page. Send its PIN separately.");
    } catch {
      setError("The share link could not be received. Check Shared reports before trying again: the server may have created it even if the response was lost.");
    } finally {
      setPin("");
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section aria-label="Share this report" className="space-y-4 rounded-xl border border-[var(--eh-border)] bg-white p-5">
      <div>
        <h2 className="text-base font-semibold">Share this report</h2>
        <p className="mt-1 max-w-prose text-sm text-[var(--eh-text-secondary)]">Create an expiring link for this report only. Downloads and original documents stay unavailable unless you allow them below.</p>
      </div>
      {!link && (
        <form onSubmit={(event) => void create(event)} className="space-y-4">
          <fieldset disabled={pending} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm font-medium">Expires at (your local time)
                <Input type="datetime-local" required value={expires} onChange={(event) => setExpires(event.target.value)} className="min-h-11 w-full min-w-0" />
              </label>
              <label className="space-y-1 text-sm font-medium">PIN (optional, 4–64 characters)
                <Input type="password" autoComplete="new-password" minLength={4} maxLength={64} value={pin} onChange={(event) => setPin(event.target.value)} className="min-h-11" />
              </label>
            </div>
            <label className="block space-y-1 text-sm font-medium">Download permission
              <select value={policy} onChange={(event) => setPolicy(event.target.value as ShareDownloadPolicy)} className="block min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2">
                <option value="none">View report only</option>
                <option value="report">Allow report exports</option>
                {documents.length > 0 && <option value="documents">Allow exports and selected original documents</option>}
              </select>
            </label>
            {policy !== "none" && (
              <fieldset>
                <legend className="text-sm font-medium">Allowed report export formats</legend>
                <div className="flex flex-wrap gap-4">
                  {(["pdf", "csv", "json"] as const).map((format) => (
                    <label key={format} className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="checkbox" checked={formats.includes(format)} onChange={(event) => setFormats((current) => event.target.checked ? [...current, format] : current.filter((value) => value !== format))} />
                      {format.toUpperCase()}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {policy === "documents" && (
              <fieldset>
                <legend className="text-sm font-medium">Original documents to share</legend>
                <p className="text-sm text-[var(--eh-text-secondary)]">Only selected files will be accessible. They may contain information beyond the report.</p>
                {documents.map((document) => (
                  <label key={document.id} className="flex min-h-11 items-center gap-2 break-words text-sm">
                    <input type="checkbox" checked={documentIds.includes(document.id)} onChange={(event) => setDocumentIds((current) => event.target.checked ? [...current, document.id] : current.filter((value) => value !== document.id))} />
                    <span className="min-w-0 break-words">{document.label}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <Button type="submit" className="min-h-11">{pending ? "Creating share…" : "Create share link"}</Button>
          </fieldset>
        </form>
      )}
      {link && <OneTimeShareLink link={link} onClear={(copied) => {
        setLink(null);
        setMessage(copied ? "Link copied. It is no longer displayed on this page." : "Link removed from this page. Shared reports lets you revoke it or create a replacement.");
      }} />}
      {message && <p role="status" className="text-sm">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <Button asChild variant="outline" className="min-h-11"><Link href="/app/settings/shared-reports">Manage Shared reports</Link></Button>
    </section>
  );
}
