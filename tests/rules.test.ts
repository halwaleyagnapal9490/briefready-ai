import { describe, it, expect } from "vitest";
import { findVagueTerms } from "@/lib/lexicon";
import { detectProjectType } from "@/lib/checklists";
import { ruleCandidates } from "@/lib/rules";
import { analyze } from "@/lib/pipeline";

describe("vague-term lexicon", () => {
  it("flags vague words with a reason", () => {
    const t = findVagueTerms("Need a modern, user-friendly site ASAP at an affordable price");
    expect(t.map((x) => x.term.toLowerCase())).toEqual(["modern", "user-friendly", "asap", "affordable"]);
    expect(t[0].why).toMatch(/taste/);
  });
  it("does not flag concrete wording", () => {
    expect(findVagueTerms("A 4 page website by 10 February for Rs 15000")).toHaveLength(0);
  });
});

describe("project type detection", () => {
  it.each([
    ["Build an Android app for my gym", "mobile_app"],
    ["We need a landing page for our startup", "website"],
    ["Design a logo and business cards", "design"],
    ["Manage our Instagram with 12 posts a month", "marketing"],
    ["Help us with a data entry task", "general"],
  ])("%s → %s", (text, type) => expect(detectProjectType(text)).toBe(type));
});

describe("rules extraction", () => {
  it("reads explicit details", () => {
    const c = ruleCandidates("Need a 4 page website. Deadline is 10 February. Budget Rs 15000. I'll provide all the photos.", "website");
    const by = (f: string) => c.find((x) => x.fieldId === f);
    expect(by("pages")?.status).toBe("confirmed");
    expect(by("deadline")?.status).toBe("confirmed");
    expect(by("budget")?.value).toMatch(/15000/);
    expect(by("content")?.value).toMatch(/Client provides/);
  });
});

describe("question ranking", () => {
  it("never asks about confirmed items and ranks high-impact first", async () => {
    const b = await analyze("Need a 4 page website by 10 February, budget Rs 15000.", "website");
    expect(b.questions.some((q) => ["pages", "deadline", "budget"].includes(q.fieldId))).toBe(false);
    const scores = b.questions.map((q) => q.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(["features", "transactions"]).toContain(b.questions[0].fieldId);
  });
});
