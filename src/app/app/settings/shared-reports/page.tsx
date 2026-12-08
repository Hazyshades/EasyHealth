"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OneTimeShareLink } from "@/components/share-management/one-time-share-link";
import { SHARE_ACCESS_RESULTS, type OwnerShare, type ShareStatus } from "@/lib/share-management/projection";

type ShareAction = { kind: "revoke" | "rotate"; share: OwnerShare; key: string };
const STATUS_LABELS: Record<ShareStatus, string> = { active: "Active", expired: "Expired", revoked: "Revoked" };
const OUTCOME_LABELS: Record<string, string> = { allowed: "Allowed", denied: "Denied", expired: "Expired", revoked: "Revoked", rate_limited: "Rate limited" };
const DOWNLOAD_LABELS = { none: "View only", report: "Report exports", documents: "Report exports and selected original documents" };

function Timestamp({ value }: { value: string | null }) {
  return value ? <time dateTime={value}>{new Date(value).toLocaleString()}</time> : <>Not recorded</>;
}

export default function SharedReportsPage() {
  const [shares, setShares] = useState<OwnerShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [action, setAction] = useState<ShareAction | null>(null);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/share-management", { cache: "no-store", signal });
      if (!response.ok) throw new Error("list_failed");
      const data = await response.json();
      if (!Array.isArray(data.shares)) throw new Error("list_failed");
      setShares(data.shares);
    } catch {
      if (!signal?.aborted) setLoadError("Shared reports could not be refreshed. The displayed statuses may be out of date. Retry before making another change.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  function openAction(kind: ShareAction["kind"], share: OwnerShare) {
    setActionError(null);
    setAction({ kind, share, key: crypto.randomUUID() });
  }

  async function confirmAction() {
    if (!action || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setActionError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/share-management/${encodeURIComponent(action.share.id)}/${action.kind}`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        ...(action.kind === "rotate" ? { body: JSON.stringify({ idempotency_key: action.key }) } : {}),
      });
      if (!response.ok) {
        if (response.status === 404 || response.status === 409) {
          setAction(null);
          setMessage("This share has already changed or is no longer available. Review its refreshed status.");
          await refresh();
          return;
        }
        throw new Error("mutation_failed");
      }
      const result = await response.json();
      if (action.kind === "rotate") {
        if (result.replayed === true) {
          setMessage("The replacement was already created. Its link cannot be shown again. To recover a lost link, create a replacement from the active successor below.");
        } else if (typeof result.link === "string") {
          setLink(result.link);
          setMessage("Replacement created. The previous link is revoked. Save the new link now; its expiry, PIN, and permissions are unchanged.");
        } else {
          throw new Error("mutation_failed");
        }
      } else {
        setMessage("Access revoked by the server.");
      }
      setAction(null);
      await refresh();
    } catch {
      setActionError(action.kind === "rotate"
        ? "The replacement response could not be received. Retry here to check the same operation without creating a second successor. If it already completed, the link cannot be shown again."
        : "Revocation could not be confirmed. Retry to confirm the server state.");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <PageHeader title="Shared reports" subtitle="Review report access and revoke links you no longer want to share." compact actions={
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || pending} onClick={() => void refresh()}>Refresh shares</Button>
      } />
      <p className="max-w-prose text-sm text-[var(--eh-text-secondary)]">Links are never stored in this list. To share an existing active report again, create a replacement link. Access history shows only retained outcomes, resource types, and coarse client classes, not IP addresses, full user agents, or report contents. Last successful access is recorded by the server, not from PIN entry or denied attempts.</p>
      {link && <OneTimeShareLink link={link} onClear={(copied) => {
        setLink(null);
        setMessage(copied ? "Link copied. It is no longer displayed on this page." : "Link removed from this page. You can revoke it or create a replacement below.");
      }} />}
      {message && <p role="status" className="text-sm">{message}</p>}
      {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
      {loading && <p role="status" className="text-sm">Loading shared reports…</p>}
      {!loading && !loadError && shares.length === 0 && (
        <section className="space-y-3 rounded-xl border border-[var(--eh-border)] bg-white p-5">
          <h2 className="text-base font-semibold">No shared reports yet</h2>
          <p className="text-sm text-[var(--eh-text-secondary)]">Open a structured report to create an expiring share link.</p>
          <Button asChild variant="outline" className="min-h-11"><Link href="/app/reports">Open Reports</Link></Button>
        </section>
      )}
      {(["active", "expired", "revoked"] as const).map((status) => {
        const group = shares.filter((share) => share.status === status);
        if (group.length === 0) return null;
        return (
          <section key={status} aria-label={`${STATUS_LABELS[status]} shares`} className="space-y-3">
            <h2 className="text-lg font-semibold">{STATUS_LABELS[status]} ({group.length})</h2>
            {group.map((share) => (
              <article key={share.id} data-share-id={share.id} className="min-w-0 space-y-4 rounded-xl border border-[var(--eh-border)] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-base font-semibold">{share.resource_scope_label}</h3>
                  <span className="text-sm font-medium">{STATUS_LABELS[share.status]}</span>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-[var(--eh-text-secondary)]">Created</dt><dd><Timestamp value={share.created_at} /></dd></div>
                  <div><dt className="text-[var(--eh-text-secondary)]">Expires</dt><dd><Timestamp value={share.expires_at} /></dd></div>
                  <div><dt className="text-[var(--eh-text-secondary)]">Last successful access</dt><dd><Timestamp value={share.last_accessed_at} /></dd></div>
                  <div><dt className="text-[var(--eh-text-secondary)]">Download permission</dt><dd>{DOWNLOAD_LABELS[share.download_policy]}</dd></div>
                  <div><dt className="text-[var(--eh-text-secondary)]">Allowed export formats</dt><dd>{share.allowed_export_formats.length ? share.allowed_export_formats.join(", ").toUpperCase() : "None"}</dd></div>
                </dl>
                <p className="text-sm text-[var(--eh-text-secondary)]">Retained outcomes: {SHARE_ACCESS_RESULTS.map((result) => `${OUTCOME_LABELS[result]} ${share.outcomes[result]}`).join(" · ")}</p>
                {share.status === "active" && (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="min-h-11 whitespace-normal" disabled={pending || loading || !!loadError || !!link} onClick={() => openAction("rotate", share)}>Create replacement link</Button>
                    <Button type="button" variant="outline" className="min-h-11" disabled={pending || loading || !!loadError} onClick={() => openAction("revoke", share)}>Revoke access</Button>
                  </div>
                )}
                <details>
                  <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2">Access history ({share.access_history.length})</summary>
                  {share.access_history.length === 0 ? <p className="text-sm text-[var(--eh-text-secondary)]">No retained access events.</p> : (
                    <ul className="divide-y text-sm">
                      {share.access_history.map((event, index) => <li key={`${event.occurred_at}-${index}`} className="flex flex-wrap gap-x-3 gap-y-1 py-3"><Timestamp value={event.occurred_at} /><span>{OUTCOME_LABELS[event.result]}</span><span>{event.resource_kind}</span><span>{event.client_class}</span></li>)}
                    </ul>
                  )}
                </details>
              </article>
            ))}
          </section>
        );
      })}
      <Dialog open={action !== null} onOpenChange={(open) => { if (!open && !inFlight.current) { setAction(null); setActionError(null); } }}>
        <DialogContent className="gap-4 p-5" onEscapeKeyDown={(event) => { if (inFlight.current) event.preventDefault(); }} onPointerDownOutside={(event) => { if (inFlight.current) event.preventDefault(); }}>
          <DialogTitle>{action?.kind === "rotate" ? "Create replacement link?" : "Revoke access?"}</DialogTitle>
          <DialogDescription className="break-words">{action?.share.resource_scope_label}. {action?.kind === "rotate" ? "The old link will stop working. The replacement keeps the same expiry, PIN, and permissions and is shown only once." : "This link will stop working as soon as the server confirms revocation. This cannot be undone."}</DialogDescription>
          {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
          {pending && <p role="status" className="text-sm">{action?.kind === "rotate" ? "Creating replacement…" : "Revoking access…"}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" variant={action?.kind === "revoke" ? "destructive" : "default"} disabled={pending} onClick={() => void confirmAction()}>{actionError ? "Retry confirmation" : action?.kind === "rotate" ? "Create replacement" : "Confirm revoke"}</Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => { setAction(null); setActionError(null); }}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
