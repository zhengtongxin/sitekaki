"use client";

import { Fragment, memo, RefObject, useMemo } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BLOCK_MAP } from "@/lib/blocks";
import { Block, BlockType, Lang, pick, SiteDoc } from "@/lib/types";
import { ui } from "@/lib/ui";
import { RenderBlock, SiteFooter, SiteHeader, SiteShell } from "@/components/site/Blocks";
import Icon from "@/components/Icon";
import { EmptyStart, InsertPoint } from "./InsertMenu";
import type { FrameHandlers } from "./InlineText";
import { END, NEW, sectionCtxKey } from "./docOps";
import { FULL, HIDE } from "./strings";
import { useStable } from "./useStable";
import { useReducedMotion } from "./useBuilderLayout";

/** Stable callbacks for the canvas (see useStableCallbacks): identity never changes, so sections can be memoized. */
export interface CanvasActions {
  select: (id: string) => void;
  move: (index: number, d: number) => void;
  duplicate: (index: number) => void;
  remove: (index: number) => void;
  /** Hides a section from visitors, or shows it again. */
  toggleHide: (id: string) => void;
  insertAt: (type: BlockType, index: number) => string | null;
  /** Phone: a "+" opens the Add tab in "insert at position N" mode. */
  insertPhone: (index: number) => void;
  /** Latest inline-edit handlers for a section, or undefined while inline editing is off. Event handlers only. */
  inline: (id: string, type: BlockType, selected: boolean) => FrameHandlers | undefined;
  deselect: () => void;
  emptyHero: () => void;
  emptyLayout: () => void;
  emptyAi: () => void;
}

type Ctx = { lang: Lang; slug: string; doc: SiteDoc; inert: boolean };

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
  actions: CanvasActions;
  /** Phone layout: no drag reordering and no hover toolbar (the floating action row replaces it). */
  phone: boolean;
  /** A text in this section is being edited in place: the body is live and dragging is off. */
  editing?: boolean;
}

function BlockFrame({ block, index, count, selected, dropBefore, scale, full, uiLang, children, actions, phone, editing }: BlockFrameProps) {
  const reduced = useReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id, disabled: phone || editing, transition: reduced ? null : undefined });
  const label = pick(BLOCK_MAP[block.type].label, uiLang);
  const { id, type } = block;
  // Inline text editing (hover, double-click, Enter); a no-op on the phone layout and while it is off.
  const ie = useMemo(() => {
    const h = () => actions.inline(id, type, selected);
    return {
      onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => h()?.onPointerMove(e),
      onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => h()?.onPointerLeave(e),
      onDoubleClick: (e: React.MouseEvent<HTMLDivElement>) => h()?.onDoubleClick(e),
      onClick: (e: React.MouseEvent<HTMLDivElement>) => h()?.onClick(e),
      onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => h()?.onKeyDown(e),
    };
  }, [actions, id, type, selected]);
  const onSelect = () => actions.select(id);
  const hidden = !!block.hidden;
  // Screen readers hear the hidden state with the section's name; sighted owners see the striped overlay and tag.
  const name = hidden ? `${label} (${pick(HIDE.badge, uiLang)})` : label;
  return (
    <div
      ref={setNodeRef}
      id={`w-${block.id}`}
      className={`blk${hidden ? " blk-hidden" : ""}${selected ? " selected" : ""}${isDragging ? " dragging" : ""}${dropBefore ? " drop-before" : ""}`}
      style={{ transform: CSS.Translate.toString(transform && scale !== 1 ? { ...transform, x: transform.x / scale, y: transform.y / scale } : transform), transition }}
      onClick={(e) => {
        ie.onClick(e);
        onSelect();
      }}
      onDoubleClick={ie.onDoubleClick}
      onPointerMove={ie.onPointerMove}
      onPointerLeave={ie.onPointerLeave}
      {...(phone ? {} : { role: "group", tabIndex: -1, "aria-label": name, onKeyDown: ie.onKeyDown })}
      onPointerDown={phone ? undefined : (listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined)}
    >
      {phone && (
        // Phone: a transparent button over the section selects it (the frame's click handler does the work).
        // The section itself is not the button, so its rendered text does not become the button's label.
        <button type="button" className="blk-pick" aria-label={name} aria-pressed={selected} />
      )}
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
        <button type="button" title={ui("moveUp", uiLang)} aria-label={ui("moveUp", uiLang)} disabled={index === 0} onClick={() => actions.move(index, -1)}><Icon name="up" size={14} /></button>
        <button type="button" title={ui("moveDown", uiLang)} aria-label={ui("moveDown", uiLang)} disabled={index === count - 1} onClick={() => actions.move(index, 1)}><Icon name="down" size={14} /></button>
        <button type="button" title={full ? pick(FULL, uiLang) : ui("duplicate", uiLang)} aria-label={full ? `${ui("duplicate", uiLang)}: ${pick(FULL, uiLang)}` : ui("duplicate", uiLang)} disabled={full} onClick={() => actions.duplicate(index)}><Icon name="copy" size={14} /></button>
        <button type="button" className="blk-hide" title={pick(hidden ? HIDE.show : HIDE.hide, uiLang)} aria-label={pick(hidden ? HIDE.show : HIDE.hide, uiLang)} onClick={() => actions.toggleHide(id)}><Icon name={hidden ? "eye" : "eyeOff"} size={14} /></button>
        <button type="button" title={ui("remove", uiLang)} aria-label={ui("remove", uiLang)} onClick={() => actions.remove(index)}><Icon name="close" size={14} /></button>
      </div>
      )}
      {hidden && (
        <span className="blk-hidden-tag" aria-hidden="true"><Icon name="eyeOff" size={14} /> {pick(HIDE.badge, uiLang)}</span>
      )}
      {/* While editing, links and buttons in the body still do nothing. */}
      <div className="blk-body" inert={!editing} onClickCapture={editing ? (e) => e.preventDefault() : undefined}>
        {children}
      </div>
    </div>
  );
}

interface SectionProps extends Omit<BlockFrameProps, "children"> {
  /** Label of the section before this one (for the insert point's name). */
  after?: string;
  ctx: Ctx;
}

/**
 * One section of the preview: its insert point, frame and rendered block. Memoized: with stable `actions`
 * and `ctx`, editing one section re-renders only that one.
 */
const CanvasSection = memo(function CanvasSection({ after, ctx, ...frame }: SectionProps) {
  const { index, uiLang, full, phone, actions, block } = frame;
  return (
    <Fragment>
      <InsertPoint index={index} after={after} uiLang={uiLang} full={full} fullMsg={pick(FULL, uiLang)} phone={phone} onInsert={actions.insertAt} onPhone={actions.insertPhone} />
      <BlockFrame {...frame}>
        <RenderBlock block={block} ctx={ctx} index={index} />
      </BlockFrame>
    </Fragment>
  );
});

function CanvasEnd({ empty, uiLang, active, children }: { empty: boolean; uiLang: Lang; active: boolean; children?: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: END });
  return (
    <div ref={setNodeRef} className={`canvas-end${empty ? " empty" : ""}${isOver && active ? " over" : ""}`}>
      {empty && (children ?? <p>{ui("emptyCanvas", uiLang)}</p>)}
    </div>
  );
}

export interface CanvasProps {
  doc: SiteDoc;
  /** Preview language. */
  pv: Lang;
  slug: string;
  uiLang: Lang;
  sel: string | null;
  device: "desktop" | "phone";
  phone: boolean;
  full: boolean;
  activeId: string | null;
  overId: string | null;
  editingId: string | null;
  preview: { stageRef: RefObject<HTMLDivElement | null>; frameRef: RefObject<HTMLDivElement | null>; fit: { avail: number; h: number }; scaled: boolean; vw: number; scale: number };
  actions: CanvasActions;
}

/** The middle column: the live preview of the page with section frames, insert points and drop zones. */
export default function Canvas({ doc, pv, slug, uiLang, sel, device, phone, full, activeId, overId, editingId, preview, actions }: CanvasProps) {
  const { stageRef, frameRef, fit, scaled, vw, scale } = preview;
  const paletteDrag = activeId?.startsWith(NEW) ?? false;
  const ctx = { lang: pv, slug, doc, inert: true };
  // Sections see a ctx that only changes when something they render besides their own block changes.
  const sectionCtx = useStable(ctx, sectionCtxKey(doc, pv, slug));
  const ids = doc.blocks.map((b) => b.id);
  const items = useStable(ids, ids.join(" "));
  const labelOf = (b: Block | undefined) => (b ? pick(BLOCK_MAP[b.type].label, uiLang) : "");
  return (
    <main className="bld-canvas" id="bld-canvas" aria-label={ui("preview", uiLang)} tabIndex={-1} onClick={actions.deselect}>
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
          <SortableContext items={items} strategy={verticalListSortingStrategy}>
            {doc.blocks.map((b, i) => (
              <CanvasSection
                key={b.id}
                block={b}
                index={i}
                count={doc.blocks.length}
                after={i > 0 ? labelOf(doc.blocks[i - 1]) : undefined}
                selected={sel === b.id}
                dropBefore={paletteDrag && overId === b.id}
                scale={scale}
                full={full}
                uiLang={uiLang}
                phone={phone}
                editing={editingId === b.id}
                ctx={sectionCtx}
                actions={actions}
              />
            ))}
            {doc.blocks.length > 0 && (
              <InsertPoint
                index={doc.blocks.length}
                after={labelOf(doc.blocks[doc.blocks.length - 1])}
                uiLang={uiLang}
                full={full}
                fullMsg={pick(FULL, uiLang)}
                phone={phone}
                onInsert={actions.insertAt}
                onPhone={actions.insertPhone}
              />
            )}
          </SortableContext>
          <CanvasEnd empty={doc.blocks.length === 0} uiLang={uiLang} active={paletteDrag}>
            <EmptyStart uiLang={uiLang} phone={phone} onHero={actions.emptyHero} onLayout={actions.emptyLayout} onAi={actions.emptyAi} />
          </CanvasEnd>
          <SiteFooter ctx={ctx} draftChat />
        </SiteShell>
      </div>
      </div>
      </div>
    </main>
  );
}
