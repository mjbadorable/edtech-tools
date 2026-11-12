import { describe, it, expect } from "vitest";
import { isTypingTarget, isPlainKey } from "../src/lib/shortcuts";

const el = (tag: string, attrs: Record<string, string> = {}) => ({
  tagName: tag.toUpperCase(),
  isContentEditable: false,
  getAttribute: (k: string) => attrs[k] ?? null,
  ...(attrs.contenteditable ? { isContentEditable: true } : {}),
});

describe("isTypingTarget", () => {
  it("treats text-entry controls as typing targets", () => {
    expect(isTypingTarget(el("input", { type: "search" }) as never)).toBe(true);
    expect(isTypingTarget(el("input") as never)).toBe(true);
    expect(isTypingTarget(el("textarea") as never)).toBe(true);
    expect(isTypingTarget(el("select") as never)).toBe(true);
    expect(isTypingTarget(el("div", { contenteditable: "true" }) as never)).toBe(true);
    expect(isTypingTarget(el("div", { role: "textbox" }) as never)).toBe(true);
  });
  it("does not block buttons, checkboxes, links or the page body", () => {
    expect(isTypingTarget(el("button") as never)).toBe(false);
    expect(isTypingTarget(el("input", { type: "checkbox" }) as never)).toBe(false);
    expect(isTypingTarget(el("a") as never)).toBe(false);
    expect(isTypingTarget(el("body") as never)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("isPlainKey", () => {
  const ev = (o: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean }>) =>
    ({ ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...o }) as never;
  it("accepts an unmodified key press", () => {
    expect(isPlainKey(ev({}))).toBe(true);
  });
  it("rejects Ctrl, Meta, Alt and auto-repeat", () => {
    expect(isPlainKey(ev({ ctrlKey: true }))).toBe(false);
    expect(isPlainKey(ev({ metaKey: true }))).toBe(false);
    expect(isPlainKey(ev({ altKey: true }))).toBe(false);
    expect(isPlainKey(ev({ repeat: true }))).toBe(false);
  });
});
