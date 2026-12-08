"use client";

import { memo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { BLOCKS, BlockDef, COMING_SOON } from "@/lib/blocks";
import { BlockType, Lang, pick } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import { NEW } from "./docOps";
import { FULL, MOB } from "./strings";

const PaletteItem = memo(function PaletteItem({ def, uiLang, onAdd, full, phone }: { def: BlockDef; uiLang: Lang; onAdd: (type: BlockType) => void; full: boolean; phone: boolean }) {
  // On phones the palette is a scrolling list: tap to add, no dragging (it would fight with scrolling).
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: NEW + def.type, disabled: full || phone });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`pal-item${isDragging ? " dragging" : ""}`}
      onClick={() => onAdd(def.type)}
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
});

interface PaletteProps {
  uiLang: Lang;
  phone: boolean;
  full: boolean;
  chatOn: boolean;
  /** Phone "insert at position" mode (0-based), or null to add at the end. */
  insertIdx: number | null;
  onCancelInsert: () => void;
  onOpenAi: () => void;
  onAdd: (type: BlockType) => void;
}

/** Left column: the AI assistant card and the section palette (drag or click to add). */
export default memo(function Palette({ uiLang, phone, full, chatOn, insertIdx, onCancelInsert, onOpenAi, onAdd }: PaletteProps) {
  return (
    <aside className="bld-left" aria-label={ui("components", uiLang)}>
      <button type="button" className={`ai-card${chatOn ? " on" : ""}`} onClick={onOpenAi} title={ui("assistant", uiLang)}>
        <span className="ai-card-top">
          <Icon name="spark" size={16} /> <span className="ai-card-label">{ui("assistant", uiLang)}</span>
          <span className="pill-mini">{ui(chatOn ? "aiOn" : "aiOff", uiLang)}</span>
        </span>
        <small>{ui("assistantBlurb", uiLang)}</small>
        <span className="ai-card-link">{ui("assistantOpen", uiLang)} →</span>
      </button>
      <h2>{ui("components", uiLang)}</h2>
      {phone && insertIdx !== null ? (
        <div className="hint" role="status">
          <p>{pick(MOB.insertHint, uiLang)} {insertIdx + 1}{pick(MOB.insertHintEnd, uiLang)}</p>
          <button type="button" className="btn small" onClick={onCancelInsert}>{pick(MOB.insertCancel, uiLang)}</button>
        </div>
      ) : (
        <p className="hint">{phone ? pick(MOB.addHint, uiLang) : ui("paletteHint", uiLang)}</p>
      )}
      {phone && full && <p className="hint" role="status">{pick(FULL, uiLang)}</p>}
      {BLOCKS.map((def) => (
        <PaletteItem key={def.type} def={def} uiLang={uiLang} full={full} phone={phone} onAdd={onAdd} />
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
  );
});
