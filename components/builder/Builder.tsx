"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  closestCenter,
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BLOCK_MAP, BLOCKS, BlockDef, COMING_SOON, createBlock } from "@/lib/blocks";
import { Block, BlockType, ChatConfig, defaultChat, Lang, newId, pick, Site, SiteDoc } from "@/lib/types";
import { liveUrl, ui } from "@/lib/ui";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";
import UiLangToggle from "@/components/UiLangToggle";
import FieldsEditor from "./Inspector";
import Copilot from "./Copilot";
import PublishCheck from "./PublishCheck";
import StylePicker from "./StylePicker";
import type { Op } from "@/lib/copilot";
import Icon from "@/components/Icon";
import { useAutosave } from "./useAutosave";
import { emptyHistory, record, redo as historyRedo, undo as historyUndo } from "@/lib/history";
import "@/app/builder-mobile.css";
import { EmptyStart, InsertPoint } from "./InsertMenu";
import { applyInline, FrameHandlers, useInlineEdit } from "./InlineText";
import "@/app/inline-edit.css";

const NEW = "new:";

const PUB_ERR = {
  failed: { en: "Publishing failed. Check your connection and try again.", zh: "发布失败，请检查网络后重试。" },
  invalid: { en: "Your draft is no longer valid for publishing. Review your sections and try again.", zh: "草稿已不符合发布要求，请检查各区块后重试。" },
};
const HIST = {
  undo: { en: "Undo", zh: "撤销" },
  redo: { en: "Redo", zh: "重做" },
  undoKey: { en: "Undo (Ctrl+Z)", zh: "撤销 (Ctrl+Z)" },
  redoKey: { en: "Redo (Ctrl+Shift+Z)", zh: "重做 (Ctrl+Shift+Z)" },
};
const END = "canvas-end";
/** Matches the server's cap in parseDoc; a longer draft is rejected and can never be saved or published. */
const MAX_BLOCKS = 60;
const FULL = { en: `A page can have at most ${MAX_BLOCKS} sections. Remove one to add another.`, zh: `每个页面最多 ${MAX_BLOCKS} 个区块，请先删除一个再添加。` };

const TABS = ["build", "ai", "edit"] as const;
type Tab = (typeof TABS)[number];
const MORE = { more: { en: "More", zh: "更多" }, uiLang: { en: "Interface language", zh: "界面语言" } };
const DEVICE_LABEL = { en: "Preview device", zh: "预览设备" };
const ZOOM_LABEL = { en: "Desktop preview shown at", zh: "电脑预览缩放至" };
/** Desktop preview renders the site at this virtual width (or wider, if there is room) and scales it to fit. */
const DESKTOP_W = 1200;

/** Phone layout (matches the @media query in app/builder-mobile.css). */
const PHONE_MQ = "(max-width: 767px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE_MQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
function usePhone() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_MQ).matches, () => false);
}
const MTABS = ["page", "add", "edit", "ai"] as const;
type MTab = (typeof MTABS)[number];
const MOB = {
  nav: { en: "Editor sections", zh: "编辑器分区" },
  page: { en: "Page", zh: "页面" },
  add: { en: "Add", zh: "添加" },
  edit: { en: "Edit", zh: "编辑" },
  ai: { en: "AI", zh: "AI" },
  addHint: { en: "Tap a section to add it to the end of your page.", zh: "点按一个区块，即可添加到页面末尾。" },
  actions: { en: "Section actions", zh: "区块操作" },
  deselect: { en: "Deselect", zh: "取消选择" },
  settings: { en: "Site settings", zh: "网站设置" },
  insertHint: { en: "Tap a section to insert it at position", zh: "点按一个区块，插入到第" },
  insertHintEnd: { en: ".", zh: " 个位置。" },
  insertCancel: { en: "Add to the end instead", zh: "改为添加到末尾" },
};
/** Live-region announcements for section actions. */
const SAY = {
  up: { en: "Moved {x} up", zh: "已将{x}上移" },
  down: { en: "Moved {x} down", zh: "已将{x}下移" },
  removed: { en: "Removed {x}", zh: "已删除{x}" },
  added: { en: "Added {x}", zh: "已添加{x}" },
  layout: { en: "Added a typical layout: 4 sections", zh: "已添加常见布局：4 个区块" },
};
const LAYOUT: BlockType[] = ["hero", "about", "services", "contact"];
const PATH_MOB: Record<MTab | "trash", string> = {
  page: "M6 3h12v18H6zM9 7h6M9 11h6M9 15h3",
  add: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  ai: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z",
  trash: "M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
};
function MobIcon({ name, size = 20 }: { name: keyof typeof PATH_MOB; size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATH_MOB[name]} />
    </svg>
  );
}

// Palette drags only count once the pointer is over the page; reordering uses the nearest section.
const collision: CollisionDetection = (args) => (String(args.active.id).startsWith(NEW) ? pointerWithin(args) : closestCenter(args));

function PaletteItem({ def, uiLang, onAdd, full, phone }: { def: BlockDef; uiLang: Lang; onAdd: () => void; full: boolean; phone: boolean }) {
  // On phones the palette is a scrolling list: tap to add, no dragging (it would fight with scrolling).
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: NEW + def.type, disabled: full || phone });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`pal-item${isDragging ? " dragging" : ""}`}
      onClick={onAdd}
      {...listeners}
      {...attributes}
      disabled={full}
      aria-disabled={full || undefined}
      title={full ? pick(FULL, uiLang) : pick(def.label, uiLang)}
    >
      <span className="pal-icon"><Icon name={def.icon} /></span>
      <span className="pal-text">
        <strong>{pick(def.label, uiLang)}</strong>
        <small>{pick(def.blurb, uiLang)}</small>
      </span>
    </button>
  );
}

interface BlockFrameProps {
  block: Block;
  index: number;
  count: number;
  selected: boolean;
  dropBefore: boolean;
  /** Scale of the preview frame; dnd-kit reports screen pixels, the frame lays out in unscaled ones. */
  scale: number;
  full: boolean;
  uiLang: Lang;
  children: React.ReactNode;
  onSelect: () => void;
  onMove: (d: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  /** Phone layout: no drag reordering and no hover toolbar (the floating action row replaces it). */
  phone: boolean;
  /** A text in this section is being edited in place: the body is live and dragging is off. */
  editing?: boolean;
  /** Inline text editing (hover, double-click, Enter); absent on the phone layout. */
  ie?: FrameHandlers;
}

function BlockFrame({ block, index, count, selected, dropBefore, scale, full, uiLang, children, onSelect, onMove, onDuplicate, onRemove, phone, editing, ie }: BlockFrameProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id, disabled: phone || editing });
  const label = pick(BLOCK_MAP[block.type].label, uiLang);
  return (
    <div
      ref={setNodeRef}
      id={`w-${block.id}`}
      className={`blk${selected ? " selected" : ""}${isDragging ? " dragging" : ""}${dropBefore ? " drop-before" : ""}`}
      style={{ transform: CSS.Translate.toString(transform && scale !== 1 ? { ...transform, x: transform.x / scale, y: transform.y / scale } : transform), transition }}
      onClick={(e) => {
        ie?.onClick(e);
        onSelect();
      }}
      onDoubleClick={ie?.onDoubleClick}
      onPointerMove={ie?.onPointerMove}
      onPointerLeave={ie?.onPointerLeave}
      {...(phone
        ? {
            role: "button",
            tabIndex: 0,
            "aria-label": label,
            "aria-pressed": selected,
            onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
              if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
              e.preventDefault();
              onSelect();
            },
          }
        : { tabIndex: -1, "aria-label": label, onKeyDown: ie?.onKeyDown })}
      onPointerDown={phone ? undefined : (listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined)}
    >
      {!phone && (
      <div className="blk-bar" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="blk-handle"
          title={ui("dragHandle", uiLang)}
          {...attributes}
          {...listeners}
          onClick={onSelect}
          aria-label={`${label}: ${ui("dragHandle", uiLang)}`}
        >
          <Icon name="grip" size={14} /> {label}
        </button>
        <button type="button" title={ui("moveUp", uiLang)} aria-label={ui("moveUp", uiLang)} disabled={index === 0} onClick={() => onMove(-1)}><Icon name="up" size={14} /></button>
        <button type="button" title={ui("moveDown", uiLang)} aria-label={ui("moveDown", uiLang)} disabled={index === count - 1} onClick={() => onMove(1)}><Icon name="down" size={14} /></button>
        <button type="button" title={full ? pick(FULL, uiLang) : ui("duplicate", uiLang)} aria-label={full ? `${ui("duplicate", uiLang)}: ${pick(FULL, uiLang)}` : ui("duplicate", uiLang)} disabled={full} onClick={onDuplicate}><Icon name="copy" size={14} /></button>
        <button type="button" title={ui("remove", uiLang)} aria-label={ui("remove", uiLang)} onClick={onRemove}><Icon name="close" size={14} /></button>
      </div>
      )}
      {/* While editing, links and buttons in the body still do nothing. */}
      <div className="blk-body" inert={!editing} onClickCapture={editing ? (e) => e.preventDefault() : undefined}>
        {children}
      </div>
    </div>
  );
}

function CanvasEnd({ empty, uiLang, active, children }: { empty: boolean; uiLang: Lang; active: boolean; children?: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: END });
  return (
    <div ref={setNodeRef} className={`canvas-end${empty ? " empty" : ""}${isOver && active ? " over" : ""}`}>
      {empty && (children ?? <p>{ui("emptyCanvas", uiLang)}</p>)}
    </div>
  );
}

/** Gives copied list items fresh ids so the copy can be edited independently. */
function cloneBlock(b: Block): Block {
  const data = structuredClone(b.data);
  for (const v of Object.values(data)) if (Array.isArray(v)) v.forEach((it) => it && typeof it === "object" && (it.id = newId()));
  return { id: newId(), type: b.type, data };
}

export default function Builder({ site, uiLang, host, aiFellBack }: { site: Site; uiLang: Lang; host: string; aiFellBack?: boolean }) {
  const slug = site.slug;
  const [doc, setDoc] = useState<SiteDoc>(site.draft);
  const [sel, setSel] = useState<string | null>(null);
  const [pv, setPv] = useState<Lang>(uiLang);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  // Phones always preview the phone layout at natural size; the desktop choice is kept for wider windows.
  const phone = usePhone();
  const [mtab, setMtab] = useState<MTab>("page");
  // Desktop preview: lay the site out at a real desktop width, then scale it down to the canvas column.
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ avail: 0, h: 0 });
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;
    const measure = () => setFit((f) => (f.avail === stage.clientWidth && f.h === frame.offsetHeight ? f : { avail: stage.clientWidth, h: frame.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);
  const scaled = !phone && device === "desktop" && fit.avail > 0;
  const vw = scaled ? Math.max(DESKTOP_W, fit.avail) : 0;
  const scale = scaled ? fit.avail / vw : 1;
  const zoom = Math.round(scale * 100);
  // Sticky positioning is resolved in unscaled units under a transform, so in the scaled desktop preview
  // the floating buttons (chat, WhatsApp) are placed from measured geometry instead: bottom-right of the
  // visible part of the page, never outside the frame.
  useEffect(() => {
    const frame = frameRef.current;
    const canvas = frame?.closest<HTMLElement>(".bld-canvas");
    if (!frame || !canvas || !scaled) return;
    let raf = 0;
    let watched: Element | null = null;
    const place = () => {
      raf = 0;
      const site = frame.querySelector<HTMLElement>(".site");
      const float = frame.querySelector<HTMLElement>(".s-float");
      if (!site || !float) return;
      if (float !== watched) {
        if (watched) ro.unobserve(watched);
        ro.observe(float);
        watched = float;
      }
      const gap = 18;
      const sr = site.getBoundingClientRect();
      const visBottom = Math.min(canvas.getBoundingClientRect().bottom, sr.bottom);
      const max = site.offsetHeight - float.offsetHeight - gap;
      const top = Math.max(0, Math.min(max, (visBottom - sr.top) / scale - float.offsetHeight - gap));
      frame.style.setProperty("--pv-float-top", `${Math.round(top)}px`);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    const ro = new ResizeObserver(queue);
    ro.observe(frame);
    ro.observe(canvas);
    canvas.addEventListener("scroll", queue, { passive: true });
    place();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("scroll", queue);
      frame.style.removeProperty("--pv-float-top");
    };
  }, [scaled, scale, doc.whatsapp, doc.chat?.enabled]);
  const [pub, setPub] = useState<string | null>(site.published ? JSON.stringify(site.published) : null);
  const [publishing, setPublishing] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("build");
  const [aiUndo, setAiUndo] = useState<SiteDoc | null>(null);
  const [fresh] = useState(site.draft.blocks.length <= 2);
  const [ask, setAsk] = useState("");
  const [rw, setRw] = useState<"idle" | "busy" | "failed">("idle");
  const [undo, setUndo] = useState<{ id: string; data: Block["data"] } | null>(null);
  const [notice, setNotice] = useState(!!aiFellBack);
  const [checking, setChecking] = useState(false);
  const [cpAsk, setCpAsk] = useState<{ n: number; text: string } | null>(null);
  const [pubErr, setPubErr] = useState<keyof typeof PUB_ERR | null>(null);

  // Autosave shortly after the owner stops making changes.
  const { save, saveNow, docRef } = useAutosave(slug, doc);

  // Undo/redo for every edit. Autosave follows `doc`, so restored states are saved too.
  const hist = useRef(emptyHistory<SiteDoc>());
  const prevDoc = useRef(doc);
  // The doc a history step is restoring: that one change is not recorded as a new edit.
  const restoring = useRef<SiteDoc | null>(null);
  const [can, setCan] = useState({ undo: false, redo: false });
  // Undo/redo are off while the publish check is open, so what goes live is what was checked.
  const histLocked = checking || publishing;
  const histLockedRef = useRef(histLocked);
  useEffect(() => {
    histLockedRef.current = histLocked;
  }, [histLocked]);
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
  const step = useCallback((dir: -1 | 1) => {
    if (histLockedRef.current) return;
    const r = (dir < 0 ? historyUndo : historyRedo)(hist.current, prevDoc.current);
    if (!r) return;
    hist.current = r.history;
    // AI undo snapshots predate this step; restoring them now would wipe later edits.
    setAiUndo(null);
    setUndo(null);
    if (r.doc === prevDoc.current) {
      // Nothing to restore (React would bail out of setDoc and the recording effect would not run).
      setCan({ undo: r.history.past.length > 0, redo: r.history.future.length > 0 });
      return;
    }
    restoring.current = r.doc;
    setDoc(r.doc);
    setSel((s) => (s && r.doc.blocks.some((b) => b.id === s) ? s : null));
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      const k = e.key.toLowerCase();
      const dir = k === "z" ? (e.shiftKey ? 1 : -1) : k === "y" && e.ctrlKey && !e.shiftKey ? 1 : 0;
      if (!dir) return;
      e.preventDefault();
      step(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  // Keyboard tab switching re-renders the tablist in another panel, so focus follows after render.
  const tabFocus = useRef(false);
  useEffect(() => {
    if (!tabFocus.current) return;
    tabFocus.current = false;
    document.getElementById(`bld-tab-${tab}`)?.focus();
  }, [tab]);

  // After a section is removed, keep keyboard focus on the canvas instead of losing it to <body>.
  const removeFocus = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const target = removeFocus.current;
    if (target === undefined) return;
    removeFocus.current = undefined;
    const el = target ? document.querySelector<HTMLElement>(`#w-${window.CSS.escape(target)} .blk-handle`) : null;
    (el ?? document.querySelector<HTMLElement>(".bld-canvas"))?.focus();
  }, [doc.blocks]);

  useEffect(() => {
    if (sel) document.getElementById(`w-${sel}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [sel]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const chat = doc.chat ?? defaultChat();
  const setChat = (patch: Partial<ChatConfig>) => setDoc((d) => ({ ...d, chat: { ...(d.chat ?? defaultChat()), ...patch } }));

  const setBlocks = (fn: (b: Block[]) => Block[]) => setDoc((d) => ({ ...d, blocks: fn(d.blocks) }));

  const insert = (type: BlockType, before: string | null): string | null => {
    if (docRef.current.blocks.length >= MAX_BLOCKS) return null;
    const blk = createBlock(type);
    setBlocks((blocks) => {
      if (blocks.length >= MAX_BLOCKS) return blocks;
      const i = before ? blocks.findIndex((b) => b.id === before) : -1;
      const next = [...blocks];
      next.splice(i < 0 ? next.length : i, 0, blk);
      return next;
    });
    setSel(blk.id);
    return blk.id;
  };

  // Live region: the counter makes a repeated message be read again.
  const [said, setSaid] = useState({ n: 0, text: "" });
  const say = (m: { en: string; zh: string }, x = "") => setSaid((p) => ({ n: p.n + 1, text: pick(m, uiLang).replace("{x}", x) }));
  const labelOf = (b: Block | undefined) => (b ? pick(BLOCK_MAP[b.type].label, uiLang) : "");

  // After an insert or a move, put focus on the section (its drag handle on desktop) and show it.
  const focusAfter = useRef<{ id: string; el: Element | null } | null>(null);
  useEffect(() => {
    const f = focusAfter.current;
    if (!f) return;
    focusAfter.current = null;
    const frame = document.getElementById(`w-${f.id}`);
    if (!frame) return;
    const el = f.el && f.el.isConnected && frame.contains(f.el) ? (f.el as HTMLElement) : (frame.querySelector<HTMLElement>(".blk-handle") ?? frame);
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    frame.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [doc.blocks]);

  /** Inserts a new section so it ends up at `index`, selects it and brings it into view. */
  const insertAt = (type: BlockType, index: number) => {
    const before = docRef.current.blocks[index]?.id ?? null;
    const id = insert(type, before);
    if (!id) return null;
    if (!phone) setTab("edit");
    setRw("idle");
    say(SAY.added, pick(BLOCK_MAP[type].label, uiLang));
    focusAfter.current = { id, el: null };
    setTimeout(() => document.getElementById(`w-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    return id;
  };
  // Phone editor: a "+" in the page opens the Add tab in "insert at position N" mode.
  const [insertIdx, setInsertIdx] = useState<number | null>(null);

  const onDragEnd = (e: DragEndEvent) => {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    setActiveId(null);
    setOverId(null);
    if (!o) return;
    if (a.startsWith(NEW)) {
      insert(a.slice(NEW.length) as BlockType, o === END ? null : o);
      return;
    }
    if (a === o) return;
    setBlocks((blocks) => {
      const from = blocks.findIndex((b) => b.id === a);
      const to = o === END ? blocks.length - 1 : blocks.findIndex((b) => b.id === o);
      return from < 0 || to < 0 ? blocks : arrayMove(blocks, from, to);
    });
  };

  const publish = async (live: boolean) => {
    setPublishing(true);
    setPubErr(null);
    if (await saveNow()) {
      // saveNow resolves only after the latest draft is stored, so this is what goes live.
      const sent = JSON.stringify(docRef.current);
      const res = await fetch(`/api/sites/${slug}/publish`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ live }),
      }).catch(() => null);
      if (res?.ok) setPub(live ? sent : null);
      else setPubErr(res?.status === 422 ? "invalid" : "failed");
    } else setPubErr("failed");
    setPublishing(false);
  };

  const selected = doc.blocks.find((b) => b.id === sel) ?? null;
  const full = doc.blocks.length >= MAX_BLOCKS;

  const rewrite = async (instruction: string) => {
    const target = selected;
    if (!target || !instruction.trim() || rw === "busy") return;
    setRw("busy");
    try {
      const res = await fetch(`/api/sites/${slug}/ai`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: target.type, data: target.data, instruction }),
      });
      if (!res.ok) throw new Error();
      const { data } = await res.json();
      setUndo({ id: target.id, data: target.data });
      setBlocks((blocks) => blocks.map((b) => (b.id === target.id ? { ...b, data } : b)));
      setAsk("");
      setRw("idle");
    } catch {
      setRw("failed");
    }
  };
  /** Applies the AI builder's changes to the draft; autosave then stores them. */
  const applyOps = (ops: Op[]) => {
    setAiUndo(docRef.current);
    setDoc((d) => {
      let next = { ...d, blocks: [...d.blocks] };
      for (const o of ops) {
        if (o.op === "add") {
          if (next.blocks.length >= MAX_BLOCKS) continue;
          const i = o.before ? next.blocks.findIndex((b) => b.id === o.before) : -1;
          next.blocks.splice(i < 0 ? next.blocks.length : i, 0, o.block);
        } else if (o.op === "update") next.blocks = next.blocks.map((b) => (b.id === o.id ? { ...b, data: o.data } : b));
        else if (o.op === "remove") next.blocks = next.blocks.filter((b) => b.id !== o.id);
        else if (o.op === "move") {
          const b = next.blocks.find((x) => x.id === o.id);
          if (!b) continue;
          const rest = next.blocks.filter((x) => x.id !== o.id);
          const i = o.before ? rest.findIndex((x) => x.id === o.before) : -1;
          rest.splice(i < 0 ? rest.length : i, 0, b);
          next.blocks = rest;
        } else if (o.op === "site") {
          const c = next.chat ?? defaultChat();
          next = {
            ...next,
            name: o.name ?? next.name,
            theme: { ...next.theme, primary: o.colour ?? next.theme.primary, dark: o.dark ?? next.theme.dark },
            whatsapp: o.whatsapp ?? next.whatsapp,
            ...(o.whatsappMsg ? { whatsappMsg: o.whatsappMsg } : {}),
            ...(o.greeting ? { chat: { ...c, greeting: o.greeting } } : {}),
          };
        } else if (o.op === "note") {
          const c = next.chat ?? defaultChat();
          if (c.notes.length < 40) next = { ...next, chat: { ...c, notes: [...c.notes, { id: newId(), title: o.title, body: o.body }] } };
        }
      }
      return next;
    });
    const first = ops.find((o) => o.op === "add" || o.op === "update");
    const id = first?.op === "add" ? first.block.id : first?.op === "update" ? first.id : null;
    if (id) setTimeout(() => document.getElementById(`w-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
  };

  const hasText = !!selected && BLOCK_MAP[selected.type].fields.some((f) => f.kind === "text" || f.kind === "long" || f.kind === "list");
  const openAi = () => {
    setSel(null);
    setTab("ai");
    setMtab("ai");
  };
  const openBuild = () => {
    setSel(null);
    setTab("build");
    setMtab("ai");
  };
  // Shared by the block toolbar (desktop) and the floating action row (phone).
  const moveBlock = (i: number, d: number) => {
    const b = doc.blocks[i];
    if (!b || i + d < 0 || i + d >= doc.blocks.length) return;
    // Moving re-orders the DOM, which can drop focus; put it back on the same element afterwards.
    const active = document.activeElement;
    if (active && document.getElementById(`w-${b.id}`)?.contains(active)) focusAfter.current = { id: b.id, el: active };
    else setTimeout(() => document.getElementById(`w-${b.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
    setBlocks((blocks) => arrayMove(blocks, i, i + d));
    say(d < 0 ? SAY.up : SAY.down, labelOf(b));
  };
  const duplicateBlock = (i: number) => {
    if (full) return;
    const b = doc.blocks[i];
    if (!b) return;
    const copy = cloneBlock(b);
    setBlocks((blocks) => (blocks.length >= MAX_BLOCKS ? blocks : [...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]));
    setSel(copy.id);
  };
  const removeBlock = (i: number) => {
    const b = doc.blocks[i];
    if (!b) return;
    removeFocus.current = phone ? null : (doc.blocks[i + 1] ?? doc.blocks[i - 1])?.id ?? null;
    setBlocks((blocks) => blocks.filter((x) => x.id !== b.id));
    if (sel === b.id) setSel(null);
    say(SAY.removed, labelOf(b));
  };
  /** Alt+Arrow moves the selected section; Delete/Backspace removes it, but only from the section frame itself. */
  const onSectionKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!selected || histLocked || e.defaultPrevented) return;
    const t = e.target as HTMLElement;
    if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
    const i = doc.blocks.findIndex((b) => b.id === selected.id);
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      moveBlock(i, e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const frame = document.getElementById(`w-${selected.id}`);
      if (!frame || (t !== frame && !(t.classList.contains("blk-handle") && frame.contains(t)))) return;
      e.preventDefault();
      removeBlock(i);
    }
  };
  const startLayout = () => {
    const blks = LAYOUT.map((t) => createBlock(t));
    setBlocks((blocks) => (blocks.length + blks.length > MAX_BLOCKS ? blocks : [...blocks, ...blks]));
    setSel(blks[0].id);
    if (!phone) setTab("edit");
    say(SAY.layout);
    focusAfter.current = { id: blks[0].id, el: null };
  };
  const askAi = () => {
    openBuild();
    setMtab("ai");
    setTimeout(() => document.getElementById("cp-in")?.focus(), 60);
  };
  /** What the right panel shows: on phones it follows the bottom tab bar (Edit or AI). */
  const view: "insp" | Tab = phone
    ? mtab === "edit"
      ? selected ? "insp" : "edit"
      : tab === "ai" ? "ai" : "build"
    : selected ? "insp" : tab;
  const tabList: readonly Tab[] = phone ? ["build", "ai"] : TABS;
  const dirty = useMemo(() => pub !== null && pub !== JSON.stringify(doc), [pub, doc]);
  // Top bar: as it runs out of room, lower-priority actions go icon-only (level 1), then into a
  // "More" disclosure (level 2), then the back link goes icon-only and the title may shrink (level 3).
  // The level is measured, so it adapts to the language, the save status and the buttons shown.
  const topRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [topW, setTopW] = useState(0);
  const [lv, setLv] = useState(0);
  const lvKey = `${topW}|${save}|${uiLang}|${pub !== null}|${dirty}|${scaled && zoom < 100}`;
  const [lvFor, setLvFor] = useState(lvKey);
  // Start again from the roomiest layout whenever something that changes the bar's width changes
  // (not while the More menu is open, so it never disappears under the pointer or focus).
  if (lvFor !== lvKey && !moreOpen) {
    setLvFor(lvKey);
    setLv(0);
  }
  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTopW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = topRef.current;
    if (el && lv < 3 && el.scrollWidth > el.clientWidth + 1) setLv(lv + 1);
  }, [lv, lvKey]);
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMoreOpen(false);
      moreBtnRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);
  const ctx = { lang: pv, slug, doc, inert: true };
  // Inline text editing in the preview (desktop and tablet layouts; on phones the Edit tab is used).
  const inline = useInlineEdit({
    enabled: !phone && !activeId && !histLocked,
    lang: pv,
    uiLang,
    labelOf: (type, key) => {
      const f = BLOCK_MAP[type].fields.find((x) => x.key === key);
      return f ? pick(f.label, uiLang) : key;
    },
    onCommit: (id, key, lang, text) =>
      setBlocks((blocks) => {
        const i = blocks.findIndex((b) => b.id === id);
        if (i < 0) return blocks;
        const data = applyInline(blocks[i].data, key, lang, text);
        return data === blocks[i].data ? blocks : blocks.map((b, j) => (j === i ? { ...b, data } : b));
      }),
  });
  const paletteDrag = activeId?.startsWith(NEW) ?? false;
  const activeDef = activeId
    ? paletteDrag
      ? BLOCK_MAP[activeId.slice(NEW.length) as BlockType]
      : BLOCK_MAP[doc.blocks.find((b) => b.id === activeId)?.type ?? "hero"]
    : null;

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

  // Phones always use the most compact top bar: back icon, title, save status, undo/redo, More, Publish.
  const L = phone ? 3 : lv;
  const iconOnly = (name: string, tip?: string) => (L >= 1 ? { "aria-label": name, title: tip ?? name } : {});
  const viewCtrls = (inMenu: boolean) => (
    <>
      <div className="seg" role="group" aria-label={ui("preview", uiLang)}>
        <button type="button" aria-pressed={pv === "en"} onClick={() => setPv("en")}>{ui("preview", uiLang)}: EN</button>
        <button type="button" aria-pressed={pv === "zh"} onClick={() => setPv("zh")}>中文</button>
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
    pub !== null && host ? (
      <a className="btn" href={liveUrl(slug, host, pv)} target="_blank" rel="noopener noreferrer" {...(compact ? { "aria-label": ui("viewLive", uiLang), title: ui("viewLive", uiLang) } : {})}>
        <Icon name="external" size={16} />{!compact && <span>{ui("viewLive", uiLang)}</span>}
      </a>
    ) : null;

  return (
    <DndContext
      id="builder"
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragOver={(e) => setOverId(e.over ? String(e.over.id) : null)}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setOverId(null);
      }}
    >
      <div className={`bld${phone ? " m" : ""}${phone && selected && mtab === "page" ? " m-sel" : ""}`} data-mtab={mtab} lang={uiLang === "zh" ? "zh-Hans" : "en"} onKeyDown={onSectionKey}>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{said.text}{said.n % 2 ? "\u200b" : ""}</p>
        <header className={`bld-top lv${L}`} ref={topRef}>
          <div className="bld-top-l">
            <Link href="/" className="btn quiet" aria-label={L >= 2 ? ui("back", uiLang) : undefined} title={L >= 2 ? ui("back", uiLang) : undefined}>
              <Icon name="back" size={16} />{L < 2 && <span>{ui("back", uiLang)}</span>}
            </Link>
            <strong className="bld-name" title={pick(doc.name, uiLang)}>{pick(doc.name, uiLang)}</strong>
            <span className={`save ${save}`} role="status" title={ui(save === "failed" ? "saveFailed" : save, uiLang)}>{ui(save === "failed" ? "saveFailed" : save, uiLang)}</span>
            <button type="button" className="btn quiet small" aria-label={pick(HIST.undo, uiLang)} title={pick(HIST.undoKey, uiLang)} disabled={!can.undo || histLocked} onClick={() => step(-1)}>
              <Icon name="undo" size={16} />
            </button>
            <button type="button" className="btn quiet small" aria-label={pick(HIST.redo, uiLang)} title={pick(HIST.redoKey, uiLang)} disabled={!can.redo || histLocked} onClick={() => step(1)}>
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
            {!phone && (
            <button type="button" className={`btn ai${tab === "build" && !selected ? " active" : ""}`} onClick={openBuild} {...iconOnly(ui("tabBuild", uiLang))}>
              <Icon name="spark" size={16} />{L < 1 && <span>{ui("tabBuild", uiLang)}</span>}
            </button>
            )}
            {!phone && (
            <button type="button" className={`btn${tab === "ai" && !selected ? " active" : ""}`} onClick={openAi} {...iconOnly(`${ui("tabBot", uiLang)}: ${ui(chat.enabled ? "aiOn" : "aiOff", uiLang)}`, ui("tabBot", uiLang))}>
              <Icon name="chat" size={16} />{L < 1 && <span>{ui("tabBot", uiLang)}</span>}
              <span className={`dot${chat.enabled ? " on" : ""}`} aria-hidden="true" />
              {L < 1 && <span className="sr-only">{ui(chat.enabled ? "aiOn" : "aiOff", uiLang)}</span>}
            </button>
            )}
            {L < 2 && enquiriesLink(L >= 1)}
            {L < 2 && liveLink(L >= 1)}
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
                      {enquiriesLink(false)}
                      {liveLink(false)}
                    </>
                  )}
                </div>
              </div>
            <button type="button" className="btn primary" disabled={publishing || (pub !== null && !dirty)} onClick={() => setChecking(true)}>
              {/* Phones: the shorter "Publish" leaves room for the site name. */}
              {pub === null || (dirty && phone) ? ui("publish", uiLang) : dirty ? ui("publishChanges", uiLang) : ui("published", uiLang)}
            </button>
          </div>
        </header>

        {pubErr && (
          <div className="bld-notice" role="alert">
            {pick(PUB_ERR[pubErr], uiLang)}
            <button type="button" aria-label={ui("remove", uiLang)} onClick={() => setPubErr(null)}><Icon name="close" size={14} /></button>
          </div>
        )}
        {!pubErr && notice && (
          <div className="bld-notice" role="status">
            {ui("aiFellBack", uiLang)}
            <button type="button" aria-label={ui("remove", uiLang)} onClick={() => setNotice(false)}><Icon name="close" size={14} /></button>
          </div>
        )}
        <aside className="bld-left" aria-label={ui("components", uiLang)}>
          <button type="button" className={`ai-card${chat.enabled ? " on" : ""}`} onClick={openAi} title={ui("assistant", uiLang)}>
            <span className="ai-card-top">
              <Icon name="spark" size={16} /> <span className="ai-card-label">{ui("assistant", uiLang)}</span>
              <span className="pill-mini">{ui(chat.enabled ? "aiOn" : "aiOff", uiLang)}</span>
            </span>
            <small>{ui("assistantBlurb", uiLang)}</small>
            <span className="ai-card-link">{ui("assistantOpen", uiLang)} →</span>
          </button>
          <h2>{ui("components", uiLang)}</h2>
          {phone && insertIdx !== null ? (
            <div className="hint" role="status">
              <p>{pick(MOB.insertHint, uiLang)} {insertIdx + 1}{pick(MOB.insertHintEnd, uiLang)}</p>
              <button type="button" className="btn small" onClick={() => setInsertIdx(null)}>{pick(MOB.insertCancel, uiLang)}</button>
            </div>
          ) : (
            <p className="hint">{phone ? pick(MOB.addHint, uiLang) : ui("paletteHint", uiLang)}</p>
          )}
          {phone && full && <p className="hint" role="status">{pick(FULL, uiLang)}</p>}
          {BLOCKS.map((def) => (
            <PaletteItem
              key={def.type}
              def={def}
              uiLang={uiLang}
              full={full}
              phone={phone}
              onAdd={() => {
                const at = phone ? insertIdx : null;
                const id = at !== null ? insertAt(def.type, at) : insert(def.type, null);
                if (!phone) return;
                setInsertIdx(null);
                setMtab("page");
                // Show the new section at the top of the preview once the Page view is back.
                if (id)
                  setTimeout(() => {
                    const el = document.getElementById(`w-${id}`);
                    const canvas = el?.closest<HTMLElement>(".bld-canvas");
                    if (el && canvas) canvas.scrollTop += el.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
                  }, 120);
              }}
            />
          ))}
          <h3>{ui("comingSoon", uiLang)}</h3>
          {COMING_SOON.map((c) => (
            <div className="pal-item soon" key={c.label.en}>
              <span className="pal-icon"><Icon name={c.icon} /></span>
              <span className="pal-text">
                <strong>{pick(c.label, uiLang)}</strong>
                <small>{ui("phase", uiLang)} {c.phase}</small>
              </span>
            </div>
          ))}
        </aside>

        <main className="bld-canvas" tabIndex={-1} onClick={() => setSel(null)}>
          <div className="bld-stage" ref={stageRef}>
          <div className="bld-scaler" style={scaled ? { width: fit.avail, height: Math.ceil(fit.h * scale) } : undefined}>
          <div
            ref={frameRef}
            className={`bld-frame ${device}${scaled ? " scaled" : ""}${activeId ? " dnd" : ""}`}
            style={scaled ? ({ width: vw, transform: scale === 1 ? undefined : `scale(${scale})`, "--pv-inv": 1 / scale } as React.CSSProperties) : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            <SiteShell doc={doc} lang={pv}>
              <div inert>
                <SiteHeader ctx={ctx} langHref={() => "#"} />
              </div>
              <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                {doc.blocks.map((b, i) => (
                  <Fragment key={b.id}>
                  <InsertPoint
                    index={i}
                    after={i > 0 ? labelOf(doc.blocks[i - 1]) : undefined}
                    uiLang={uiLang}
                    full={full}
                    fullMsg={pick(FULL, uiLang)}
                    phone={phone}
                    onInsert={insertAt}
                    onPhone={(n) => {
                      setInsertIdx(n);
                      setMtab("add");
                    }}
                  />
                  <BlockFrame
                    block={b}
                    index={i}
                    count={doc.blocks.length}
                    selected={sel === b.id}
                    dropBefore={paletteDrag && overId === b.id}
                    scale={scale}
                    full={full}
                    uiLang={uiLang}
                    phone={phone}
                    editing={inline.editingId === b.id}
                    ie={inline.frameHandlers(b.id, b.type, sel === b.id)}
                    onSelect={() => {
                      setSel(b.id);
                      // On phones a tap only selects; the action row's Edit opens the inspector.
                      if (!phone) setTab("edit");
                      setRw("idle");
                    }}
                    onMove={(d) => moveBlock(i, d)}
                    onDuplicate={() => duplicateBlock(i)}
                    onRemove={() => removeBlock(i)}
                  >
                    <RenderBlock block={b} ctx={ctx} index={i} />
                  </BlockFrame>
                  </Fragment>
                ))}
                {doc.blocks.length > 0 && (
                  <InsertPoint
                    index={doc.blocks.length}
                    after={labelOf(doc.blocks[doc.blocks.length - 1])}
                    uiLang={uiLang}
                    full={full}
                    fullMsg={pick(FULL, uiLang)}
                    phone={phone}
                    onInsert={insertAt}
                    onPhone={(n) => {
                      setInsertIdx(n);
                      setMtab("add");
                    }}
                  />
                )}
              </SortableContext>
              <CanvasEnd empty={doc.blocks.length === 0} uiLang={uiLang} active={paletteDrag}>
                <EmptyStart uiLang={uiLang} phone={phone} onHero={() => insertAt("hero", 0)} onLayout={startLayout} onAi={askAi} />
              </CanvasEnd>
              <SiteFooter ctx={ctx} draftChat />
            </SiteShell>
          </div>
          </div>
          </div>
        </main>

        <aside className="bld-right">
          {view === "insp" && selected ? (
            <>
              <button type="button" className="btn quiet small" onClick={() => setSel(null)}><Icon name="back" size={14} /> {ui("done", uiLang)}</button>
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
                      <button key={k} type="button" disabled={rw === "busy"} onClick={() => rewrite(ui(k, "en"))}>{ui(k, uiLang)}</button>
                    ))}
                  </div>
                  <label htmlFor="ai-ask" className="sr-only">{ui("rewriteAsk", uiLang)}</label>
                  <div className="ai-row">
                    <input id="ai-ask" value={ask} maxLength={300} placeholder={ui("rewritePh", uiLang)} onChange={(e) => setAsk(e.target.value)} />
                    <button className="btn primary small" disabled={rw === "busy" || !ask.trim()}>{ui(rw === "busy" ? "rewriting" : "rewriteGo", uiLang)}</button>
                  </div>
                  {rw === "failed" && <p className="form-error" role="alert">{ui("rewriteFail", uiLang)}</p>}
                  {undo?.id === selected.id && rw !== "busy" && (
                    <button
                      type="button"
                      className="btn quiet small"
                      onClick={() => {
                        const prev = undo.data;
                        setBlocks((blocks) => blocks.map((b) => (b.id === selected.id ? { ...b, data: prev } : b)));
                        setUndo(null);
                      }}
                    >
                      <Icon name="undo" size={14} /> {ui("rewriteUndo", uiLang)}
                    </button>
                  )}
                  <small>{ui("rewriteHint", uiLang)}</small>
                </form>
              )}
              <FieldsEditor
                key={selected.id}
                idPrefix={selected.id}
                fields={BLOCK_MAP[selected.type].fields}
                data={selected.data}
                uiLang={uiLang}
                onChange={(k, v) => setBlocks((blocks) => blocks.map((b) => (b.id === selected.id ? { ...b, data: { ...b.data, [k]: v } } : b)))}
              />
            </>
          ) : null}
          <div className="cp-wrap" hidden={view !== "build"}>
            {view === "build" && tabsEl}
            <div className="bld-tabpanel" role="tabpanel" id="bld-panel-build" aria-labelledby="bld-tab-build">
              <Copilot
                slug={slug}
                uiLang={uiLang}
                fresh={fresh}
                getDoc={() => docRef.current}
                onApply={applyOps}
                ask={cpAsk}
                personal={doc.kind === "personal"}
                onUndo={
                  aiUndo
                    ? () => {
                        setDoc(aiUndo);
                        setAiUndo(null);
                      }
                    : null
                }
              />
            </div>
          </div>
          {view === "insp" || view === "build" ? null : view === "ai" ? (
            <>
              {tabsEl}
              <div className="bld-tabpanel" role="tabpanel" id="bld-panel-ai" aria-labelledby="bld-tab-ai">
                <h2>{ui("aiPanelTitle", uiLang)}</h2>
                <div className="fields">
                  <section className="chat-box" id="chat-settings">
                    <label className="field check">
                      <input type="checkbox" checked={chat.enabled} onChange={(e) => setChat({ enabled: e.target.checked })} />
                      {ui("assistantOn", uiLang)}
                    </label>
                    <p className="hint">{ui("assistantHint", uiLang)}</p>
                    {chat.enabled && (
                      <>
                        <FieldsEditor
                          idPrefix="chat"
                          uiLang={uiLang}
                          fields={[{ key: "greeting", kind: "text", label: { en: ui("greeting", "en"), zh: ui("greeting", "zh") } }]}
                          data={chat}
                          onChange={(_, v) => setChat({ greeting: { en: String(v.en).slice(0, 200), zh: String(v.zh).slice(0, 200) } })}
                        />
                        <div className="field list">
                          <p className="list-title">{ui("notes", uiLang)}</p>
                          <p className="hint">{ui("notesHint", uiLang)}</p>
                          {chat.notes.map((n, i) => (
                            <details className="item" key={n.id}>
                              <summary>
                                <span className="item-name">{n.title || `${ui("note", uiLang)} ${i + 1}`}</span>
                                <span className="item-tools">
                                  <button
                                    type="button"
                                    title={ui("remove", uiLang)}
                                    aria-label={ui("remove", uiLang)}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setChat({ notes: chat.notes.filter((x) => x.id !== n.id) });
                                    }}
                                  ><Icon name="close" size={14} /></button>
                                </span>
                              </summary>
                              <div className="note-edit">
                                <label htmlFor={`nt-${n.id}`} className="sr-only">{ui("noteTitle", uiLang)}</label>
                                <input
                                  id={`nt-${n.id}`}
                                  placeholder={ui("noteTitle", uiLang)}
                                  maxLength={120}
                                  value={n.title}
                                  onChange={(e) => setChat({ notes: chat.notes.map((x) => (x.id === n.id ? { ...x, title: e.target.value } : x)) })}
                                />
                                <label htmlFor={`nb-${n.id}`} className="sr-only">{ui("noteBody", uiLang)}</label>
                                <textarea
                                  id={`nb-${n.id}`}
                                  placeholder={ui("noteBody", uiLang)}
                                  maxLength={4000}
                                  value={n.body}
                                  onChange={(e) => setChat({ notes: chat.notes.map((x) => (x.id === n.id ? { ...x, body: e.target.value } : x)) })}
                                />
                              </div>
                            </details>
                          ))}
                          <button
                            type="button"
                            className="btn small"
                            disabled={chat.notes.length >= 40}
                            onClick={() => setChat({ notes: [...chat.notes, { id: newId(), title: "", body: "" }] })}
                          >
                            + {ui("add", uiLang)} {ui("note", uiLang)}
                          </button>
                        </div>
                        <div className="ai-facts">
                          <p className="list-title">{ui("aiKnows", uiLang)}</p>
                          <p><Icon name="layers" size={15} /> {doc.blocks.filter((b) => b.type !== "reviews" && b.type !== "gallery").length} {ui("aiKnowsLine", uiLang)}</p>
                          <p><Icon name="about" size={15} /> {chat.notes.filter((n) => n.body.trim()).length} {ui("aiNotesLine", uiLang)}</p>
                        </div>
                        <div className="ai-facts">
                          <p className="list-title">{ui("aiTry", uiLang)}</p>
                          <p className="hint">{ui("tryIt", uiLang)}</p>
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => {
                              const run = () => {
                                const btn = document.querySelector<HTMLButtonElement>(".bld-frame .s-chat-btn");
                                btn?.scrollIntoView({ block: "center" });
                                btn?.click();
                              };
                              // On phones the preview is on the Page tab; show it first.
                              if (phone) {
                                setMtab("page");
                                setTimeout(run, 60);
                              } else run();
                            }}
                          >
                            <Icon name="chat" size={14} /> {ui("aiTryBtn", uiLang)}
                          </button>
                        </div>
                        <Link href={`/builder/${slug}/chats`} className="btn small">{ui("chats", uiLang)}</Link>
                      </>
                    )}
                  </section>
                </div>
              </div>
            </>
          ) : (
            <>
              {!phone && tabsEl}
              <div
                className="bld-tabpanel"
                id="bld-panel-edit"
                {...(phone ? { role: "region", "aria-labelledby": "bld-settings-h" } : { role: "tabpanel", "aria-labelledby": "bld-tab-edit" })}
              >
                <h2 id="bld-settings-h" className={phone ? undefined : "sr-only"}>{ui("siteSettings", uiLang)}</h2>
                <p className="hint">{ui("siteSettingsHint", uiLang)}</p>
                <div className="fields">
                  <FieldsEditor
                    idPrefix="site"
                    uiLang={uiLang}
                    fields={[{ key: "name", kind: "text", label: { en: ui("bizName", "en"), zh: ui("bizName", "zh") } }]}
                    data={doc}
                    onChange={(_, v) => setDoc((d) => ({ ...d, name: { en: String(v.en).slice(0, 80), zh: String(v.zh).slice(0, 80) } }))}
                  />
                  <StylePicker theme={doc.theme} uiLang={uiLang} onChange={(patch) => setDoc((d) => ({ ...d, theme: { ...d.theme, ...patch } }))} />
                  <label className="field check">
                    <input type="checkbox" checked={doc.theme.dark} onChange={(e) => setDoc((d) => ({ ...d, theme: { ...d.theme, dark: e.target.checked } }))} />
                    {ui("darkMode", uiLang)}
                  </label>
                  <div className="field">
                    <label htmlFor="site-wa">{ui("whatsapp", uiLang)}</label>
                    <input id="site-wa" inputMode="numeric" value={doc.whatsapp} onChange={(e) => setDoc((d) => ({ ...d, whatsapp: e.target.value.replace(/\D/g, "").slice(0, 15) }))} />
                    <small>{ui("whatsappHint", uiLang)}</small>
                  </div>
                  {doc.whatsapp && (
                    <FieldsEditor
                      idPrefix="wa" fields={[{ key: "whatsappMsg", kind: "text", label: { en: ui("whatsappMsg", "en"), zh: ui("whatsappMsg", "zh") } }]}
                      data={{ whatsappMsg: doc.whatsappMsg ?? { en: "", zh: "" } }}
                      onChange={(_, v) => setDoc((d) => ({ ...d, whatsappMsg: { en: String(v.en).slice(0, 300), zh: String(v.zh).slice(0, 300) } }))}
                      uiLang={uiLang}
                    />
                  )}
                  <label className="field check">
                    <input type="checkbox" checked={doc.demo} onChange={(e) => setDoc((d) => ({ ...d, demo: e.target.checked }))} />
                    {ui("demoBanner", uiLang)}
                  </label>
                  {pub !== null && (
                    <button type="button" className="btn small danger" disabled={publishing} onClick={() => publish(false)}>{ui("unpublish", uiLang)}</button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>

        {phone && selected && mtab === "page" && (() => {
          const i = doc.blocks.findIndex((b) => b.id === selected.id);
          const label = pick(BLOCK_MAP[selected.type].label, uiLang);
          return (
            <div className="m-acts" role="group" aria-label={`${label}: ${pick(MOB.actions, uiLang)}`}>
              <button type="button" className="m-acts-edit" onClick={() => setMtab("edit")}>
                <MobIcon name="edit" size={18} /> <span>{pick(MOB.edit, uiLang)}</span>
              </button>
              <button type="button" aria-label={ui("moveUp", uiLang)} title={ui("moveUp", uiLang)} disabled={i <= 0} onClick={() => moveBlock(i, -1)}><Icon name="up" size={18} /></button>
              <button type="button" aria-label={ui("moveDown", uiLang)} title={ui("moveDown", uiLang)} disabled={i >= doc.blocks.length - 1} onClick={() => moveBlock(i, 1)}><Icon name="down" size={18} /></button>
              <button type="button" aria-label={full ? `${ui("duplicate", uiLang)}: ${pick(FULL, uiLang)}` : ui("duplicate", uiLang)} title={full ? pick(FULL, uiLang) : ui("duplicate", uiLang)} disabled={full} onClick={() => duplicateBlock(i)}><Icon name="copy" size={18} /></button>
              <button type="button" className="m-acts-del" aria-label={ui("remove", uiLang)} title={ui("remove", uiLang)} onClick={() => removeBlock(i)}><MobIcon name="trash" size={18} /></button>
              <button type="button" aria-label={pick(MOB.deselect, uiLang)} title={pick(MOB.deselect, uiLang)} onClick={() => {
                  setSel(null);
                  // The row closes; keep focus on the section it belonged to.
                  setTimeout(() => document.getElementById(`w-${selected.id}`)?.focus({ preventScroll: true }), 0);
                }}><Icon name="close" size={18} /></button>
            </div>
          );
        })()}

        {/* Phone navigation: always rendered so the first paint already has it; hidden by CSS on wider screens. */}
        <nav className="m-nav" aria-label={pick(MOB.nav, uiLang)}>
          {MTABS.map((t) => (
            <button
              key={t}
              type="button"
              aria-current={mtab === t ? "page" : undefined}
              onClick={() => {
                setMoreOpen(false);
                if (t !== "add") setInsertIdx(null);
                setMtab(t);
              }}
            >
              <MobIcon name={t} />
              <span>{pick(MOB[t], uiLang)}</span>
              {t === "edit" && selected && <span className="m-nav-dot" aria-hidden="true" />}
            </button>
          ))}
        </nav>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeDef && (
          <div className="drag-chip">
            <Icon name={activeDef.icon} size={16} /> {pick(activeDef.label, uiLang)}
          </div>
        )}
      </DragOverlay>
      {checking && (
        <PublishCheck
          slug={slug}
          uiLang={uiLang}
          doc={doc}
          publishing={publishing}
          live={pub !== null}
          onClose={() => setChecking(false)}
          onPublish={async () => {
            await publish(true);
            setChecking(false);
          }}
          onShow={(id) => {
            setChecking(false);
            setSel(id);
            setTab("edit");
            setMtab("edit");
            setRw("idle");
            setTimeout(() => document.getElementById(`w-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
          }}
          onFix={(text) => {
            setChecking(false);
            openBuild();
            setCpAsk({ n: Date.now(), text });
          }}
        />
      )}
    </DndContext>
  );
}
