import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/store", () => ({
  aiTake: vi.fn(async () => false),
  createSite: vi.fn(async () => "ok"),
  listSites: vi.fn(async () => []),
  saveDraft: vi.fn(async () => true),
  deleteSite: vi.fn(async () => true),
  getSite: vi.fn(async () => ({ slug: "shop" })),
  setPublished: vi.fn(async () => "ok"),
  addLead: vi.fn(async () => "ok"),
}));
vi.mock("@/lib/supabase/server", () => ({ currentUser: vi.fn(async () => ({ id: "u1" })) }));
vi.mock("@/lib/ai", () => ({ draftSite: vi.fn() }));

import * as store from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { POST as createPOST } from "@/app/api/sites/route";
import { DELETE as siteDELETE, PUT as sitePUT } from "@/app/api/sites/[slug]/route";
import { POST as publishPOST } from "@/app/api/sites/[slug]/publish/route";
import { POST as leadPOST } from "@/app/api/sites/[slug]/leads/route";

const HOST = "sitekaki.test";
let ipN = 0;
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://${HOST}/api`, {
    method,
    headers: {
      origin: `https://${HOST}`,
      host: HOST,
      "content-type": "application/json",
      "x-real-ip": `10.0.0.${++ipN}`,
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const foreign = { origin: "https://evil.test" };
const ctx = (slug = "shop") => ({ params: Promise.resolve({ slug }) });
const goodDoc = {
  name: { en: "Shop", zh: "店" },
  theme: { primary: "#112233", dark: false },
  blocks: [{ id: "a1", type: "hero", data: { title: { en: "Hi", zh: "你好" } } }],
};
const signedOut = () => vi.mocked(currentUser).mockResolvedValueOnce(null as never);

beforeEach(() => vi.clearAllMocks());

describe("owner routes: auth", () => {
  it("401 when signed out", async () => {
    signedOut();
    expect((await createPOST(req("POST", { name: "A", slug: "abc" }))).status).toBe(401);
    signedOut();
    expect((await sitePUT(req("PUT", goodDoc), ctx())).status).toBe(401);
    signedOut();
    expect((await siteDELETE(req("DELETE"), ctx())).status).toBe(401);
    signedOut();
    expect((await publishPOST(req("POST", {}), ctx())).status).toBe(401);
  });
});

describe("owner routes: same-origin guard", () => {
  it("403 for a foreign Origin, before touching auth or the store", async () => {
    const res = [
      await createPOST(req("POST", { name: "A", slug: "abc" }, foreign)),
      await sitePUT(req("PUT", goodDoc, foreign), ctx()),
      await siteDELETE(req("DELETE", undefined, foreign), ctx()),
      await publishPOST(req("POST", {}, foreign), ctx()),
    ];
    expect(res.map((r) => r.status)).toEqual([403, 403, 403, 403]);
    expect(currentUser).not.toHaveBeenCalled();
    expect(store.saveDraft).not.toHaveBeenCalled();
    expect(store.deleteSite).not.toHaveBeenCalled();
    expect(store.setPublished).not.toHaveBeenCalled();
    expect(store.createSite).not.toHaveBeenCalled();
  });
  it("403 when Origin is missing or the request is cross-site", async () => {
    const noOrigin = new Request(`https://${HOST}/api`, { method: "DELETE", headers: { host: HOST } });
    expect((await siteDELETE(noOrigin, ctx())).status).toBe(403);
    expect((await siteDELETE(req("DELETE", undefined, { "sec-fetch-site": "cross-site" }), ctx())).status).toBe(403);
  });
});

describe("PUT /api/sites/[slug]", () => {
  it("400 for an invalid doc", async () => {
    const res = await sitePUT(req("PUT", { nope: true }), ctx());
    expect(res.status).toBe(400);
    expect(store.saveDraft).not.toHaveBeenCalled();
  });
  it("200 for a valid doc", async () => {
    expect((await sitePUT(req("PUT", goodDoc), ctx())).status).toBe(200);
    expect(store.saveDraft).toHaveBeenCalledWith("shop", expect.any(Object));
  });
});

describe("POST /api/sites/[slug]/publish", () => {
  it("422 when the store says the doc is invalid", async () => {
    vi.mocked(store.setPublished).mockResolvedValueOnce("invalid");
    const res = await publishPOST(req("POST", { live: true }), ctx());
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "invalid" });
  });
  it("200 when published", async () => {
    expect((await publishPOST(req("POST", { live: true }), ctx())).status).toBe(200);
  });
});

describe("POST /api/sites", () => {
  it("400 for a reserved slug", async () => {
    const res = await createPOST(req("POST", { name: "Shop", slug: "admin", template: "blank" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "slug" });
    expect(store.createSite).not.toHaveBeenCalled();
  });
  it("409 when the slug is taken", async () => {
    vi.mocked(store.createSite).mockResolvedValueOnce("taken");
    expect((await createPOST(req("POST", { name: "Shop", slug: "myshop", template: "blank" }))).status).toBe(409);
  });
  it("201 on success", async () => {
    expect((await createPOST(req("POST", { name: "Shop", slug: "myshop", template: "blank" }))).status).toBe(201);
  });
  const created = () => vi.mocked(store.createSite).mock.calls[0][1];
  it("builds from an industry template", async () => {
    expect((await createPOST(req("POST", { name: "Bean There", slug: "bean-there", template: "cafe" }))).status).toBe(201);
    const doc = created();
    expect(store.createSite).toHaveBeenCalledWith("bean-there", expect.any(Object));
    expect(doc.name.en).toBe("Bean There");
    expect(doc.theme).toMatchObject({ primary: "#92400e", font: "serif" });
    expect(doc.blocks.some((b) => b.type === "announce")).toBe(true);
  });
  it("the freelancer template makes a personal site", async () => {
    await createPOST(req("POST", { name: "Ann", slug: "ann-tan", template: "freelancer" }));
    expect(created().kind).toBe("personal");
  });
  it("keeps demo and blank working", async () => {
    await createPOST(req("POST", { name: "Shop", slug: "myshop", template: "demo" }));
    expect(created().demo).toBe(true);
    vi.clearAllMocks();
    await createPOST(req("POST", { name: "Shop", slug: "myshop", template: "blank" }));
    expect(created().blocks).toEqual([]);
  });
  it("an unknown template id falls back to the module path", async () => {
    for (const template of ["nope", "__proto__", "constructor", 7]) {
      vi.clearAllMocks();
      expect((await createPOST(req("POST", { name: "Shop", slug: "myshop", template, modules: [] }))).status).toBe(201);
      expect(created().blocks.map((b) => b.type)).toEqual(["hero", "legal"]);
    }
  });
});

describe("POST /api/sites/[slug]/leads", () => {
  const lead = { name: "Ann", contact: "ann@x.test", message: "hi" };
  it("honeypot returns 200 without calling addLead", async () => {
    const res = await leadPOST(req("POST", { ...lead, website: "spam.test" }), ctx());
    expect(res.status).toBe(200);
    expect(store.addLead).not.toHaveBeenCalled();
  });
  it("400 when name is missing", async () => {
    expect((await leadPOST(req("POST", { ...lead, name: "" }), ctx())).status).toBe(400);
    expect(store.addLead).not.toHaveBeenCalled();
  });
  it("403 for a foreign Origin", async () => {
    expect((await leadPOST(req("POST", lead, foreign), ctx())).status).toBe(403);
    expect(store.addLead).not.toHaveBeenCalled();
  });
  it("429 when addLead reports the ip limit", async () => {
    vi.mocked(store.addLead).mockResolvedValueOnce("ip");
    expect((await leadPOST(req("POST", lead), ctx())).status).toBe(429);
  });
  it("201 when addLead succeeds", async () => {
    const res = await leadPOST(req("POST", lead), ctx());
    expect(res.status).toBe(201);
    expect(store.addLead).toHaveBeenCalledWith(expect.objectContaining({ slug: "shop", name: "Ann" }), expect.any(String));
  });
});
