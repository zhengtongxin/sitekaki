"use client";

import { useRouter } from "next/navigation";
import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";

export default function DeleteSiteButton({ slug, lang }: { slug: string; lang: Lang }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn quiet danger"
      onClick={async () => {
        if (!window.confirm(ui("confirmDelete", lang))) return;
        await fetch(`/api/sites/${slug}`, { method: "DELETE" });
        router.refresh();
      }}
    >
      {ui("delete", lang)}
    </button>
  );
}
