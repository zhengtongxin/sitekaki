import { NextResponse } from "next/server";
import { aiTake, createSite, getSite, listSites, purgeSiteImages } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { blankDoc, demoDoc, Draft, moduleDoc, personalDemoDoc, personalDoc } from "@/lib/seed";
import { MODULES } from "@/lib/blocks";
import { isTemplateId, templateDoc } from "@/lib/templates";
import { newId, RESERVED_SLUGS, SLUG_RE, SiteDoc } from "@/lib/types";
import { parseDoc } from "@/lib/validate";
import { usedImagePaths } from "@/lib/images";
import { draftSite } from "@/lib/ai";
import { allow, sameOrigin } from "@/lib/rateLimit";

export const maxDuration = 90;

const MAX_SITES = 10;

/** Gives every block, list item and chat note a fresh id (and fixes `#b-<id>` links to blocks), so the copy shares nothing with the source. */
function freshIds(doc: SiteDoc): SiteDoc {
  const map = new Map<string, string>();
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === "id" && typeof x === "string" ? (map.get(x) ?? map.set(x, newId()).get(x)) : walk(x)]));
    }
    return v;
  };
  const out = walk(doc) as SiteDoc;
  let text = JSON.stringify(out);
  for (const [from, to] of map) text = text.split(`#b-${from}`).join(`#b-${to}`);
  return JSON.parse(text) as SiteDoc;
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const slug = String(body?.slug ?? "").trim().toLowerCase();
  if (!name) return NextResponse.json({ error: "name" }, { status: 400 });
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.includes(slug)) return NextResponse.json({ error: "slug" }, { status: 400 });
  if ((await listSites()).length >= MAX_SITES) return NextResponse.json({ error: "limit" }, { status: 400 });
  let doc: SiteDoc;
  let ai: boolean | undefined;
  let photos: boolean | undefined;
  if (typeof body?.copyOf === "string") {
    // Duplicate: the source must be the caller's own (getSite is RLS-scoped), so unknown and foreign look the same.
    const src = await getSite(body.copyOf);
    const parsed = src ? parseDoc(src.draft) : null;
    if (!src || !parsed) return NextResponse.json({ error: "source" }, { status: 404 });
    const same = parsed.name.en === parsed.name.zh;
    // Draft only, never published. Uploaded photos are referenced by URL and stay in the SOURCE site's storage folder:
    // the copy keeps working because the bucket is public, but deleting the source site removes those files.
    // Nothing is stripped; `photos: true` lets the UI warn.
    doc = freshIds({ ...parsed, name: same ? { en: name, zh: name } : { en: name, zh: parsed.name.zh }, demo: false });
    photos = usedImagePaths(doc).size > 0;
  } else if (body?.template === "demo") doc = body?.kind === "personal" ? personalDemoDoc(name) : demoDoc(name);
  else if (body?.template === "blank") doc = blankDoc(name);
  // Industry starter templates; an unknown id falls through to the usual paths below.
  else if (isTemplateId(body?.template)) doc = templateDoc(body.template, name);
  else if (body?.kind === "personal") doc = personalDoc(name);
  else {
    const known = MODULES.map((m) => m.key);
    const picked = Array.isArray(body?.modules) ? body.modules.filter((k: unknown) => known.includes(String(k))) : null;
    const modules: string[] = picked ?? MODULES.filter((m) => m.on).map((m) => m.key);
    // With a description, the AI writes the wording; if that fails the owner still gets the components.
    const about = String(body?.about ?? "").trim().slice(0, 2000);
    let draft: Draft | undefined;
    if (about.length >= 20) {
      ai = false;
      if (allow(`draft:${user.id}`, 4) && (await aiTake())) {
        try {
          draft = await draftSite(name, about);
          ai = true;
        } catch (e) {
          console.error("ai draft failed", e instanceof Error ? e.message : e);
        }
      }
    }
    doc = moduleDoc(name, modules, draft);
  }
  const result = await createSite(slug, doc);
  if (result === "taken") return NextResponse.json({ error: "taken" }, { status: 409 });
  if (result === "error") return NextResponse.json({ error: "failed" }, { status: 500 });
  // Slug reuse: photo cleanup on delete is best effort, so `<slug>/` may still hold an earlier
  // site's files. Now that the caller owns the row, the storage policies let them clear what none
  // of their sites (this new one included, e.g. a copy) references. Never fails the create.
  try {
    await purgeSiteImages(slug);
  } catch (e) {
    console.error("site images cleanup failed", e instanceof Error ? e.message : e);
  }
  return NextResponse.json({ slug, ai, ...(photos ? { photos } : {}) }, { status: 201 });
}
