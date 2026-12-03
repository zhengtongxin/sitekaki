"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const NEW = "new:";
const END = "canvas-end";

// Palette drags only count once the pointer is over the page; reordering uses the nearest section.
const collision: CollisionDetection = (args) => (String(args.active.id).startsWith(NEW) ? pointerWithin(args) : closestCenter(args));

function PaletteItem({ def, uiLang, onAdd }: { def: BlockDef; uiLang: Lang; onAdd: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: NEW + def.type });
  return (
    <button ref={setNodeRef} type="button" className={`pal-item${isDragging ? " dragging" : ""}`} onClick={onAdd} {...listeners} {...attributes}>
      <span className="pal-icon" aria-hidden="true">{def.icon}</span>
      <span>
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
  uiLang: Lang;
  children: React.ReactNode;
  onSelect: () => void;
  onMove: (d: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function BlockFrame({ block, index, count, selected, dropBefore, uiLang, children, onSelect, onMove, onDuplicate, onRemove }: BlockFrameProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const label = pick(BLOCK_MAP[block.type].label, uiLang);
  return (
    <div
      ref={setNodeRef}
      id={`w-${block.id}`}
      className={`blk${selected ? " selected" : ""}${isDragging ? " dragging" : ""}${dropBefore ? " drop-before" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onSelect}
      onPointerDown={listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined}
    >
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
          <span aria-hidden="true">⠿</span> {label}
        </button>
        <button type="button" title={ui("moveUp", uiLang)} aria-label={ui("moveUp", uiLang)} disabled={index === 0} onClick={() => onMove(-1)}>↑</button>
        <button type="button" title={ui("moveDown", uiLang)} aria-label={ui("moveDown", uiLang)} disabled={index === count - 1} onClick={() => onMove(1)}>↓</button>
        <button type="button" title={ui("duplicate", uiLang)} aria-label={ui("duplicate", uiLang)} onClick={onDuplicate}>⧉</button>
        <button type="button" title={ui("remove", uiLang)} aria-label={ui("remove", uiLang)} onClick={onRemove}>✕</button>
      </div>
      <div className="blk-body" inert>
        {children}
      </div>
    </div>
  );
}

function CanvasEnd({ empty, uiLang, active }: { empty: boolean; uiLang: Lang; active: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: END });
  return (
    <div ref={setNodeRef} className={`canvas-end${empty ? " empty" : ""}${isOver && active ? " over" : ""}`}>
      {empty && <p>{ui("emptyCanvas", uiLang)}</p>}
    </div>
  );
}

/** Gives copied list items fresh ids so the copy can be edited independently. */
function cloneBlock(b: Block): Block {
  const data = structuredClone(b.data);
  for (const v of Object.values(data)) if (Array.isArray(v)) v.forEach((it) => it && typeof it === "object" && (it.id = newId()));
  return { id: newId(), type: b.type, data };
}

export default function Builder({ site, uiLang, host }: { site: Site; uiLang: Lang; host: string }) {
  const slug = site.slug;
  const [doc, setDoc] = useState<SiteDoc>(site.draft);
  const [sel, setSel] = useState<string | null>(null);
  const [pv, setPv] = useState<Lang>(uiLang);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [save, setSave] = useState<"saved" | "saving" | "failed">("saved");
  const [pub, setPub] = useState<string | null>(site.published ? JSON.stringify(site.published) : null);
  const [publishing, setPublishing] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const docRef = useRef(doc);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setSave("saving");
    try {
      const res = await fetch(`/api/sites/${slug}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(docRef.current),
      });
      if (!res.ok) throw new Error();
      setSave("saved");
      return true;
    } catch {
      setSave("failed");
      return false;
    }
  }, [slug]);

  // Autosave shortly after the owner stops making changes.
  useEffect(() => {
    docRef.current = doc;
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 700);
  }, [doc, saveNow]);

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

  const insert = (type: BlockType, before: string | null) => {
    const blk = createBlock(type);
    setBlocks((blocks) => {
      const i = before ? blocks.findIndex((b) => b.id === before) : -1;
      const next = [...blocks];
      next.splice(i < 0 ? next.length : i, 0, blk);
      return next;
    });
    setSel(blk.id);
  };

  const onDragEnd = (e: DragEndEvent) => {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    setActiveId(null);
    setOverId(null);
    if (!o) return;
    if (a.startsWith(NEW)) return insert(a.slice(NEW.length) as BlockType, o === END ? null : o);
    if (a === o) return;
    setBlocks((blocks) => {
      const from = blocks.findIndex((b) => b.id === a);
      const to = o === END ? blocks.length - 1 : blocks.findIndex((b) => b.id === o);
      return from < 0 || to < 0 ? blocks : arrayMove(blocks, from, to);
    });
  };

  const publish = async (live: boolean) => {
    setPublishing(true);
    const sent = JSON.stringify(docRef.current);
    if (await saveNow()) {
      const res = await fetch(`/api/sites/${slug}/publish`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ live }),
      }).catch(() => null);
      if (res?.ok) setPub(live ? sent : null);
    }
    setPublishing(false);
  };

  const selected = doc.blocks.find((b) => b.id === sel) ?? null;
  const dirty = pub !== null && pub !== JSON.stringify(doc);
  const ctx = { lang: pv, slug, doc, inert: true };
  const paletteDrag = activeId?.startsWith(NEW) ?? false;
  const activeDef = activeId
    ? paletteDrag
      ? BLOCK_MAP[activeId.slice(NEW.length) as BlockType]
      : BLOCK_MAP[doc.blocks.find((b) => b.id === activeId)?.type ?? "hero"]
    : null;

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
      <div className="bld" lang={uiLang === "zh" ? "zh-Hans" : "en"}>
        <header className="bld-top">
          <Link href="/" className="btn quiet">← {ui("back", uiLang)}</Link>
          <strong className="bld-name">{pick(doc.name, uiLang)}</strong>
          <span className={`save ${save}`} role="status">{ui(save === "failed" ? "saveFailed" : save, uiLang)}</span>
          <span className="spacer" />
          <div className="seg" role="group" aria-label={ui("preview", uiLang)}>
            <button type="button" aria-pressed={pv === "en"} onClick={() => setPv("en")}>{ui("preview", uiLang)}: EN</button>
            <button type="button" aria-pressed={pv === "zh"} onClick={() => setPv("zh")}>中文</button>
          </div>
          <div className="seg" role="group">
            <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>{ui("desktop", uiLang)}</button>
            <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}>{ui("phone", uiLang)}</button>
          </div>
          <UiLangToggle lang={uiLang} />
          <Link href={`/builder/${slug}/enquiries`} className="btn">{ui("enquiries", uiLang)}</Link>
          {pub !== null && host && (
            <a className="btn" href={liveUrl(slug, host, pv)} target="_blank" rel="noopener noreferrer">{ui("viewLive", uiLang)} ↗</a>
          )}
          <button type="button" className="btn primary" disabled={publishing || (pub !== null && !dirty)} onClick={() => publish(true)}>
            {pub === null ? ui("publish", uiLang) : dirty ? ui("publishChanges", uiLang) : ui("published", uiLang)}
          </button>
        </header>

        <aside className="bld-left" aria-label={ui("components", uiLang)}>
          <h2>{ui("components", uiLang)}</h2>
          <p className="hint">{ui("paletteHint", uiLang)}</p>
          {BLOCKS.map((def) => (
            <PaletteItem key={def.type} def={def} uiLang={uiLang} onAdd={() => insert(def.type, null)} />
          ))}
          <button
            type="button"
            className={`pal-item setup${chat.enabled ? " on" : ""}`}
            onClick={() => {
              setSel(null);
              if (!chat.enabled) setChat({ enabled: true });
              setTimeout(() => document.getElementById("chat-settings")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
            }}
          >
            <span className="pal-icon" aria-hidden="true">✦</span>
            <span>
              <strong>{ui("assistant", uiLang)}</strong>
              <small>{ui("assistantBlurb", uiLang)}</small>
            </span>
          </button>
          <h3>{ui("comingSoon", uiLang)}</h3>
          {COMING_SOON.map((c) => (
            <div className="pal-item soon" key={c.label.en}>
              <span className="pal-icon" aria-hidden="true">{c.icon}</span>
              <span>
                <strong>{pick(c.label, uiLang)}</strong>
                <small>{ui("phase", uiLang)} {c.phase}</small>
              </span>
            </div>
          ))}
        </aside>

        <main className="bld-canvas" onClick={() => setSel(null)}>
          <div className={`bld-frame ${device}`} onClick={(e) => e.stopPropagation()}>
            <SiteShell doc={doc} lang={pv}>
              <div inert>
                <SiteHeader ctx={ctx} langHref={() => "#"} />
              </div>
              <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                {doc.blocks.map((b, i) => (
                  <BlockFrame
                    key={b.id}
                    block={b}
                    index={i}
                    count={doc.blocks.length}
                    selected={sel === b.id}
                    dropBefore={paletteDrag && overId === b.id}
                    uiLang={uiLang}
                    onSelect={() => setSel(b.id)}
                    onMove={(d) => setBlocks((blocks) => arrayMove(blocks, i, i + d))}
                    onDuplicate={() => {
                      const copy = cloneBlock(b);
                      setBlocks((blocks) => [...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]);
                      setSel(copy.id);
                    }}
                    onRemove={() => {
                      setBlocks((blocks) => blocks.filter((x) => x.id !== b.id));
                      if (sel === b.id) setSel(null);
                    }}
                  >
                    <RenderBlock block={b} ctx={ctx} index={i} />
                  </BlockFrame>
                ))}
              </SortableContext>
              <CanvasEnd empty={doc.blocks.length === 0} uiLang={uiLang} active={paletteDrag} />
              <SiteFooter ctx={ctx} draftChat />
            </SiteShell>
          </div>
        </main>

        <aside className="bld-right">
          {selected ? (
            <>
              <button type="button" className="btn quiet small" onClick={() => setSel(null)}>← {ui("done", uiLang)}</button>
              <h2>{pick(BLOCK_MAP[selected.type].label, uiLang)}</h2>
              <FieldsEditor
                key={selected.id}
                idPrefix={selected.id}
                fields={BLOCK_MAP[selected.type].fields}
                data={selected.data}
                uiLang={uiLang}
                onChange={(k, v) => setBlocks((blocks) => blocks.map((b) => (b.id === selected.id ? { ...b, data: { ...b.data, [k]: v } } : b)))}
              />
            </>
          ) : (
            <>
              <h2>{ui("siteSettings", uiLang)}</h2>
              <p className="hint">{ui("siteSettingsHint", uiLang)}</p>
              <div className="fields">
                <FieldsEditor
                  idPrefix="site"
                  uiLang={uiLang}
                  fields={[{ key: "name", kind: "text", label: { en: ui("bizName", "en"), zh: ui("bizName", "zh") } }]}
                  data={doc}
                  onChange={(_, v) => setDoc((d) => ({ ...d, name: { en: String(v.en).slice(0, 80), zh: String(v.zh).slice(0, 80) } }))}
                />
                <div className="field colour">
                  <label htmlFor="site-colour">{ui("brandColour", uiLang)}</label>
                  <input id="site-colour" type="color" value={doc.theme.primary} onChange={(e) => setDoc((d) => ({ ...d, theme: { ...d.theme, primary: e.target.value } }))} />
                </div>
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
                <section className="chat-box" id="chat-settings">
                  <h3><span aria-hidden="true">✦</span> {ui("assistant", uiLang)}</h3>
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
                                >✕</button>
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
                      <p className="hint">{ui("tryIt", uiLang)}</p>
                      <Link href={`/builder/${slug}/chats`} className="btn small">{ui("chats", uiLang)}</Link>
                    </>
                  )}
                </section>
                {pub !== null && (
                  <button type="button" className="btn small danger" disabled={publishing} onClick={() => publish(false)}>{ui("unpublish", uiLang)}</button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeDef && (
          <div className="drag-chip">
            <span aria-hidden="true">{activeDef.icon}</span> {pick(activeDef.label, uiLang)}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
