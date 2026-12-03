import "server-only";
import { db } from "./supabase/server";
import { ChatLog, Lead, Site, SiteDoc } from "./types";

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

/** The public copy of a site. Readable by anyone. */
export async function getPublished(slug: string): Promise<SiteDoc | null> {
  const { data } = await (await db()).from("published_sites").select("doc").eq("slug", slug).maybeSingle();
  return (data?.doc as SiteDoc) ?? null;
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

/** Copies the current draft to the public copy, or removes the public copy. */
export async function setPublished(slug: string, live: boolean): Promise<boolean> {
  const client = await db();
  if (!live) {
    const { error } = await client.from("published_sites").delete().eq("slug", slug);
    return !error;
  }
  const { data: site } = await client.from("sites").select("draft").eq("slug", slug).maybeSingle();
  if (!site) return false;
  const { error } = await client
    .from("published_sites")
    .upsert({ slug, doc: site.draft, published_at: new Date().toISOString() });
  return !error;
}

export async function deleteSite(slug: string): Promise<boolean> {
  const { data, error } = await (await db()).from("sites").delete().eq("slug", slug).select("slug");
  return !error && (data?.length ?? 0) > 0;
}

/**
 * With SERVER_TOKEN set, visitors' writes go through database functions that
 * check the token, so only this server can make them and the limits in them
 * (per visitor, per site) cannot be skipped by calling the database directly.
 * Without it the older direct writes are used.
 */
const TOKEN = process.env.SERVER_TOKEN || "";

/** Stores an enquiry. "ip" and "limit" mean a visitor or a site has sent too many. */
export async function addLead(lead: Omit<Lead, "id" | "createdAt">, ip: string): Promise<"ok" | "ip" | "limit" | "failed"> {
  const client = await db();
  if (!TOKEN) return (await client.from("leads").insert(lead)).error ? "failed" : "ok";
  const { data, error } = await client.rpc("guest_add_lead", {
    p_token: TOKEN, p_slug: lead.slug, p_name: lead.name, p_contact: lead.contact, p_message: lead.message, p_lang: lead.lang, p_ip: ip,
  });
  return !error && (data === "ok" || data === "ip" || data === "limit") ? data : "failed";
}

export async function listLeads(slug: string): Promise<Lead[]> {
  const { data } = await (await db())
    .from("leads")
    .select("id, slug, name, contact, message, lang, created_at")
    .eq("slug", slug)
    .order("created_at", { ascending: false })
    .limit(500);
  return (data ?? []).map((x: any) => ({ ...x, createdAt: x.created_at }));
}

export async function countLeads(): Promise<Record<string, number>> {
  const { data } = await (await db()).from("leads").select("slug").limit(5000);
  const out: Record<string, number> = {};
  for (const x of data ?? []) out[x.slug] = (out[x.slug] ?? 0) + 1;
  return out;
}

/** Counts one visitor message. "ip": this visitor is sending too many; "limit": the site's day is used up. */
export async function chatTake(slug: string, ip: string): Promise<"ok" | "ip" | "limit"> {
  const client = await db();
  if (!TOKEN) {
    const { data, error } = await client.rpc("chat_take", { p_slug: slug });
    return !error && data === true ? "ok" : "limit";
  }
  const { data, error } = await client.rpc("guest_chat_take", { p_token: TOKEN, p_slug: slug, p_ip: ip });
  return !error && data === "ok" ? "ok" : data === "ip" ? "ip" : "limit";
}

export async function logChat(row: Omit<ChatLog, "id" | "createdAt"> & { slug: string }): Promise<void> {
  const client = await db();
  if (!TOKEN) await client.from("chat_logs").insert(row);
  else await client.rpc("guest_log_chat", { p_token: TOKEN, p_slug: row.slug, p_question: row.question, p_answer: row.answer, p_answered: row.answered, p_lang: row.lang });
}

/**
 * Counts one AI request by the signed-in owner against their allowance
 * (12 a minute, 200 a day, kept in the database). False when it is used up.
 */
export async function aiTake(): Promise<boolean> {
  const { data, error } = await (await db()).rpc("ai_take");
  return !error && data === true;
}

export async function listChatLogs(slug: string): Promise<ChatLog[]> {
  const { data } = await (await db())
    .from("chat_logs")
    .select("id, question, answer, answered, lang, created_at")
    .eq("slug", slug)
    .order("created_at", { ascending: false })
    .limit(300);
  return (data ?? []).map((x: any) => ({ ...x, createdAt: x.created_at }));
}
