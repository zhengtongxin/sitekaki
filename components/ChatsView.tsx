"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";
import UiLangToggle from "@/components/UiLangToggle";
import ThemeToggle from "@/components/ThemeToggle";
import { Clamp, fullDate, LangChip, langAttr, relTime } from "@/components/EnquiriesView";
import { CapNote, SearchField, ShowMoreBar, fill, usePaging } from "@/components/OwnerListTools";
import { matchesText } from "@/lib/leadFilter";
import "@/app/owner.css";

/** listChatLogs in lib/store.ts returns at most this many. */
export const CHATS_CAP = 300;

export type ChatRow = { id: string; question: string; answer: string; answered: boolean; lang: Lang; createdAt: string };

function Entry({ x, lang, now }: { x: ChatRow; lang: Lang; now: string }) {
  return (
    <li id={`ow-chat-${x.id}`} tabIndex={-1} className={`ow-q ${x.answered ? "ok" : "gap"}`}>
      <div className="ow-q-head">
        <p className="ow-q-text" lang={x.lang !== lang ? langAttr(x.lang) : undefined}>{x.question}</p>
        <span className="ow-q-meta">
          <LangChip lang={x.lang} ui={lang} />
          <time dateTime={x.createdAt} title={fullDate(x.createdAt, lang)}>{relTime(x.createdAt, now, lang)}</time>
        </span>
      </div>
      <div className="ow-q-a">
        <span className="ow-q-label">{ui("ownAnswerLabel", lang)}</span>
        {x.answer.trim() ? <Clamp text={x.answer} lang={lang} textLang={x.lang} lines={2} /> : <p className="muted">{ui("ownNoReply", lang)}</p>}
      </div>
    </li>
  );
}

export default function ChatsView({ slug, siteName, lang, logs, now, initialGaps = false }: { slug: string; siteName: string; lang: Lang; logs: ChatRow[]; now: string; initialGaps?: boolean }) {
  const [gapsOnly, setGapsOnly] = useState(initialGaps);
  const [query, setQuery] = useState("");
  const matched = useMemo(() => logs.filter((x) => matchesText(query, x.question, x.answer)), [logs, query]);
  const gaps = matched.filter((x) => !x.answered);
  const done = matched.filter((x) => x.answered);
  const allGaps = logs.filter((x) => !x.answered).length;
  const searching = query.trim() !== "";
  const gapPage = usePaging(gaps, "ow-chat-", query.trim());
  const donePage = usePaging(done, "ow-chat-", query.trim());
  const shownTotal = gapsOnly ? gaps.length : matched.length;
  const editor = `/builder/${encodeURIComponent(slug)}`;

  return (
    <div className="dash ow" lang={lang === "zh" ? "zh-Hans" : "en"}>
      <header className="dash-top ow-top">
        <div>
          <nav className="ow-crumbs" aria-label={ui("ownCrumbs", lang)}>
            <Link href="/"><span aria-hidden="true">← </span>{ui("ownBackDash", lang)}</Link>
            <span aria-hidden="true">/</span>
            <Link href={editor}>{ui("ownBackEditor", lang)}</Link>
          </nav>
          <h1 id="ow-title">{ui("chats", lang)} · {siteName}</h1>
        </div>
        <div className="who">
          <UiLangToggle lang={lang} />
          <ThemeToggle lang={lang} />
        </div>
      </header>
      <main aria-labelledby="ow-title">
      {logs.length === 0 ? (
        <div className="ow-empty">
          <h2>{ui("ownEmptyChatsTitle", lang)}</h2>
          <p>{ui("ownEmptyChatsHint", lang)}</p>
          <Link className="btn" href={editor}>{ui("ownBackEditor", lang)}</Link>
        </div>
      ) : (
        <>
          <p className="muted ow-intro">{ui("chatsIntro", lang)}</p>
          <div className="ow-filter" role="group" aria-label={ui("ownFilter", lang)}>
            <button type="button" className="btn" aria-pressed={!gapsOnly} onClick={() => setGapsOnly(false)}>
              {ui("ownAll", lang)} <span className="count">{logs.length}</span>
            </button>
            <button type="button" className="btn" aria-pressed={gapsOnly} onClick={() => setGapsOnly(true)}>
              {ui("ownUnansweredOnly", lang)} <span className="count">{allGaps}</span>
            </button>
          </div>
          <div className="ow-tools">
            <SearchField lang={lang} value={query} onChange={setQuery} placeholder={ui("ownSearchChatsPh", lang)} />
            <div className="ow-status">
              <p className="muted" role="status" aria-live="polite">{shownTotal === 1 ? ui("ownResultOne", lang) : fill(ui("ownResults", lang), { n: shownTotal })}</p>
              {searching && <button type="button" className="ow-more" onClick={() => setQuery("")}>{ui("ownClear", lang)}</button>}
            </div>
          </div>
          {searching && matched.length === 0 && (
            <div className="ow-empty">
              <h2>{ui("ownNoResultsTitle", lang)}</h2>
              <p>{ui("ownNoResultsHint", lang)}</p>
              <button type="button" className="btn" onClick={() => setQuery("")}>{ui("ownClear", lang)}</button>
            </div>
          )}
          {!(searching && matched.length === 0) && <>
          <section className="ow-group" aria-labelledby="ow-gaps">
            <h2 id="ow-gaps"><span className="pill warn">{ui("unanswered", lang)}</span> {gaps.length}</h2>
            {gaps.length > 0 ? (
              <>
                <p className="ow-hint">{ui("ownGapsHint", lang)} <Link href={editor}>{ui("ownEditNotes", lang)}</Link></p>
                <ul className="ow-list">{gapPage.visible.map((x) => <Entry key={x.id} x={x} lang={lang} now={now} />)}</ul>
                <ShowMoreBar lang={lang} shown={gapPage.visible.length} total={gaps.length} onMore={gapPage.more} />
              </>
            ) : (
              <p className="ow-hint">{searching ? ui("ownNoResultsTitle", lang) : ui("ownNoGaps", lang)}</p>
            )}
          </section>
          {!gapsOnly && (
            <section className="ow-group" aria-labelledby="ow-done">
              <h2 id="ow-done"><span className="pill ok">{ui("answeredOk", lang)}</span> {done.length}</h2>
              {done.length > 0 && <ul className="ow-list">{donePage.visible.map((x) => <Entry key={x.id} x={x} lang={lang} now={now} />)}</ul>}
              <ShowMoreBar lang={lang} shown={donePage.visible.length} total={done.length} onMore={donePage.more} />
            </section>
          )}
          </>}
          <CapNote lang={lang} count={logs.length} cap={CHATS_CAP} />
        </>
      )}
      </main>
    </div>
  );
}
