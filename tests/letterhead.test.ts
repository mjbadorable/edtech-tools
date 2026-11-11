import { describe, it, expect } from "vitest";
import { checkLetterheadFile, isA4Portrait, MAX_LETTERHEAD_BYTES } from "../src/lib/letterhead/validate";

describe("isA4Portrait", () => {
  it("accepts A4 portrait at any resolution", () => {
    expect(isA4Portrait(210, 297)).toBe(true);
    expect(isA4Portrait(1654, 2337)).toBe(true); // the bundled CICT letterhead
    expect(isA4Portrait(794, 1123)).toBe(true);
  });
  it("rejects US Letter, landscape and square images", () => {
    expect(isA4Portrait(816, 1056)).toBe(false);
    expect(isA4Portrait(1123, 794)).toBe(false);
    expect(isA4Portrait(1000, 1000)).toBe(false);
  });
  it("rejects empty or invalid sizes", () => {
    expect(isA4Portrait(0, 0)).toBe(false);
    expect(isA4Portrait(Number.NaN, 100)).toBe(false);
  });
});

describe("checkLetterheadFile", () => {
  const file = (type: string, size = 1000, name = "x") => ({ type, size, name });
  it("accepts PNG, JPEG and PDF and reports which kind", () => {
    expect(checkLetterheadFile(file("image/png"))).toEqual({ ok: true, kind: "image" });
    expect(checkLetterheadFile(file("image/jpeg"))).toEqual({ ok: true, kind: "image" });
    expect(checkLetterheadFile(file("application/pdf"))).toEqual({ ok: true, kind: "pdf" });
  });
  it("falls back to the extension when the browser gives no MIME type", () => {
    expect(checkLetterheadFile(file("", 10, "head.JPG"))).toEqual({ ok: true, kind: "image" });
    expect(checkLetterheadFile(file("", 10, "head.pdf"))).toEqual({ ok: true, kind: "pdf" });
  });
  it("rejects other types, empty files and oversized files with a readable reason", () => {
    expect(checkLetterheadFile(file("image/gif", 10, "a.gif"))).toMatchObject({ ok: false });
    expect(checkLetterheadFile(file("image/svg+xml", 10, "a.svg"))).toMatchObject({ ok: false });
    expect(checkLetterheadFile(file("image/png", 0))).toMatchObject({ ok: false });
    const big = checkLetterheadFile(file("image/png", MAX_LETTERHEAD_BYTES + 1));
    expect(big).toMatchObject({ ok: false });
    expect(big.ok === false && big.reason).toMatch(/MB/);
  });
});
