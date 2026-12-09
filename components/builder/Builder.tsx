"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { closestCenter, CollisionDetection, DndContext, DragEndEvent, DragOverEvent, DragOverlay, DragStartEvent, KeyboardSensor, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { BLOCK_MAP } from "@/lib/blocks";
import { Block, BlockType, ChatConfig, defaultChat, Lang, pick, Site, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import type { Op } from "@/lib/copilot";
import Icon from "@/components/Icon";
import PublishCheck from "./PublishCheck";
import { useAutosave } from "./useAutosave";
import "@/app/builder-mobile.css";
import { applyInline, useInlineEdit } from "./InlineText";
import "@/app/inline-edit.css";
import { applyOps as applyOpsTo, END, firstTouched, MAX_BLOCKS, NEW, reorder, setBlockData } from "./docOps";
import { MTab, PUB_ERR, PubErr, Tab } from "./strings";
import { useHistory } from "./useHistory";
import { usePreviewScale } from "./usePreviewScale";
import { usePhone } from "./useBuilderLayout";
import { useStableCallbacks } from "./useStable";
import TopBar from "./TopBar";
import { PhotoPicker, PhotoPickerApi } from "./ImageField";
import SharePanel from "@/components/SharePanel";
import Palette from "./Palette";
import Canvas, { CanvasActions } from "./Canvas";
import SidePanel, { PanelView } from "./SidePanel";
import { MobileActions, MobileNav } from "./MobileNavBar";
import { scrollToSection, useSectionOps } from "./useSectionOps";
import HelpDialog, { useHelpKey } from "./HelpDialog";
import FirstRunTips, { resetTips } from "./FirstRunTips";

// Palette drags only count once the pointer is over the page; reordering uses the nearest section.
const collision: CollisionDetection = (args) => (String(args.active.id).startsWith(NEW) ? pointerWithin(args) : closestCenter(args));
// Module-level so the sensors keep their identity across renders.
const POINTER = { activationConstraint: { distance: 8 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };

/** The site editor: owns the draft and the editor state, and composes the top bar, palette, canvas and side panel. */
const noopSubscribe = () => () => {};
function readImportFlag(slug: string): boolean {
  try {
    return !!sessionStorage.getItem(`sk-import:${slug}`);
  } catch {
    return false;
  }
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
  const preview = usePreviewScale(!phone && device === "desktop", doc.whatsapp, doc.chat?.enabled);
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
  const [pubErr, setPubErr] = useState<PubErr | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  // Phone editor: a "+" in the page opens the Add tab in "insert at position N" mode.
  const [insertIdx, setInsertIdx] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tipsRun, setTipsRun] = useState(0);
  // First-run tips stay out of the way when the editor was opened to run the AI import or after an AI fallback.
  // sessionStorage is client-only: the server snapshot is false, then the client reads the flag after hydration.
  const importing = useSyncExternalStore(noopSubscribe, () => readImportFlag(site.slug), () => false);
  const [tipsForced, setTipsForced] = useState(false); // "Show the tips again" overrides the import flag
  const tipsOff = (!!aiFellBack || importing) && !tipsForced;

  // Autosave shortly after the owner stops making changes.
  const { save, saveNow, docRef } = useAutosave(slug, doc);

  // Undo/redo are off while the publish check is open, so what goes live is what was checked.
  const histLocked = checking || publishing;
  const history = useHistory(doc, setDoc, histLocked, (next) => {
    // AI undo snapshots predate this step; restoring them now would wipe later edits.
    setAiUndo(null);
    setUndo(null);
    setSel((s) => (s && next.blocks.some((b) => b.id === s) ? s : null));
  });

  // The photo picker flushes pending edits before it lists or deletes, and treats photos in the
  // live doc and in any undo/redo step as in use (the server only sees the saved copies).
  const snapshots = history.snapshots;
  const photoPicker = useMemo<PhotoPickerApi>(() => ({ flush: saveNow, docs: () => [docRef.current, ...snapshots()] }), [saveNow, docRef, snapshots]);

  const ops = useSectionOps({
    doc,
    docRef,
    setDoc,
    sel,
    setSel,
    phone,
    uiLang,
    locked: histLocked,
    openEdit: () => setTab("edit"),
    onInserted: () => setRw("idle"),
  });
  const { insert, insertAt } = ops;

  useHelpKey(!checking && !sharing, () => {
    setMoreOpen(false);
    setHelpOpen(true);
  });

  const sensors = useSensors(useSensor(PointerSensor, POINTER), useSensor(KeyboardSensor, KEYBOARD));

  const chat = doc.chat ?? defaultChat();
  const setChat = (patch: Partial<ChatConfig>) => setDoc((d) => ({ ...d, chat: { ...(d.chat ?? defaultChat()), ...patch } }));
  const setBlocks = (fn: (b: Block[]) => Block[]) => setDoc((d) => ({ ...d, blocks: fn(d.blocks) }));

  const dnd = useStableCallbacks({
    start: (e: DragStartEvent) => setActiveId(String(e.active.id)),
    over: (e: DragOverEvent) => setOverId(e.over ? String(e.over.id) : null),
    end: (e: DragEndEvent) => {
      const a = String(e.active.id);
      const o = e.over ? String(e.over.id) : null;
      setActiveId(null);
      setOverId(null);
      if (!o) return;
      if (a.startsWith(NEW)) insert(a.slice(NEW.length) as BlockType, o === END ? null : o);
      else if (a !== o) setBlocks((blocks) => reorder(blocks, a, o));
    },
    cancel: () => {
      setActiveId(null);
      setOverId(null);
    },
  });

  const publish = async (live: boolean): Promise<boolean> => {
    let ok = false;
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
      if (res?.ok) {
        setPub(live ? sent : null);
        ok = true;
      } else setPubErr(res?.status === 422 ? "invalid" : "failed");
    } else setPubErr("failed");
    setPublishing(false);
    return ok;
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
      setBlocks((blocks) => setBlockData(blocks, target.id, data));
      setAsk("");
      setRw("idle");
    } catch {
      setRw("failed");
    }
  };
  /** Applies the AI builder's changes to the draft; autosave then stores them. */
  const applyOps = (ops: Op[]) => {
    setAiUndo(docRef.current);
    setDoc((d) => applyOpsTo(d, ops));
    const id = firstTouched(ops);
    if (id) scrollToSection(id, "center", 80);
  };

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
  const askAi = () => {
    openBuild();
    setMtab("ai");
    setTimeout(() => document.getElementById("cp-in")?.focus(), 60);
  };
  /** What the right panel shows: on phones it follows the bottom tab bar (Edit or AI). */
  const view: PanelView = phone
    ? mtab === "edit"
      ? selected ? "insp" : "edit"
      : tab === "ai" ? "ai" : "build"
    : selected ? "insp" : tab;
  const dirty = useMemo(() => pub !== null && pub !== JSON.stringify(doc), [pub, doc]);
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
  // Stable identities, so memoized sections and the palette skip renders that do not concern them.
  const actions = useStableCallbacks<CanvasActions>({
    select: (id) => {
      setSel(id);
      // On phones a tap only selects; the action row's Edit opens the inspector.
      if (!phone) setTab("edit");
      setRw("idle");
    },
    move: ops.move,
    duplicate: ops.duplicate,
    remove: ops.remove,
    toggleHide: ops.toggleHide,
    insertAt,
    insertPhone: (n) => {
      setInsertIdx(n);
      setMtab("add");
    },
    inline: (id, type, isSel) => inline.frameHandlers(id, type, isSel),
    deselect: () => setSel(null),
    emptyHero: () => insertAt("hero", 0),
    emptyLayout: ops.startLayout,
    emptyAi: askAi,
  });
  const palette = useStableCallbacks({
    add: (type: BlockType) => {
      const at = phone ? insertIdx : null;
      const id = at !== null ? insertAt(type, at) : insert(type, null);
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
    },
    cancelInsert: () => setInsertIdx(null),
    openAi,
  });
  const paletteDrag = activeId?.startsWith(NEW) ?? false;
  const activeDef = activeId
    ? paletteDrag
      ? BLOCK_MAP[activeId.slice(NEW.length) as BlockType]
      : BLOCK_MAP[doc.blocks.find((b) => b.id === activeId)?.type ?? "hero"]
    : null;
  const selIndex = selected ? doc.blocks.findIndex((b) => b.id === selected.id) : -1;

  return (
    <PhotoPicker.Provider value={photoPicker}>
    <DndContext id="builder" sensors={sensors} collisionDetection={collision} onDragStart={dnd.start} onDragOver={dnd.over} onDragEnd={dnd.end} onDragCancel={dnd.cancel}>
      <div className={`bld${phone ? " m" : ""}${phone && selected && mtab === "page" ? " m-sel" : ""}`} data-mtab={mtab} lang={uiLang === "zh" ? "zh-Hans" : "en"} onKeyDown={ops.onSectionKey}>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{ops.said.text}{ops.said.n % 2 ? "​" : ""}</p>
        {/* Keyboard users can jump past the palette and the many section controls. Phones use the tab bar. */}
        {!phone && (
          <div className="bld-skip">
            {([["bld-canvas", "skipToPage"], ["bld-right", "skipToPanel"]] as const).map(([id, k]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(id)?.focus();
                }}
              >
                {ui(k, uiLang)}
              </a>
            ))}
          </div>
        )}
        <TopBar
          slug={slug}
          host={host}
          uiLang={uiLang}
          phone={phone}
          name={pick(doc.name, uiLang)}
          save={save}
          history={{ can: history.can, locked: histLocked, step: history.step }}
          view={{ pv, setPv, device, setDevice, scaled: preview.scaled, zoom: preview.zoom }}
          panel={{ tab, selected: !!selected, chatOn: chat.enabled, openBuild, openAi }}
          publish={{ live: pub !== null, dirty, publishing, onCheck: () => setChecking(true), onShare: () => setSharing(true) }}
          more={[moreOpen, setMoreOpen]}
          onHelp={() => setHelpOpen(true)}
        />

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
        <Palette uiLang={uiLang} phone={phone} full={full} chatOn={chat.enabled} insertIdx={insertIdx} onCancelInsert={palette.cancelInsert} onOpenAi={palette.openAi} onAdd={palette.add} />

        <Canvas doc={doc} pv={pv} slug={slug} uiLang={uiLang} sel={sel} device={device} phone={phone} full={full} activeId={activeId} overId={overId} editingId={inline.editingId} preview={preview} actions={actions} />

        <SidePanel
          slug={slug}
          uiLang={uiLang}
          phone={phone}
          view={view}
          tab={tab}
          setTab={setTab}
          selected={selected}
          doc={doc}
          setDoc={setDoc}
          chat={chat}
          setChat={setChat}
          onTryChat={() => {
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
          inspector={{
            ask,
            setAsk,
            rw,
            rewrite,
            rwUndo: undo,
            revertRewrite: () => {
              if (!undo) return;
              setBlocks((blocks) => setBlockData(blocks, undo.id, undo.data));
              setUndo(null);
            },
            onDone: () => setSel(null),
            onField: (id, k, v) => setBlocks((blocks) => blocks.map((b) => (b.id === id ? { ...b, data: { ...b.data, [k]: v } } : b))),
          }}
          copilot={{
            fresh,
            getDoc: () => docRef.current,
            onApply: applyOps,
            ask: cpAsk,
            onUndo: aiUndo
              ? () => {
                  setDoc(aiUndo);
                  setAiUndo(null);
                }
              : null,
          }}
          live={pub !== null}
          publishing={publishing}
          onUnpublish={() => publish(false)}
        />

        {phone && selected && mtab === "page" && (
          <MobileActions uiLang={uiLang} selected={selected} index={selIndex} count={doc.blocks.length} full={full} onEdit={() => setMtab("edit")} onMove={ops.move} onDuplicate={ops.duplicate} onRemove={ops.remove} onToggleHide={ops.toggleHide} onDeselect={() => setSel(null)} />
        )}

        <MobileNav
          uiLang={uiLang}
          mtab={mtab}
          hasSelection={!!selected}
          onTab={(t) => {
            setMoreOpen(false);
            if (t !== "add") setInsertIdx(null);
            setMtab(t);
          }}
        />
      </div>

      <DragOverlay dropAnimation={null}>
        {activeDef && (
          <div className="drag-chip">
            <Icon name={activeDef.icon} size={16} /> {pick(activeDef.label, uiLang)}
          </div>
        )}
      </DragOverlay>
      <FirstRunTips key={tipsRun} uiLang={uiLang} blocked={phone || tipsOff || helpOpen || checking || publishing || sharing} />
      {helpOpen && (
        <HelpDialog
          uiLang={uiLang}
          onClose={() => setHelpOpen(false)}
          onTipsAgain={() => {
            resetTips();
            setTipsForced(true);
            setHelpOpen(false);
            setTipsRun((n) => n + 1);
          }}
        />
      )}
      {sharing && <SharePanel slug={slug} host={host} name={pick(doc.name, uiLang)} lang={uiLang} onClose={() => setSharing(false)} />}
      {checking && (
        <PublishCheck
          slug={slug}
          uiLang={uiLang}
          doc={doc}
          publishing={publishing}
          live={pub !== null}
          onClose={() => setChecking(false)}
          onPublish={async () => {
            const first = pub === null;
            const ok = await publish(true);
            setChecking(false);
            // Offer the share panel once, when the site first goes live (not after later updates or autosaves).
            if (ok && first) setSharing(true);
          }}
          onShow={(id) => {
            setChecking(false);
            setSel(id);
            setTab("edit");
            setMtab("edit");
            setRw("idle");
            scrollToSection(id, "center", 80);
          }}
          onFix={(text) => {
            setChecking(false);
            openBuild();
            setCpAsk({ n: Date.now(), text });
          }}
        />
      )}
    </DndContext>
    </PhotoPicker.Provider>
  );
}
