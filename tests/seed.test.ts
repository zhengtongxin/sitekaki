import { describe, expect, it } from "vitest";
import { MODULES } from "@/lib/blocks";
import { blankDoc, demoDoc, moduleDoc, personalDemoDoc, personalDoc, starterDoc } from "@/lib/seed";
import { parseDoc } from "@/lib/validate";

const docs: [string, () => unknown][] = [
  ["demoDoc", () => demoDoc()],
  ["demoDoc(name)", () => demoDoc("Acme")],
  ["blankDoc", () => blankDoc("Acme")],
  ["starterDoc", () => starterDoc("Acme")],
  ["personalDemoDoc", () => personalDemoDoc()],
  ["personalDemoDoc(name)", () => personalDemoDoc("Ann")],
  ["personalDoc", () => personalDoc("Ann")],
  ["moduleDoc(no modules)", () => moduleDoc("Acme", [])],
  ["moduleDoc(all modules)", () => moduleDoc("Acme", MODULES.map((m) => m.key))],
];

describe.each(docs)("seed %s", (_n, make) => {
  it("passes parseDoc with unique block ids", () => {
    const doc = make();
    const parsed = parseDoc(doc);
    expect(parsed).not.toBeNull();
    const ids = parsed!.blocks.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(parsed!.blocks.length).toBe((doc as { blocks: unknown[] }).blocks.length);
  });
});
