"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Editor preview only: keeps the chat launcher out of the Tab order while leaving it clickable, so the editor's "Try it" button can still open the chat. */
export default function PreviewGuard({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>(".s-chat-btn").forEach((b) => b.setAttribute("tabindex", "-1"));
  });
  return <div ref={ref} style={{ display: "contents" }}>{children}</div>;
}
