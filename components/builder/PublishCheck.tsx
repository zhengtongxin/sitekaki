"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { checkSite, Issue } from "@/lib/check";
import { Lang, pick, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import "@/app/copilot.css";

const T = {
  fine: { en: "Looks fine", zh: "没有问题" },
  rulesOk: { en: "Wording, contact details and empty sections: nothing to fix.", zh: "文字、联系方式和空白板块：没有需要修正的地方。" },
  aiOk: { en: "AI read-through: nothing else found.", zh: "AI 通读：没有发现其他问题。" },
  reading: { en: "AI is reading your site", zh: "AI 正在阅读您的网站" },
  close: { en: "Close", zh: "关闭" },
  ai: { en: "AI", zh: "AI" },
  must: { en: "Must fix", zh: "必须修正" },
  should: { en: "Should check", zh: "建议查看" },
} as const;

interface Props {
  slug: string;
  uiLang: Lang;
  doc: SiteDoc;
  publishing: boolean;
  /** true when the site is already live and this publishes changes */
  live: boolean;
  onClose: () => void;
  onPublish: () => void;
  /** scrolls to a section and opens it for editing */
  onShow: (blockId: string) => void;
  /** hands an instruction to the AI builder */
  onFix: (instruction: string) => void;
}

/** Shown when the owner presses Publish: what to fix first, found by fixed rules and by the AI. */
export default function PublishCheck({ slug, uiLang, doc, publishing, live, onClose, onPublish, onShow, onFix }: Props) {
  const rules = useMemo(() => checkSite(doc), [doc]);
  const [ai, setAi] = useState<Issue[] | "busy" | "failed">("busy");
  const boxRef = useRef<HTMLDivElement>(null);
  const first = useRef(doc);

  useEffect(() => {
    let gone = false;
    fetch(`/api/sites/${slug}/check`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ doc: first.current }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { issues: Issue[] }) => !gone && setAi(d.issues))
      .catch(() => !gone && setAi("failed"));
    return () => {
      gone = true;
    };
  }, [slug]);

  const openerRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Modal behaviour: focus moves in and stays in, the page behind does not scroll,
  // and focus goes back to the button that opened the check.
  useEffect(() => {
    // Dev double-mount safe: ignore the dialog itself as the "opener".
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
      const items = Array.from(
        boxRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"),
      );
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const at = document.activeElement;
      if (!boxRef.current.contains(at) || at === boxRef.current) {
        e.preventDefault();
        (e.shiftKey ? lastEl : firstEl).focus();
      } else if (e.shiftKey && at === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && at === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      // After the dialog has gone, unless something else (a section to edit) took focus on purpose.
      setTimeout(() => {
        const a = document.activeElement;
        if (opener?.isConnected && (!a || a === document.body)) opener.focus();
      }, 0);
    };
  }, []);

  const all = [...rules, ...(Array.isArray(ai) ? ai : [])];
  const must = all.filter((i) => i.level === "must");
  const should = all.filter((i) => i.level !== "must");
  const aiDone = Array.isArray(ai);
  const clean = !rules.length && aiDone && !ai.length;

  const row = (i: Issue) => (
    <li key={i.key} className={`pc-item ${i.level}`}>
      <span className="pc-ico" aria-hidden>{i.level === "must" ? "!" : "?"}</span>
      <span className="pc-text">
        {i.ai && <span className="pc-tag"><Icon name="spark" size={10} />{pick(T.ai, uiLang)}</span>}
        {pick(i.text, uiLang)}
      </span>
      {(i.blockId || i.fix) && (
        <span className="pc-acts">
          {i.blockId && (
            <button type="button" className="btn quiet small" onClick={() => onShow(i.blockId!)}>{ui("pcShow", uiLang)}</button>
          )}
          {i.fix && (
            <button type="button" className="btn small pc-fix" onClick={() => onFix(i.fix!)}>
              <Icon name="spark" size={13} /> {ui("pcFix", uiLang)}
            </button>
          )}
        </span>
      )}
    </li>
  );

  const group = (kind: "must" | "should", title: string, list: Issue[]) =>
    !!list.length && (
      <section className={`pc-group ${kind}`} aria-label={title}>
        <h3>
          {title} <span className="pc-count">{list.length}</span>
        </h3>
        <ul>{list.map(row)}</ul>
      </section>
    );

  const fineRows: string[] = [];
  if (!rules.length) fineRows.push(pick(T.rulesOk, uiLang));
  if (aiDone && !ai.length) fineRows.push(pick(T.aiOk, uiLang));

  return (
    <div className="pc-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pc" role="dialog" aria-modal="true" aria-labelledby="pc-title" tabIndex={-1} ref={boxRef}>
        <div className="pc-head">
          <Icon name="spark" size={18} />
          <h2 id="pc-title">{ui("pcTitle", uiLang)}</h2>
          <button type="button" className="pc-x" onClick={onClose} aria-label={pick(T.close, uiLang)}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="pc-body">
          {clean && <p className="pc-ok"><Icon name="check" size={16} /> {ui("pcClean", uiLang)}</p>}
          {group("must", pick(T.must, uiLang), must)}
          {group("should", pick(T.should, uiLang), should)}
          <div aria-live="polite">
            {ai === "busy" && (
              <section className="pc-group" aria-busy="true" aria-label={pick(T.reading, uiLang)}>
                <h3>{ui("pcAi", uiLang)}</h3>
                <p className="pc-wait">{ui("pcAiBusy", uiLang)}</p>
                <div className="pc-skel" aria-hidden><i /><i /><i /></div>
              </section>
            )}
            {ai === "failed" && <p className="pc-wait">{ui("pcAiFailed", uiLang)}</p>}
          </div>
          {!clean && !!fineRows.length && (
            <section className="pc-group fine" aria-label={pick(T.fine, uiLang)}>
              <h3>
                {pick(T.fine, uiLang)} <span className="pc-count">{fineRows.length}</span>
              </h3>
              <ul>
                {fineRows.map((t) => (
                  <li key={t} className="pc-item fine">
                    <span className="pc-ico" aria-hidden>&#10003;</span>
                    <span className="pc-text">{t}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="pc-foot-wrap">
          <p className="pc-note">{ui("pcNote", uiLang)}</p>
          <div className="pc-foot">
            <button type="button" className="btn quiet" onClick={onClose}>{ui("pcBack", uiLang)}</button>
            <button type="button" className={`btn pc-go ${must.length ? "warn" : "primary"}`} disabled={publishing} onClick={onPublish}>
              {ui(must.length ? "pcAnyway" : live ? "publishChanges" : "publish", uiLang)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
