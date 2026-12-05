import { describe, expect, it } from "vitest";
import { retryable, retryDelay } from "../components/builder/useAutosave";

describe("autosave retryable", () => {
  it("retries network errors, 429 and 5xx", () => {
    for (const s of [null, 429, 500, 502, 503, 504, 599]) expect(retryable(s)).toBe(true);
  });
  it("does not retry success or other client errors", () => {
    for (const s of [200, 204, 301, 400, 401, 403, 404, 409, 413, 422, 600]) expect(retryable(s)).toBe(false);
  });
});

describe("autosave retryDelay", () => {
  it("backs off 2s, 5s, 15s then 30s", () => {
    expect([0, 1, 2, 3, 4, 10, 1000].map(retryDelay)).toEqual([2000, 5000, 15000, 30000, 30000, 30000, 30000]);
  });
  it("treats odd input safely", () => {
    expect(retryDelay(-1)).toBe(2000);
    expect(retryDelay(1.5)).toBe(5000);
  });
});
