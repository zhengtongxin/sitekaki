"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SiteDoc } from "@/lib/types";

export type SaveState = "saved" | "saving" | "failed";

const DELAY = 700;
const RETRY_DELAYS = [2000, 5000, 15000];
const RETRY_MAX = 30000;

/** Whether a failed save is worth retrying: network errors (null), 429 and 5xx. */
export function retryable(status: number | null): boolean {
  return status === null || status === 429 || (status >= 500 && status <= 599);
}

/** Wait before retry number n (0-based): 2 s, 5 s, 15 s, then 30 s thereafter. */
export function retryDelay(n: number): number {
  return RETRY_DELAYS[Math.max(0, Math.floor(n))] ?? RETRY_MAX;
}

/**
 * Saves the draft shortly after the owner stops editing.
 * Only one PUT is ever in flight; changes made meanwhile are queued and the
 * latest draft is sent once it settles, so the server always ends on the final doc.
 * A retryable failure (network, 429, 5xx) is retried with backoff on its own timer,
 * and immediately when the browser comes back online.
 */
export function useAutosave(slug: string, doc: SiteDoc) {
  const [save, setSaveState] = useState<SaveState>("saved");
  const saveRef = useRef<SaveState>("saved");
  const docRef = useRef(doc);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const inflight = useRef<Promise<boolean> | null>(null);
  const queued = useRef(false);
  const first = useRef(true);
  const gone = useRef(false);
  const nowRef = useRef<() => Promise<boolean>>(() => Promise.resolve(false));

  const setSave = (s: SaveState) => {
    saveRef.current = s;
    setSaveState(s);
  };

  const clearRetry = () => {
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
  };

  const saveNow = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // This save supersedes any pending retry.
    clearRetry();
    // A request is running: it re-sends the latest draft when it settles.
    if (inflight.current) {
      queued.current = true;
      return inflight.current;
    }
    setSave("saving");
    const run = async () => {
      let ok = false;
      let status: number | null = null;
      do {
        queued.current = false;
        try {
          const res = await fetch(`/api/sites/${slug}`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(docRef.current),
          });
          ok = res.ok;
          status = res.status;
        } catch {
          ok = false;
          status = null;
        }
      } while (queued.current);
      inflight.current = null;
      setSave(ok ? "saved" : "failed");
      if (ok) {
        attempts.current = 0;
      } else if (!gone.current && retryable(status) && !timer.current && !retry.current) {
        // Retry in the background; callers still get `false` right away.
        retry.current = setTimeout(() => {
          retry.current = null;
          if (!gone.current) void nowRef.current();
        }, retryDelay(attempts.current++));
      }
      return ok;
    };
    inflight.current = run();
    return inflight.current;
  }, [slug]);

  useEffect(() => {
    nowRef.current = saveNow;
  }, [saveNow]);

  useEffect(() => {
    docRef.current = doc;
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inflight.current) queued.current = true;
    else timer.current = setTimeout(saveNow, DELAY);
  }, [doc, saveNow]);

  // Warn before leaving while anything is unsaved (including a failed save awaiting retry);
  // retry at once when the connection comes back.
  useEffect(() => {
    gone.current = false;
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!timer.current && !inflight.current && saveRef.current === "saved") return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onOnline = () => {
      if (saveRef.current === "failed" && !inflight.current) void nowRef.current();
    };
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("online", onOnline);
    return () => {
      // A pending debounce timer is left to fire so in-app navigation still saves,
      // but retries stop once the editor is gone.
      gone.current = true;
      clearRetry();
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return { save, saveNow, docRef };
}
