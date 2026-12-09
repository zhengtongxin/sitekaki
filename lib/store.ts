import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { anonDb, db } from "./supabase/server";
import { IMAGE_BUCKET, purgeUnusedImages, usedImagePaths } from "./images";
import { ChatLog, Lead, Site, SiteDoc } from "./types";
import { parseDoc } from "./validate";

/**
 * All database access. Three tables (see supabase/migrations):
 *   sites            the owner's working copy, visible only to the owner
 *   published_sites  the copy the public sees, written on Publish
 *   leads            enquiry form messages, readable only by the site owner
 *   chat_logs        questions asked of the AI assistant, readable only by the owner
 * Access rules are enforced by the database, not by this file.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
const SITE_COLS = "slug, draft, created_at, updated_at, published_sites(doc, published_at)";

function toSite(row: any): Site {
  const pub = Array.isArray(row.published_sites) ? row.published_sites[0] : row.published_sites;
  return {
    slug: row.slug,
    draft: row.draft,
    published: pub?.doc ?? null,
    publishedAt: pub?.published_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Sites owned by the signed-in user. */
export async function listSites(): Promise<Site[]> {
  const { data, error } = await (await db()).from("sites").select(SITE_COLS).order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toSite);
}

/** One of the signed-in user's sites, or null if it is not theirs. */
export async function getSite(slug: string): Promise<Site | null> {
  const { data, error } = await (await db()).from("sites").select(SITE_COLS).eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toSite(data) : null;
}

/** Cache tag for a site's public copy; invalidated on publish, unpublish and delete. */
export function publishedTag(slug: string): string {
  return `site:${slug}`;
}

/**
 * Drops the cached public copy so the next visit reads the database.
 * Never fails the write that triggered it.
 */
function forgetPublished(slug: string): void {
  try {
    revalidateTag(publishedTag(slug), { expire: 0 });
  } catch (e) {
    console.error("revalidate failed", e instanceof Error ? e.message : e);
  }
}

/**
 * The public copy of a site. Readable by anyone. Read anonymously (no cookies)
 * and cached for 60s per slug; throws on a database error, so a blip is
 * never mistaken for "not published" (and an error is never cached).
 */
export async function getPublished(slug: string): Promise<SiteDoc | null> {
  const raw = await unstable_cache(
    async (): Promise<unknown> => {
      const { data, error } = await anonDb().from("published_sites").select("doc").eq("slug", slug).maybeSingle();
      if (error) throw new Error(error.message);
      return data?.doc ?? null;
    },
    ["published", slug],
    { tags: [publishedTag(slug)], revalidate: 60 },
  )();
  return raw ? parseDoc(raw) : null;
}

export async function createSite(slug: string, doc: SiteDoc): Promise<"ok" | "taken" | "error"> {
  const { error } = await (await db()).from("sites").insert({ slug, draft: doc });
  if (!error) return "ok";
  return error.code === "23505" ? "taken" : "error";
}

export async function saveDraft(slug: string, doc: SiteDoc): Promise<boolean> {
  const { data, error } = await (await db())
    .from("sites")
    .update({ draft: doc, updated_at: new Date().toISOString() })
    .eq("slug", slug)
    .select("slug");
  return !error && (data?.length ?? 0) > 0;
}

/**
 * Copies the current draft to the public copy, or removes the public copy.
 * The draft is validated and cleaned again on the way out, so the public copy
 * never holds anything the builder's save step would have refused.
 * "invalid" means the draft no longer passes that check.
 */
export async function setPublished(slug: string, live: boolean): Promise<"ok" | "invalid" | "failed"> {
  const client = await db();
  if (!live) {
    const { error } = await client.from("published_sites").delete().eq("slug", slug);
    if (error) return "failed";
    forgetPublished(slug);
    return "ok";
  }
  const { data: site, error: readError } = await client.from("sites").select("draft").eq("slug", slug).maybeSingle();
  if (readError) console.error("publish: draft read failed", slug, readError.message);
  if (!site) return "failed";
  const doc = parseDoc(site.draft);
  if (!doc) return "invalid";
  const { error } = await client
    .from("published_sites")
    .upsert({ slug, doc, published_at: new Date().toISOString() });
  if (error) return "failed";
  forgetPublished(slug);
  return "ok";
}

/** The draft and published docs of every site the signed-in owner has (row-level security scopes it). Throws on a database error. */
export async function listOwnerDocs(): Promise<{ slug: string; draft: unknown; published: unknown }[]> {
  const { data, error } = await (await db()).from("sites").select("slug, draft, published_sites(doc)");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: any) => {
    const pub = Array.isArray(row.published_sites) ? row.published_sites[0] : row.published_sites;
    return { slug: row.slug, draft: row.draft, published: pub?.doc ?? null };
  });
}

/**
 * Removes the photos in `<slug>/` that none of the owner's sites (draft or
 * published) references; `except` leaves one site out of that check (the one
 * being deleted). A photo another site still shows, e.g. after "Duplicate
 * site" copied its URL, stays in place. Best effort: never throws. If the
 * owner's sites cannot be read, nothing is removed.
 */
export async function purgeSiteImages(slug: string, { except }: { except?: string } = {}): Promise<void> {
  let keep: Set<string>;
  try {
    keep = usedImagePaths((await listOwnerDocs()).filter((s) => s.slug !== except).map((s) => [s.draft, s.published]));
  } catch (e) {
    console.error("site images cleanup skipped: could not read the owner's sites", e instanceof Error ? e.message : e);
    return;
  }
  try {
    const { kept } = await purgeUnusedImages((await db()).storage.from(IMAGE_BUCKET), slug, keep);
    if (kept > 0) console.warn("site images cleanup kept photos another site still uses", slug, kept);
  } catch (e) {
    console.error("site images cleanup failed", e instanceof Error ? e.message : e);
  }
}

/**
 * Deletes a site and, first, its uploaded photos (those no other site of the
 * owner references).
 *
 * Order matters: the storage policies only allow list/remove for a folder whose
 * `sites` row still exists and belongs to the caller, so the photos must go
 * BEFORE the row. The existing select (under row-level security) confirms the
 * site is the caller's. Trade-off, accepted: if the row delete then fails, the
 * photos are already gone. Photo cleanup is best effort and never blocks or
 * fails the delete (failures are logged; a missing bucket is skipped silently).
 * Anything left behind is cleared when the slug is next used (see POST /api/sites).
 */
export async function deleteSite(slug: string): Promise<boolean> {
  const client = await db();
  const { data: own, error: findErr } = await client.from("sites").select("slug").eq("slug", slug).maybeSingle();
  if (findErr || !own) return false;
  await purgeSiteImages(slug, { except: slug });
  const { data, error } = await client.from("sites").delete().eq("slug", slug).select("slug");
  const ok = !error && (data?.length ?? 0) > 0;
  if (ok) forgetPublished(slug);
  return ok;
}

/**
 * With SERVER_TOKEN set, visitors' writes go through database functions that
 * check the token, so only this server can make them and the limits in them
 * (per visitor, per site) cannot be skipped by calling the database directly.
 * Without it the older direct writes are used, but only outside production:
 * in production a missing token fails closed instead of silently dropping the
 * limits.
 */
const TOKEN = process.env.SERVER_TOKEN || "";
const OPEN = !TOKEN && process.env.NODE_ENV === "production";
if (TOKEN && TOKEN.length < 32) {
  console.error("SERVER_TOKEN is set but shorter than 32 characters: visitor writes will be denied");
}
/** Logs a failed or denied token RPC. Never includes the token. */
function rpcProblem(fn: string, error: { message?: string } | null, data: unknown): void {
  if (error) console.error(`${fn} failed`, error.message);
  else if (data === "denied") console.error(`${fn} denied: check SERVER_TOKEN (must match the database and be at least 32 characters)`);
}
function tokenMissing(): true {
  console.error("SERVER_TOKEN is not set: refusing visitor writes in production");
  return true;
}

/** Stores an enquiry. "ip" and "limit" mean a visitor or a site has sent too many. */
export async function addLead(lead: Omit<Lead, "id" | "createdAt">, ip: string): Promise<"ok" | "ip" | "limit" | "failed"> {
  if (OPEN && tokenMissing()) return "failed";
  const client = await db();
  if (!TOKEN) return (await client.from("leads").insert(lead)).error ? "failed" : "ok";
  const { data, error } = await client.rpc("guest_add_lead", {
    p_token: TOKEN, p_slug: lead.slug, p_name: lead.name, p_contact: lead.contact, p_message: lead.message, p_lang: lead.lang, p_ip: ip,
  });
  rpcProblem("guest_add_lead", error, data);
  return !error && (data === "ok" || data === "ip" || data === "limit") ? data : "failed";
}

/** Throws on a database error, so the owner never sees an empty inbox by mistake. */
export async function listLeads(slug: string): Promise<Lead[]> {
  const { data, error } = await (await db())
    .from("leads")
    .select("id, slug, name, contact, message, lang, created_at")
    .eq("slug", slug)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []).map((x: any) => ({ ...x, createdAt: x.created_at }));
}

/** Enquiry totals for the given sites. Counted by the database; no rows are fetched. */
export async function countLeads(slugs: string[]): Promise<Record<string, number>> {
  const client = await db();
  const counts = await Promise.all(
    slugs.map(async (slug) => {
      const { count, error } = await client.from("leads").select("id", { count: "exact", head: true }).eq("slug", slug);
      if (error) console.error("lead count failed", slug, error.message);
      return [slug, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts);
}

/** Deletes one enquiry (e.g. a data-protection request). RLS limits it to the site's owner. */
export async function deleteLead(slug: string, id: string): Promise<boolean> {
  const { data, error } = await (await db()).from("leads").delete().eq("slug", slug).eq("id", id).select("id");
  if (error) console.error("lead delete failed", slug, error.message);
  return !error && (data?.length ?? 0) > 0;
}

/** Counts one visitor message. "ip": this visitor is sending too many; "limit": the site's day is used up. */
export async function chatTake(slug: string, ip: string): Promise<"ok" | "ip" | "limit"> {
  if (OPEN && tokenMissing()) return "limit";
  const client = await db();
  if (!TOKEN) {
    const { data, error } = await client.rpc("chat_take", { p_slug: slug });
    return !error && data === true ? "ok" : "limit";
  }
  const { data, error } = await client.rpc("guest_chat_take", { p_token: TOKEN, p_slug: slug, p_ip: ip });
  rpcProblem("guest_chat_take", error, data);
  return !error && data === "ok" ? "ok" : data === "ip" ? "ip" : "limit";
}

export async function logChat(row: Omit<ChatLog, "id" | "createdAt"> & { slug: string }): Promise<void> {
  if (OPEN && tokenMissing()) return;
  const client = await db();
  if (!TOKEN) await client.from("chat_logs").insert(row);
  else {
    const { data, error } = await client.rpc("guest_log_chat", { p_token: TOKEN, p_slug: row.slug, p_question: row.question, p_answer: row.answer, p_answered: row.answered, p_lang: row.lang });
    rpcProblem("guest_log_chat", error, data);
  }
}

/**
 * Counts one AI request by the signed-in owner against their allowance
 * (12 a minute, 200 a day, kept in the database). False when it is used up.
 */
export async function aiTake(): Promise<boolean> {
  const { data, error } = await (await db()).rpc("ai_take");
  return !error && data === true;
}

/** Throws on a database error. */
export async function listChatLogs(slug: string): Promise<ChatLog[]> {
  const { data, error } = await (await db())
    .from("chat_logs")
    .select("id, question, answer, answered, lang, created_at")
    .eq("slug", slug)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  return (data ?? []).map((x: any) => ({ ...x, createdAt: x.created_at }));
}

/**
 * Slugs of every public, non-demo site, for the sitemap. Demo docs are left
 * out (doc.demo missing or anything but true). Newest first, at most 5000.
 * Read anonymously, so it needs no request cookies.
 */
export async function listPublishedSlugs(): Promise<{ slug: string; publishedAt: string }[]> {
  const { data, error } = await anonDb()
    .from("published_sites")
    .select("slug, published_at")
    .or("doc->>demo.is.null,doc->>demo.neq.true")
    .order("published_at", { ascending: false })
    .limit(5000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((x: any) => ({ slug: x.slug, publishedAt: x.published_at }));
}
