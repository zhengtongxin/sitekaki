"use client";

import { useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { Lang } from "@/lib/types";
import { st } from "@/lib/siteText";
import "@/app/chat.css";

interface Props {
  /** one person's own site: "Ask me" instead of "Ask us" */
  personal?: boolean;
  slug: string;
  lang: Lang;
  greeting: string;
  whatsappHref?: string;
  /** #anchor of the enquiry form, when the site has one */
  formHref?: string;
  /** owner testing an unpublished draft inside the builder */
  draft?: boolean;
  /** one-tap starter questions, chosen from the sections the site has */
  topics?: string[];
}

/* The panel (messages, storage, linkify, retry) is a separate chunk: requested on first open,
   and warmed up on hover, focus or touch of the launcher so opening feels instant. */
const loadPanel = () => import("./ChatPanel");
const ChatPanel = dynamic(loadPanel);

/** Launcher button only; the conversation lives in ChatPanel, mounted on first open and kept mounted afterwards. */
export default function ChatWidget({ personal, lang, ...panel }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pending, startTransition] = useTransition();
  const launcherRef = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  function toggle() {
    if (open) return close();
    // The transition keeps the page as it is until the chunk has arrived, then opens it in one step.
    startTransition(() => {
      setMounted(true);
      setOpen(true);
    });
  }

  return (
    <div className="s-chat" onKeyDown={(e) => e.key === "Escape" && open && close()}>
      {mounted && <ChatPanel {...panel} lang={lang} personal={personal} open={open} onClose={close} />}
      <button
        type="button"
        ref={launcherRef}
        className="s-chat-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-busy={pending || undefined}
        onClick={toggle}
        onPointerEnter={loadPanel}
        onFocus={loadPanel}
        onTouchStart={loadPanel}
      >
        <span aria-hidden="true">✦</span> {st(personal ? "chatOpenMe" : "chatOpen", lang)}
      </button>
    </div>
  );
}
