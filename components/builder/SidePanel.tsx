"use client";

import { Dispatch, SetStateAction, useEffect, useRef } from "react";
import { BLOCK_MAP } from "@/lib/blocks";
import { Block, ChatConfig, Lang, pick, SiteDoc } from "@/lib/types";
import { ui, uiMixed } from "@/lib/ui";
import type { Op } from "@/lib/copilot";
import Icon from "@/components/Icon";
import FieldsEditor from "./Inspector";
import Copilot from "./Copilot";
import ChatbotPanel from "./ChatbotPanel";
import SettingsPanel from "./SettingsPanel";
import { Tab, TABS } from "./strings";

/** What the right panel shows: the selected section's inspector, or one of the tabs. */
export type PanelView = "insp" | Tab;

export interface InspectorState {
  ask: string;
  setAsk: (s: string) => void;
  rw: "idle" | "busy" | "failed";
  rewrite: (instruction: string) => void;
  /** The section data before the last AI rewrite, to undo it. */
  rwUndo: { id: string; data: Block["data"] } | null;
  revertRewrite: () => void;
  onDone: () => void;
  onField: (id: string, key: string, value: unknown) => void;
}

export interface CopilotState {
  fresh: boolean;
  getDoc: () => SiteDoc;
  onApply: (ops: Op[]) => void;
  ask: { n: number; text: string } | null;
  onUndo: (() => void) | null;
}

interface Props {
  slug: string;
  uiLang: Lang;
  phone: boolean;
  view: PanelView;
  tab: Tab;
  setTab: (t: Tab) => void;
  selected: Block | null;
  doc: SiteDoc;
  setDoc: Dispatch<SetStateAction<SiteDoc>>;
  chat: ChatConfig;
  setChat: (patch: Partial<ChatConfig>) => void;
  onTryChat: () => void;
  inspector: InspectorState;
  copilot: CopilotState;
  live: boolean;
  publishing: boolean;
  onUnpublish: () => void;
}

/** Right column: section inspector, or the AI builder / chatbot / settings tabs. Child order is styled by app/inspector.css. */
export default function SidePanel({ slug, uiLang, phone, view, tab, setTab, selected, doc, setDoc, chat, setChat, onTryChat, inspector, copilot, live, publishing, onUnpublish }: Props) {
  // Keyboard tab switching re-renders the tablist in another panel, so focus follows after render.
  const tabFocus = useRef(false);
  useEffect(() => {
    if (!tabFocus.current) return;
    tabFocus.current = false;
    document.getElementById(`bld-tab-${tab}`)?.focus();
  }, [tab]);

  const tabList: readonly Tab[] = phone ? ["build", "ai"] : TABS;
  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const T = tabList;
    const cur = view === "insp" ? tab : view;
    const i = Math.max(0, T.indexOf(cur));
    const next =
      e.key === "ArrowRight" ? T[(i + 1) % T.length]
      : e.key === "ArrowLeft" ? T[(i - 1 + T.length) % T.length]
      : e.key === "Home" ? T[0]
      : e.key === "End" ? T[T.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    tabFocus.current = true;
    setTab(next);
  };
  const tabProps = (t: Tab) => ({
    type: "button" as const,
    role: "tab",
    id: `bld-tab-${t}`,
    "aria-selected": view === t,
    // The build panel is always mounted (hidden); the other panels exist only while active.
    "aria-controls": t === "build" || view === t ? `bld-panel-${t}` : undefined,
    tabIndex: view === t ? 0 : -1,
    onClick: () => setTab(t),
  });
  // Only one tablist is ever rendered (inside the active panel's column), so the ids stay unique.
  const tabsEl = (
    <div className="tabs2" role="tablist" onKeyDown={onTabKey}>
      <button {...tabProps("build")}><Icon name="spark" size={14} /> {ui("tabBuild", uiLang)}</button>
      <button {...tabProps("ai")}><Icon name="chat" size={14} /> {ui("tabBot", uiLang)}</button>
      {!phone && <button {...tabProps("edit")}>{ui("tabSettings", uiLang)}</button>}
    </div>
  );

  const { ask, setAsk, rw, rewrite, rwUndo, revertRewrite, onDone, onField } = inspector;
  const hasText = !!selected && BLOCK_MAP[selected.type].fields.some((f) => f.kind === "text" || f.kind === "long" || f.kind === "list");

  return (
    <aside className="bld-right" id="bld-right" tabIndex={-1} aria-label={ui("editPanel", uiLang)}>
      {view === "insp" && selected ? (
        <>
          <button type="button" className="btn quiet small" onClick={onDone}><Icon name="back" size={14} /> {ui("done", uiLang)}</button>
          <h2>{pick(BLOCK_MAP[selected.type].label, uiLang)}</h2>
          {hasText && (
            <form
              className="ai-box"
              onSubmit={(e) => {
                e.preventDefault();
                rewrite(ask);
              }}
            >
              <p className="ai-box-title"><Icon name="spark" size={15} /> {ui("rewrite", uiLang)}</p>
              <div className="chips">
                {(["qPro", "qShort", "qZh", "qEn"] as const).map((k) => (
                  <button key={k} type="button" disabled={rw === "busy"} onClick={() => rewrite(ui(k, "en"))}>{uiMixed(k, uiLang)}</button>
                ))}
              </div>
              <label htmlFor="ai-ask" className="sr-only">{ui("rewriteAsk", uiLang)}</label>
              <div className="ai-row">
                <input id="ai-ask" value={ask} maxLength={300} placeholder={ui("rewritePh", uiLang)} onChange={(e) => setAsk(e.target.value)} />
                <button className="btn primary small" disabled={rw === "busy" || !ask.trim()}>{ui(rw === "busy" ? "rewriting" : "rewriteGo", uiLang)}</button>
              </div>
              {rw === "failed" && <p className="form-error" role="alert">{ui("rewriteFail", uiLang)}</p>}
              {rwUndo?.id === selected.id && rw !== "busy" && (
                <button type="button" className="btn quiet small" onClick={revertRewrite}>
                  <Icon name="undo" size={14} /> {ui("rewriteUndo", uiLang)}
                </button>
              )}
              <small>{ui("rewriteHint", uiLang)}</small>
            </form>
          )}
          <FieldsEditor
            key={selected.id}
            slug={slug}
            idPrefix={selected.id}
            fields={BLOCK_MAP[selected.type].fields}
            data={selected.data}
            uiLang={uiLang}
            onChange={(k, v) => onField(selected.id, k, v)}
          />
        </>
      ) : null}
      <div className="cp-wrap" hidden={view !== "build"}>
        {view === "build" && tabsEl}
        <div className="bld-tabpanel" role="tabpanel" id="bld-panel-build" aria-labelledby="bld-tab-build">
          <Copilot
            slug={slug}
            uiLang={uiLang}
            fresh={copilot.fresh}
            getDoc={copilot.getDoc}
            onApply={copilot.onApply}
            ask={copilot.ask}
            personal={doc.kind === "personal"}
            onUndo={copilot.onUndo}
          />
        </div>
      </div>
      {view === "insp" || view === "build" ? null : view === "ai" ? (
        <>
          {tabsEl}
          <ChatbotPanel slug={slug} uiLang={uiLang} doc={doc} chat={chat} setChat={setChat} onTry={onTryChat} />
        </>
      ) : (
        <>
          {!phone && tabsEl}
          <SettingsPanel slug={slug} uiLang={uiLang} phone={phone} doc={doc} setDoc={setDoc} live={live} publishing={publishing} onUnpublish={onUnpublish} />
        </>
      )}
    </aside>
  );
}
