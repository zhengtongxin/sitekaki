"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BLOCKS, BlockDef } from "@/lib/blocks";
import { BlockType, Lang, pick } from "@/lib/types";
import Icon from "@/components/Icon";
import "@/app/insert.css";

export const INS = {
  top: { en: "Add a section at the top", zh: "在顶部添加区块" },
  after: { en: "Add a section after", zh: "在此区块后添加：" },
  menu: { en: "Add a section", zh: "添加区块" },
  filter: { en: "Search sections", zh: "搜索区块" },
  none: { en: "No matching sections", zh: "没有匹配的区块" },
};

/** The components the owner can add, in palette order, matched against both languages. */
function match(defs: BlockDef[], q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return defs;
  return defs.filter((d) => [d.type, d.label.en, d.label.zh, d.blurb.en, d.blurb.zh].some((t) => t.toLowerCase().includes(s)));
}

interface PointProps {
  /** Position the new section takes (0 = before the first section). */
  index: number;
  /** Label of the section right above this point, if any. */
  after?: string;
  uiLang: Lang;
  full: boolean;
  fullMsg: string;
  /** Phone editor layout: hand off to the Add tab instead of opening a popover. */
  phone: boolean;
  onInsert: (type: BlockType, index: number) => void;
  onPhone: (index: number) => void;
}

/** A slim "+" between two sections of the canvas that opens the insert menu for that spot. */
export function InsertPoint({ index, after, uiLang, full, fullMsg, phone, onInsert, onPhone }: PointProps) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const label = after ? `${pick(INS.after, uiLang)} ${after}` : pick(INS.top, uiLang);
  const activate = () => (phone ? onPhone(index) : setOpen((o) => !o));
  return (
    <div className={`ins${open ? " open" : ""}${index === 0 ? " first" : ""}`} onClick={(e) => e.stopPropagation()}>
      <div className="ins-zone" aria-hidden="true" onClick={activate}>
        <span className="ins-line" />
      </div>
      <button
        ref={btnRef}
        type="button"
        className="ins-btn"
        aria-label={label}
        title={full ? fullMsg : label}
        aria-haspopup={phone ? undefined : "dialog"}
        aria-expanded={phone ? undefined : open}
        onClick={activate}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      {open && (
        <InsertPopover
          anchor={btnRef}
          uiLang={uiLang}
          full={full}
          fullMsg={fullMsg}
          onPick={(t) => {
            setOpen(false);
            onInsert(t, index);
          }}
          onClose={(refocus) => {
            setOpen(false);
            if (refocus) btnRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

interface PopoverProps {
  anchor: React.RefObject<HTMLElement | null>;
  uiLang: Lang;
  full: boolean;
  fullMsg: string;
  onPick: (type: BlockType) => void;
  onClose: (refocus: boolean) => void;
}

/** Compact searchable list of components. Rendered in <body> so the scaled, clipped preview never shrinks or cuts it. */
function InsertPopover({ anchor, uiLang, full, fullMsg, onPick, onClose }: PopoverProps) {
  const id = useId();
  const [q, setQ] = useState("");
  const [act, setAct] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; maxH: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const items = useMemo(() => (full ? [] : match(BLOCKS, q)), [q, full]);
  const cur = Math.min(act, Math.max(0, items.length - 1));

  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const W = 300;
      const gap = 6;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const below = vh - a.bottom - gap - 8;
      const above = a.top - gap - 8;
      const down = below >= 260 || below >= above;
      const maxH = Math.max(160, Math.min(380, down ? below : above));
      const left = Math.min(Math.max(8, a.left + a.width / 2 - W / 2), vw - W - 8);
      const h = boxRef.current?.offsetHeight ?? maxH;
      const top = down ? a.bottom + gap : a.top - gap - Math.min(h, maxH);
      setPos((p) => (p && p.left === left && p.top === top && p.maxH === maxH ? p : { left, top, maxH }));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor, items.length]);

  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });
  // Focus once placed (a hidden box cannot take focus).
  const placed = pos !== null;
  useEffect(() => {
    if (placed) inputRef.current?.focus({ preventScroll: true });
  }, [placed]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!boxRef.current?.contains(t) && !anchor.current?.contains(t)) closeRef.current(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [anchor]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${cur}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cur]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      const d = e.key === "ArrowDown" ? 1 : -1;
      setAct((cur + d + items.length) % items.length);
    } else if (e.key === "Home" && e.ctrlKey) {
      setAct(0);
    } else if (e.key === "End" && e.ctrlKey) {
      setAct(items.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[cur] && !e.nativeEvent.isComposing) onPick(items[cur].type);
    } else if (e.key === "Tab") {
      // The menu is a single stop: Tab closes it and returns to its "+" button.
      e.preventDefault();
      onClose(true);
    }
  };

  const optId = (i: number) => `${id}-o${i}`;
  return createPortal(
    <div
      ref={boxRef}
      className="ins-pop"
      role="dialog"
      aria-label={pick(INS.menu, uiLang)}
      lang={uiLang === "zh" ? "zh-Hans" : "en"}
      style={pos ? { left: pos.left, top: pos.top, maxHeight: pos.maxH } : { visibility: "hidden" }}
      onKeyDown={onKey}
      onClick={(e) => e.stopPropagation()}
    >
      <input
        ref={inputRef}
        className="ins-q"
        type="text"
        role="combobox"
        aria-label={pick(INS.filter, uiLang)}
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={items.length ? optId(cur) : undefined}
        placeholder={pick(INS.filter, uiLang)}
        value={q}
        disabled={full}
        onChange={(e) => {
          setQ(e.target.value);
          setAct(0);
        }}
      />
      {full ? (
        <p className="ins-empty" role="status">{fullMsg}</p>
      ) : items.length === 0 ? (
        <p className="ins-empty" role="status">{pick(INS.none, uiLang)}</p>
      ) : (
        <ul ref={listRef} id={`${id}-list`} className="ins-list" role="listbox" aria-label={pick(INS.menu, uiLang)}>
          {items.map((d, i) => (
            <li
              key={d.type}
              id={optId(i)}
              data-i={i}
              role="option"
              aria-selected={i === cur}
              className={i === cur ? "on" : undefined}
              onPointerMove={() => i !== cur && setAct(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(d.type)}
            >
              <span className="pal-icon"><Icon name={d.icon} size={16} /></span>
              <span className="ins-name">{pick(d.label, uiLang)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>,
    document.body
  );
}

const EMPTY = {
  title: { en: "Your page is empty", zh: "页面还是空的" },
  lead: { en: "Pick a quick start, or drag a section here from the left.", zh: "选择一种快速开始方式，或从左侧拖入区块。" },
  leadPhone: { en: "Pick a quick start, or add sections from the Add tab.", zh: "选择一种快速开始方式，或在“添加”标签页中添加区块。" },
  hero: { en: "Add a welcome banner", zh: "添加首页横幅" },
  layout: { en: "Start from a typical layout", zh: "使用常见页面布局" },
  layoutSub: { en: "Banner, about, services and contact", zh: "横幅、关于、服务和联系" },
  ai: { en: "Ask the AI builder", zh: "让 AI 建站助手帮忙" },
};

/** Shown in the canvas when the page has no sections. */
export function EmptyStart({ uiLang, phone, onHero, onLayout, onAi }: { uiLang: Lang; phone: boolean; onHero: () => void; onLayout: () => void; onAi: () => void }) {
  return (
    <div className="ins-start">
      <h2>{pick(EMPTY.title, uiLang)}</h2>
      <p>{pick(phone ? EMPTY.leadPhone : EMPTY.lead, uiLang)}</p>
      <div className="ins-start-btns">
        <button type="button" onClick={onHero}>
          <span className="pal-icon"><Icon name="hero" size={18} /></span>
          <span><strong>{pick(EMPTY.hero, uiLang)}</strong></span>
        </button>
        <button type="button" onClick={onLayout}>
          <span className="pal-icon"><Icon name="layers" size={18} /></span>
          <span><strong>{pick(EMPTY.layout, uiLang)}</strong><small>{pick(EMPTY.layoutSub, uiLang)}</small></span>
        </button>
        <button type="button" className="ai" onClick={onAi}>
          <span className="pal-icon"><Icon name="spark" size={18} /></span>
          <span><strong>{pick(EMPTY.ai, uiLang)}</strong></span>
        </button>
      </div>
    </div>
  );
}
