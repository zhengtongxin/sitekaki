import { describe, expect, it } from "vitest";
import { parseReply } from "../lib/chatReply";

const LEAD = 'LEAD: {"name":"Amy","contact":"+65 9123 4567","message":"Book a facial on Friday"}';

describe("parseReply", () => {
  it("strips a marker on line 1", () => {
    expect(parseReply("ANSWERED\nWe open at 9am.", "en", "")).toEqual({ reply: "We open at 9am.", answered: true });
    expect(parseReply("UNANSWERED\nI don't have that information.", "en", "").answered).toBe(false);
  });

  it("strips markers that come after a preface or blank lines", () => {
    const r = parseReply(`Sure!\n\n  UNANSWERED  \n${LEAD}\nI don't know our parking options.`, "en", "");
    expect(r.reply).toBe("Sure!\n\nI don't know our parking options.");
    expect(r.answered).toBe(false);
    expect(r.reply).not.toMatch(/ANSWERED|LEAD:/);
    expect(r.lead).toBeUndefined();
  });

  it("drops a malformed LEAD line without recording a lead", () => {
    const r = parseReply('ANSWERED\nLEAD: {"name":"Amy", contact\nThanks, passed on.', "en", "Amy 91234567");
    expect(r).toEqual({ reply: "Thanks, passed on.", answered: true });
  });

  it("refuses a lead whose contact the visitor never typed", () => {
    const r = parseReply(`ANSWERED\n${LEAD}\nThanks, I've passed this on.`, "en", "Book a facial for Friday, I'm Amy");
    expect(r.lead).toBeUndefined();
    expect(r.reply).toBe("Thanks, I've passed this on.");
    const e = parseReply('ANSWERED\nLEAD: {"name":"Bo","contact":"bo@evil.com","message":"x"}\nOk.', "en", "my email is bo@good.com");
    expect(e.lead).toBeUndefined();
  });

  it("accepts a lead whose phone or email the visitor typed", () => {
    const r = parseReply(`ANSWERED\n${LEAD}\nThanks Amy, I've passed this on.`, "en", "Book a facial Friday\nI'm Amy, 9123-4567");
    expect(r.lead).toEqual({ name: "Amy", contact: "+65 9123 4567", message: "Book a facial on Friday" });
    expect(r.reply).toBe("Thanks Amy, I've passed this on.");
    const e = parseReply('ANSWERED\nLEAD: {"name":"Bo","contact":"Bo@Good.com","message":"x"}\nOk.', "en", "reach me at bo@good.com");
    expect(e.lead?.contact).toBe("Bo@Good.com");
  });

  it("gives the fallback for an empty reply", () => {
    expect(parseReply("", "en", "")).toEqual({ reply: "Sorry, I can't answer that right now. Please contact us directly.", answered: false });
    expect(parseReply(`ANSWERED\n${LEAD}\n  `, "zh", "9123 4567")).toEqual({ reply: "抱歉，我暂时无法回答。请直接联系我们。", answered: false });
  });
});
