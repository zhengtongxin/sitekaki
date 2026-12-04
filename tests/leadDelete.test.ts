import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/store", () => ({ deleteLead: vi.fn(async () => true) }));
vi.mock("@/lib/supabase/server", () => ({ currentUser: vi.fn(async () => ({ id: "u1" })) }));

import * as store from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { DELETE } from "@/app/api/sites/[slug]/leads/[id]/route";

const HOST = "sitekaki.test";
const ID = "3f2b8c1e-9a4d-4e6f-8b21-0c5d7e9f1a2b";
const req = (headers: Record<string, string> = {}) =>
  new Request(`https://${HOST}/api`, { method: "DELETE", headers: { origin: `https://${HOST}`, host: HOST, ...headers } });
const ctx = (id = ID, slug = "shop") => ({ params: Promise.resolve({ slug, id }) });

beforeEach(() => vi.clearAllMocks());

describe("DELETE /api/sites/[slug]/leads/[id]", () => {
  it("403 for a foreign Origin, before auth or the store", async () => {
    expect((await DELETE(req({ origin: "https://evil.test" }), ctx())).status).toBe(403);
    expect(currentUser).not.toHaveBeenCalled();
    expect(store.deleteLead).not.toHaveBeenCalled();
  });
  it("401 when signed out", async () => {
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await DELETE(req(), ctx())).status).toBe(401);
    expect(store.deleteLead).not.toHaveBeenCalled();
  });
  it("400 for an id that is not a UUID", async () => {
    expect((await DELETE(req(), ctx("1; drop table"))).status).toBe(400);
    expect(store.deleteLead).not.toHaveBeenCalled();
  });
  it("404 when no row was deleted (not found or not the owner)", async () => {
    vi.mocked(store.deleteLead).mockResolvedValueOnce(false);
    expect((await DELETE(req(), ctx())).status).toBe(404);
  });
  it("200 when deleted", async () => {
    const res = await DELETE(req(), ctx());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(store.deleteLead).toHaveBeenCalledWith("shop", ID);
  });
});
