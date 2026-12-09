"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Lang, pick } from "@/lib/types";
import { HELP, KeyCombo, SHORTCUTS } from "./strings";
import "@/app/copilot.css";
import "@/app/help.css";

const noop = () => () => {};
/** macOS / iOS, detected after mount (the server render and first paint assume Ctrl). */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
}

const keyLabel = (k: string, mac: boolean) => {
  if (k === "Mod") return mac ? "⌘" : "Ctrl";
  if (k === "Alt") return mac ? "⌥" : "Alt";
  if (k === "Shift") return mac ? "⇧" : "Shift";
  if (k === "Ctrl" && mac) return "⌃";
  return k;
};

function Combo({ combo, mac }: { combo: KeyCombo; mac: boolean }) {
  return (
    <span className="help-combo">
      {combo.map((k, i) => (
        <kbd key={i}>{keyLabel(k, mac)}</kbd>
      ))}
    </span>
  );
}

/** Opens help with "?" when focus is not in a text field. */
export function useHelpKey(enabled: boolean, open: () => void) {
  const cb = useRef(open);
  useEffect(() => {
    cb.current = open;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      cb.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [enabled]);
}

const FOCUSABLE = "button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

/** Modal: short "How do I…" list and the keyboard shortcuts table. */
export default function HelpDialog({ uiLang, onClose, onTipsAgain }: { uiLang: Lang; onClose: () => void; onTipsAgain: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const openerRef = useRef<HTMLElement | null>(null);
  const mac = useIsMac();
  const t = (k: "open" | "close" | "how" | "keys" | "tipsAgain") => pick(HELP[k], uiLang);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Same modal behaviour as the share panel: focus in and trapped, page does not scroll, Escape closes, focus returns.
  useEffect(() => {
    const cur = document.activeElement;
    if (cur instanceof HTMLElement && !boxRef.current?.contains(cur) && cur !== document.body) openerRef.current = cur;
    const opener = openerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    boxRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !boxRef.current) return;
      const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (!boxRef.current.contains(at) || at === boxRef.current) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && at === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      setTimeout(() => {
        const a = document.activeElement;
        if (opener?.isConnected && (!a || a === document.body)) opener.focus();
      }, 0);
    };
  }, []);

  return createPortal(
    <div className="help-portal" lang={uiLang === "zh" ? "zh-Hans" : "en"}>
      <div className="pc-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="pc help" role="dialog" aria-modal="true" aria-labelledby="help-title" tabIndex={-1} ref={boxRef}>
          <div className="pc-head">
            <h2 id="help-title">{t("open")}</h2>
            <button type="button" className="pc-x" onClick={onClose} aria-label={t("close")}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="help-body">
            <h3>{t("how")}</h3>
            <ul className="help-tasks">
              {HELP.tasks.map((x) => (
                <li key={x.id}>
                  <strong>{pick(x.q, uiLang)}</strong>
                  <span>{pick(x.a, uiLang)}</span>
                </li>
              ))}
            </ul>
            <h3>{t("keys")}</h3>
            <table className="help-keys">
              <caption className="sr-only">{t("keys")}</caption>
              <tbody>
                {SHORTCUTS.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{pick(s.label, uiLang)}</th>
                    <td>
                      {s.keys.map((c, i) => (
                        <span key={i}>
                          {i > 0 && <span className="help-or">{uiLang === "zh" ? "或" : "or"}</span>}
                          <Combo combo={c} mac={mac} />
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="help-foot">
              <button type="button" className="help-link" onClick={onTipsAgain}>{t("tipsAgain")}</button>
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
