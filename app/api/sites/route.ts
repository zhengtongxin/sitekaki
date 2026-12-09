import { NextResponse } from "next/server";
import { aiTake, createSite, listSites } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { blankDoc, demoDoc, Draft, moduleDoc, personalDemoDoc, personalDoc } from "@/lib/seed";
import { MODULES } from "@/lib/blocks";
import { isTemplateId, templateDoc } from "@/lib/templates";
import { RESERVED_SLUGS, SLUG_RE, SiteDoc } from "@/lib/types";
import { draftSite } from "@/lib/ai";
import { allow, sameOrigin } from "@/lib/rateLimit";

export const maxDuration = 90;

const MAX_SITES = 10;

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
  if (body?.template === "demo") doc = body?.kind === "personal" ? personalDemoDoc(name) : demoDoc(name);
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
  return NextResponse.json({ slug, ai }, { status: 201 });
}
