"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";

export default function DeleteLeadButton({ slug, id, lang }: { slug: string; id: string; lang: Lang }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onDelete() {
    if (busy || !window.confirm(ui("confirmDeleteLead", lang))) return;
    setBusy(true);
    setError(false);
    try {
      const res = await fetch(`/api/sites/${encodeURIComponent(slug)}/leads/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        setError(true);
        return;
      }
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn quiet danger small" disabled={busy} onClick={onDelete}>
        {ui("deleteLead", lang)}
      </button>
      {error && <span role="alert">{ui("errGeneric", lang)}</span>}
    </>
  );
}
