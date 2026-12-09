"use client";

import { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { Lang, pick } from "@/lib/types";
import { liveUrl, ui } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import Icon from "@/components/Icon";
import { ShareIcon } from "@/components/SharePanel";
import type { SaveState } from "./useAutosave";
import { useTopBarLevel } from "./useBuilderLayout";
import { DEVICE_LABEL, HELP, HIST, MORE, SHARE, Tab, ZOOM_LABEL } from "./strings";

export interface TopBarProps {
  slug: string;
  host: string;
  uiLang: Lang;
  phone: boolean;
  name: string;
  save: SaveState;
  history: { can: { undo: boolean; redo: boolean }; locked: boolean; step: (dir: -1 | 1) => void };
  view: { pv: Lang; setPv: (l: Lang) => void; device: "desktop" | "phone"; setDevice: (d: "desktop" | "phone") => void; scaled: boolean; zoom: number };
  panel: { tab: Tab; selected: boolean; chatOn: boolean; openBuild: () => void; openAi: () => void };
  publish: { live: boolean; dirty: boolean; publishing: boolean; onCheck: () => void; onShare: () => void };
  more: [boolean, Dispatch<SetStateAction<boolean>>];
  onHelp: () => void;
}

/** The editor's top bar; collapses into icon-only buttons and a "More" menu as room runs out. */
export default function TopBar({ slug, host, uiLang, phone, name, save, history, view, panel, publish, more, onHelp }: TopBarProps) {
  const [moreOpen, setMoreOpen] = more;
  const { pv, setPv, device, setDevice, scaled, zoom } = view;
  const { live, dirty, publishing } = publish;
  const { topRef, moreRef, moreBtnRef, lv } = useTopBarLevel(`${save}|${uiLang}|${live}|${dirty}|${scaled && zoom < 100}`, moreOpen, setMoreOpen);

  // Phones always use the most compact top bar: back icon, title, save status, undo/redo, More, Publish.
  const L = phone ? 3 : lv;
  const iconOnly = (label: string, tip?: string) => (L >= 1 ? { "aria-label": label, title: tip ?? label } : {});
  const viewCtrls = (inMenu: boolean) => (
    <>
      <div className="seg" role="group" aria-label={ui("preview", uiLang)}>
        <button type="button" aria-pressed={pv === "en"} onClick={() => setPv("en")}>{ui("preview", uiLang)}: <span lang="en">EN</span></button>
        <button type="button" lang="zh-Hans" aria-pressed={pv === "zh"} onClick={() => setPv("zh")}>中文</button>
      </div>
      {phone ? null : inMenu ? (
        <div className="bld-more-row">
          <span className="bld-more-cap" aria-hidden="true">{pick(DEVICE_LABEL, uiLang)}</span>
          {deviceSeg}
        </div>
      ) : (
        deviceSeg
      )}
    </>
  );
  const deviceSeg = (
    <div className="seg" role="group" aria-label={pick(DEVICE_LABEL, uiLang)}>
      <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>{ui("desktop", uiLang)}</button>
      <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}>{ui("phone", uiLang)}</button>
    </div>
  );
  const enquiriesLink = (compact: boolean) => (
    <Link href={`/builder/${slug}/enquiries`} className="btn" {...(compact ? { "aria-label": ui("enquiries", uiLang), title: ui("enquiries", uiLang) } : {})}>
      <Icon name="contact" size={16} />{!compact && <span>{ui("enquiries", uiLang)}</span>}
    </Link>
  );
  const liveLink = (compact: boolean) =>
    live && host ? (
      <a className="btn" href={liveUrl(slug, host, pv)} target="_blank" rel="noopener noreferrer" {...(compact ? { "aria-label": ui("viewLive", uiLang), title: ui("viewLive", uiLang) } : {})}>
        <Icon name="external" size={16} />{!compact && <span>{ui("viewLive", uiLang)}</span>}
      </a>
    ) : null;
  // Opens the full-page draft preview (app/builder/[slug]/preview) in a new tab, in the language being previewed.
  const previewLink = (compact: boolean) => (
    <a className="btn" href={`/builder/${slug}/preview?lang=${pv}`} target="_blank" rel="noopener noreferrer" {...(compact ? { "aria-label": ui("prevFull", uiLang), title: ui("prevFull", uiLang) } : {})}>
      <Icon name="external" size={16} />{!compact && <span>{ui("prevFull", uiLang)}</span>}
    </a>
  );
  const shareBtn = (compact: boolean) =>
    live && host ? (
      <button type="button" className="btn" onClick={() => { setMoreOpen(false); publish.onShare(); }} {...(compact ? { "aria-label": pick(SHARE.share, uiLang), title: pick(SHARE.share, uiLang) } : {})}>
        <ShareIcon />{!compact && <span>{pick(SHARE.share, uiLang)}</span>}
      </button>
    ) : null;
  const { tab, selected, chatOn, openBuild, openAi } = panel;
  const saveLabel = ui(save === "failed" ? "saveFailed" : save, uiLang);

  return (
    <header className={`bld-top lv${L}`} ref={topRef}>
      <div className="bld-top-l">
        <Link href="/" className="btn quiet" aria-label={L >= 2 ? ui("back", uiLang) : undefined} title={L >= 2 ? ui("back", uiLang) : undefined}>
          <Icon name="back" size={16} />{L < 2 && <span>{ui("back", uiLang)}</span>}
        </Link>
        <h1 className="bld-name" title={name}><span className="sr-only">{ui("editingSite", uiLang)} </span>{name}</h1>
        <span className={`save ${save}`} role="status" title={saveLabel}>{saveLabel}</span>
        <button type="button" className="btn quiet small" aria-label={pick(HIST.undo, uiLang)} title={pick(HIST.undoKey, uiLang)} disabled={!history.can.undo || history.locked} onClick={() => history.step(-1)}>
          <Icon name="undo" size={16} />
        </button>
        <button type="button" className="btn quiet small" aria-label={pick(HIST.redo, uiLang)} title={pick(HIST.redoKey, uiLang)} disabled={!history.can.redo || history.locked} onClick={() => history.step(1)}>
          <span style={{ display: "inline-flex", transform: "scaleX(-1)" }}><Icon name="undo" size={16} /></span>
        </button>
      </div>
      <div className="bld-top-r">
        {L < 2 && viewCtrls(false)}
        {scaled && zoom < 100 && (
          <span className="zoom-tag" title={`${pick(ZOOM_LABEL, uiLang)} ${zoom}%`}>
            <span className="sr-only">{pick(ZOOM_LABEL, uiLang)} </span>{zoom}%
          </span>
        )}
        {L < 2 && <UiLangToggle lang={uiLang} />}
        {L < 2 && <ThemeToggle lang={uiLang} />}
        {L < 2 && (
          <button type="button" className="btn help-btn" aria-label={pick(HELP.open, uiLang)} title={`${pick(HELP.open, uiLang)} (?)`} aria-haspopup="dialog" onClick={onHelp}>
            <span aria-hidden="true">?</span>
          </button>
        )}
        {!phone && (
        <button type="button" className={`btn ai${tab === "build" && !selected ? " active" : ""}`} onClick={openBuild} {...iconOnly(ui("tabBuild", uiLang))}>
          <Icon name="spark" size={16} />{L < 1 && <span>{ui("tabBuild", uiLang)}</span>}
        </button>
        )}
        {!phone && (
        <button type="button" className={`btn${tab === "ai" && !selected ? " active" : ""}`} onClick={openAi} {...iconOnly(`${ui("tabBot", uiLang)}: ${ui(chatOn ? "aiOn" : "aiOff", uiLang)}`, ui("tabBot", uiLang))}>
          <Icon name="chat" size={16} />{L < 1 && <span>{ui("tabBot", uiLang)}</span>}
          <span className={`dot${chatOn ? " on" : ""}`} aria-hidden="true" />
          {L < 1 && <span className="sr-only">{ui(chatOn ? "aiOn" : "aiOff", uiLang)}</span>}
        </button>
        )}
        {L < 2 && enquiriesLink(L >= 1)}
        {L < 2 && previewLink(L >= 1)}
        {L < 2 && liveLink(L >= 1)}
        {L < 2 && shareBtn(L >= 1)}
        {/* Always mounted so the button keeps focus while the bar re-measures. */}
        <div className="bld-more" ref={moreRef} hidden={L < 2} onBlur={(e) => { if (moreOpen && !e.currentTarget.contains(e.relatedTarget as Node | null)) setMoreOpen(false); }}>
            <button
              type="button"
              className="btn"
              ref={moreBtnRef}
              aria-expanded={moreOpen}
              aria-controls="bld-more-panel"
              title={L >= 3 ? pick(MORE.more, uiLang) : undefined}
              onClick={() => setMoreOpen((o) => !o)}
            >
              <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
              {L < 3 && <span>{pick(MORE.more, uiLang)}</span>}
              {L >= 3 && <span className="sr-only">{pick(MORE.more, uiLang)}</span>}
            </button>
            <div className="bld-more-panel" id="bld-more-panel" hidden={!moreOpen || L < 2}>
              {L >= 2 && (
                <>
                  {viewCtrls(true)}
                  <div className="bld-more-row">
                    <span className="bld-more-cap" aria-hidden="true">{pick(MORE.uiLang, uiLang)}</span>
                    <UiLangToggle lang={uiLang} />
                  </div>
                  <ThemeToggle lang={uiLang} variant="menu" />
                  {enquiriesLink(false)}
                  {previewLink(false)}
                  {liveLink(false)}
                  {shareBtn(false)}
                  <button type="button" className="btn" aria-haspopup="dialog" onClick={() => { setMoreOpen(false); onHelp(); }}>
                    <span aria-hidden="true">?</span><span>{pick(HELP.open, uiLang)}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        <button type="button" className="btn primary" disabled={publishing || (live && !dirty)} onClick={publish.onCheck}>
          {/* Phones: the shorter "Publish" leaves room for the site name. */}
          {!live || (dirty && phone) ? ui("publish", uiLang) : dirty ? ui("publishChanges", uiLang) : ui("published", uiLang)}
        </button>
      </div>
    </header>
  );
}
