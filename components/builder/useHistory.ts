"use client";

import { Dispatch, SetStateAction, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { emptyHistory, record, redo as historyRedo, undo as historyUndo } from "@/lib/history";
import type { SiteDoc } from "@/lib/types";
import { historyKeyDir } from "./docOps";

/**
 * Undo/redo for every edit. Autosave follows `doc`, so restored states are saved too.
 * `locked` turns history off (while the publish check is open, so what goes live is what was checked).
 * `onRestore` runs before a restored doc is applied (to drop state that the step makes stale).
 * Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y work anywhere outside text fields.
 */
export function useHistory(doc: SiteDoc, setDoc: Dispatch<SetStateAction<SiteDoc>>, locked: boolean, onRestore: (doc: SiteDoc) => void) {
  const hist = useRef(emptyHistory<SiteDoc>());
  const prevDoc = useRef(doc);
  // The doc a history step is restoring: that one change is not recorded as a new edit.
  const restoring = useRef<SiteDoc | null>(null);
  const [can, setCan] = useState({ undo: false, redo: false });
  const lockedRef = useRef(locked);
  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);
  const onRestoreRef = useRef(onRestore);
  useLayoutEffect(() => {
    onRestoreRef.current = onRestore;
  });
  useEffect(() => {
    if (prevDoc.current === doc) return;
    if (restoring.current === doc) restoring.current = null;
    else {
      restoring.current = null;
      hist.current = record(hist.current, prevDoc.current, Date.now());
    }
    prevDoc.current = doc;
    setCan({ undo: hist.current.past.length > 0, redo: hist.current.future.length > 0 });
  }, [doc]);
  const step = useCallback(
    (dir: -1 | 1) => {
      if (lockedRef.current) return;
      const r = (dir < 0 ? historyUndo : historyRedo)(hist.current, prevDoc.current);
      if (!r) return;
      hist.current = r.history;
      onRestoreRef.current(r.doc);
      if (r.doc === prevDoc.current) {
        // Nothing to restore (React would bail out of setDoc and the recording effect would not run).
        setCan({ undo: r.history.past.length > 0, redo: r.history.future.length > 0 });
        return;
      }
      restoring.current = r.doc;
      setDoc(r.doc);
    },
    [setDoc]
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = historyKeyDir(e);
      if (!dir) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      step(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);
  /** Every undo/redo snapshot (not the current doc): states a step can bring back, e.g. for the photo picker's "in use" check. */
  const snapshots = useCallback((): SiteDoc[] => [...hist.current.past, ...hist.current.future], []);
  return { can, step, snapshots };
}
