"use client";

import { BLOCK_MAP } from "@/lib/blocks";
import { Block, Lang, pick } from "@/lib/types";
import { ui } from "@/lib/ui";
import Icon from "@/components/Icon";
import { FULL, HIDE, MOB, MTab, MTABS } from "./strings";
import { sectionHide } from "./useSectionOps";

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

interface ActionsProps {
  uiLang: Lang;
  selected: Block;
  index: number;
  count: number;
  full: boolean;
  onEdit: () => void;
  onMove: (index: number, d: number) => void;
  onDuplicate: (index: number) => void;
  onRemove: (index: number) => void;
  onDeselect: () => void;
}

/** Phone: the floating action row for the selected section (replaces the desktop hover toolbar). */
export function MobileActions({ uiLang, selected, index: i, count, full, onEdit, onMove, onDuplicate, onRemove, onDeselect }: ActionsProps) {
  const label = pick(BLOCK_MAP[selected.type].label, uiLang);
  return (
    <div className="m-acts" role="group" aria-label={`${label}: ${pick(MOB.actions, uiLang)}`}>
      <button type="button" className="m-acts-edit" onClick={onEdit}>
        <MobIcon name="edit" size={18} /> <span>{pick(MOB.edit, uiLang)}</span>
      </button>
      <button type="button" aria-label={ui("moveUp", uiLang)} title={ui("moveUp", uiLang)} disabled={i <= 0} onClick={() => onMove(i, -1)}><Icon name="up" size={18} /></button>
      <button type="button" aria-label={ui("moveDown", uiLang)} title={ui("moveDown", uiLang)} disabled={i >= count - 1} onClick={() => onMove(i, 1)}><Icon name="down" size={18} /></button>
      <button type="button" aria-label={full ? `${ui("duplicate", uiLang)}: ${pick(FULL, uiLang)}` : ui("duplicate", uiLang)} title={full ? pick(FULL, uiLang) : ui("duplicate", uiLang)} disabled={full} onClick={() => onDuplicate(i)}><Icon name="copy" size={18} /></button>
      <button type="button" className="m-acts-hide" aria-label={pick(selected.hidden ? HIDE.show : HIDE.hide, uiLang)} title={pick(selected.hidden ? HIDE.show : HIDE.hide, uiLang)} onClick={() => sectionHide.toggle?.(selected.id)}><Icon name={selected.hidden ? "eye" : "eyeOff"} size={18} /></button>
      <button type="button" className="m-acts-del" aria-label={ui("remove", uiLang)} title={ui("remove", uiLang)} onClick={() => onRemove(i)}><MobIcon name="trash" size={18} /></button>
      <button type="button" aria-label={pick(MOB.deselect, uiLang)} title={pick(MOB.deselect, uiLang)} onClick={() => {
          onDeselect();
          // The row closes; keep focus on the section it belonged to.
          setTimeout(() => document.querySelector<HTMLElement>(`#w-${CSS.escape(selected.id)} .blk-pick`)?.focus({ preventScroll: true }), 0);
        }}><Icon name="close" size={18} /></button>
    </div>
  );
}

/** Phone navigation: always rendered so the first paint already has it; hidden by CSS on wider screens. */
export function MobileNav({ uiLang, mtab, hasSelection, onTab }: { uiLang: Lang; mtab: MTab; hasSelection: boolean; onTab: (t: MTab) => void }) {
  return (
    <nav className="m-nav" aria-label={pick(MOB.nav, uiLang)}>
      {MTABS.map((t) => (
        <button key={t} type="button" aria-current={mtab === t ? "page" : undefined} onClick={() => onTab(t)}>
          <MobIcon name={t} />
          <span>{pick(MOB[t], uiLang)}</span>
          {t === "edit" && hasSelection && <span className="m-nav-dot" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}
