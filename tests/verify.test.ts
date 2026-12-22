import { describe, it, expect } from "vitest";
import { findQuote } from "@/lib/text";
import { verifyItems } from "@/lib/verify";

const REQ = "Hi! We're a small bakery in Pune. We need a modern website quickly so customers can see our menu and order cakes. Budget around ₹25k.";

describe("findQuote", () => {
  it("finds exact quotes ignoring case, curly quotes and spacing", () => {
    expect(findQuote(REQ, "SEE OUR  MENU")).toMatchObject({ method: "exact" });
    expect(findQuote("We’re open", "we're open")).toMatchObject({ method: "exact" });
  });
  it("tolerates tiny differences with a strict fuzzy match", () => {
    expect(findQuote(REQ, "customers can see our menu & order cakes")).not.toBeNull();
  });
  it("rejects quotes that are not in the text", () => {
    expect(findQuote(REQ, "online payment gateway")).toBeNull();
    expect(findQuote(REQ, "a 5 page site")).toBeNull();
  });
});

describe("verifyItems (the gate)", () => {
  it("drops items whose quote cannot be found", () => {
    const r = verifyItems(REQ, [{ fieldId: "transactions", label: "Payments", value: "Razorpay checkout", status: "confirmed", quote: "integrate Razorpay checkout" }]);
    expect(r.items).toHaveLength(0);
    expect(r.dropped).toBe(1);
  });
  it("downgrades a confirmed value that adds numbers not in the quote", () => {
    const r = verifyItems(REQ, [{ fieldId: "budget", label: "Budget", value: "₹30,000", status: "confirmed", quote: "Budget around ₹25k" }]);
    expect(r.items[0].status).toBe("unclear");
  });
  it("accepts a faithful confirmed value", () => {
    const r = verifyItems(REQ, [{ fieldId: "budget", label: "Budget", value: "About ₹25,000", status: "confirmed", quote: "Budget around ₹25k" }]);
    expect(r.items[0].status).toBe("confirmed");
    expect(REQ.slice(r.items[0].span!.start, r.items[0].span!.end)).toBe("Budget around ₹25k");
  });
  it("downgrades a 'confirmed' deadline that rests on a vague word", () => {
    const r = verifyItems(REQ, [{ fieldId: "deadline", label: "Deadline", value: "Quickly", status: "confirmed", quote: "quickly" }]);
    expect(r.items[0].status).toBe("unclear");
  });
});
