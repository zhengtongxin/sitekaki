"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { checkSite, Issue } from "@/lib/check";
import { Lang, pick, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";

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

  useEffect(() => {
    boxRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const must = rules.filter((i) => i.level === "must");
  const should = rules.filter((i) => i.level === "should");
  const aiList = Array.isArray(ai) ? ai : [];
  const clean = !rules.length && Array.isArray(ai) && !ai.length;

  const row = (i: Issue) => (
    <li key={i.key} className={`pc-item ${i.ai ? "ai" : i.level}`}>
      <span className="pc-dot" aria-hidden />
      <span className="pc-text">{pick(i.text, uiLang)}</span>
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
    </li>
  );

  return (
    <div className="pc-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pc" role="dialog" aria-modal="true" aria-labelledby="pc-title" tabIndex={-1} ref={boxRef}>
        <h2 id="pc-title"><Icon name="spark" size={18} /> {ui("pcTitle", uiLang)}</h2>
        <div className="pc-body">
          {clean && <p className="pc-ok"><Icon name="check" size={16} /> {ui("pcClean", uiLang)}</p>}
          {!!must.length && (
            <section>
              <h3>{ui("pcMust", uiLang)}</h3>
              <ul>{must.map(row)}</ul>
            </section>
          )}
          {!!should.length && (
            <section>
              <h3>{ui("pcShould", uiLang)}</h3>
              <ul>{should.map(row)}</ul>
            </section>
          )}
          <section aria-live="polite">
            <h3>{ui("pcAi", uiLang)}</h3>
            {ai === "busy" && <p className="pc-wait">{ui("pcAiBusy", uiLang)}</p>}
            {ai === "failed" && <p className="pc-wait">{ui("pcAiFailed", uiLang)}</p>}
            {Array.isArray(ai) && !ai.length && !clean && <p className="pc-wait">{ui("pcAiNone", uiLang)}</p>}
            {!!aiList.length && <ul>{aiList.map(row)}</ul>}
          </section>
        </div>
        <p className="pc-note">{ui("pcNote", uiLang)}</p>
        <div className="pc-foot">
          <button type="button" className="btn quiet" onClick={onClose}>{ui("pcBack", uiLang)}</button>
          <button type="button" className={`btn ${must.length ? "" : "primary"}`} disabled={publishing} onClick={onPublish}>
            {ui(must.length ? "pcAnyway" : live ? "publishChanges" : "publish", uiLang)}
          </button>
        </div>
      </div>
    </div>
  );
}
