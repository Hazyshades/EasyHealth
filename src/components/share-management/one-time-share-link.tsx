"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function OneTimeShareLink({
  link,
  onClear,
}: {
  link: string;
  onClear: (copied: boolean) => void;
}) {
  const [copying, setCopying] = useState(false);
  const [manual, setManual] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const clear = () => onClear(false);
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, [onClear]);

  useEffect(() => {
    if (manual) {
      field.current?.focus();
      field.current?.select();
    }
  }, [manual]);

  async function copy() {
    if (copying) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(link);
      onClear(true);
    } catch {
      setManual(true);
    } finally {
      setCopying(false);
    }
  }

  return (
    <section aria-label="New share link" className="space-y-3 rounded-xl border border-[var(--eh-border)] bg-white p-4">
      <h2 className="text-base font-semibold">Save this link now</h2>
      <p className="max-w-prose text-sm text-[var(--eh-text-secondary)]">
        This link is shown only here. Anyone with the link can access the shared report, subject to its PIN and permissions. Copying or dismissing it removes it from this page.
      </p>
      {manual && (
        <div className="space-y-2">
          <p role="status" className="text-sm">Clipboard access was denied. Select the link below and copy it manually.</p>
          <label htmlFor="one-time-share-link" className="text-sm font-medium">Share link</label>
          <Textarea
            ref={field}
            id="one-time-share-link"
            readOnly
            value={link}
            className="min-h-24 break-all"
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" disabled={copying} onClick={() => void copy()}>
          {copying ? "Copying…" : "Copy link"}
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={copying} onClick={() => setManual(true)}>Select link manually</Button>
        <Button type="button" variant="ghost" className="min-h-11" disabled={copying} onClick={() => onClear(false)}>Dismiss link</Button>
      </div>
    </section>
  );
}
