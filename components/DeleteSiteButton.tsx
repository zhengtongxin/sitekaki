"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";

export default function DeleteSiteButton({ slug, lang }: { slug: string; lang: Lang }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function onDelete() {
    if (busy || !window.confirm(ui("confirmDelete", lang))) return;
    setBusy(true);
    setError(false);
    try {
      const res = await fetch(`/api/sites/${slug}`, { method: "DELETE" });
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
      <button type="button" className="btn quiet danger" disabled={busy} onClick={onDelete}>
        {ui("delete", lang)}
      </button>
      {error && <span role="alert">{ui("errGeneric", lang)}</span>}
    </>
  );
}
