import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();

function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walk(full, exts));
    } else if (exts.some((e) => name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

describe("UI & accessibility mechanical invariants", () => {
  it("enforces the 12px typography floor (no text-[10px] or text-[11px] in src/)", () => {
    const files = walk(join(ROOT, "src"), [".ts", ".tsx", ".css"]);
    const hits: string[] = [];
    for (const file of files) {
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/text-\[(?:10|11)px\]/.test(line)) {
          hits.push(`${relative(ROOT, file)}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("portals every role=\"dialog\" inside src/app/qa-tracker/ to document.body (avoids .qa-stagger clipping)", () => {
    const files = walk(join(ROOT, "src", "app", "qa-tracker"), [".tsx"]);
    const hits: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (content.includes('role="dialog"') && !content.includes("createPortal")) {
        hits.push(relative(ROOT, file));
      }
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("uses stopImmediatePropagation() on QaMenu's capture-phase document Escape listener", () => {
    const menuPath = join(ROOT, "src", "components", "qa", "QaMenu.tsx");
    const content = readFileSync(menuPath, "utf8");
    expect(content).toContain("stopImmediatePropagation()");
    expect(content).toMatch(/document\.addEventListener\(\s*['"]keydown['"]\s*,\s*onKey\s*,\s*true\s*\)/);
  });

  it("never uses viewport-width 100vw inside PixelBannerStrip animations", () => {
    const targets = [
      join(ROOT, "src", "components", "PixelBannerStrip.tsx"),
      join(ROOT, "src", "app", "globals.css"),
    ];
    const hits: string[] = [];
    for (const file of targets) {
      const content = readFileSync(file, "utf8");
      if (content.includes("100vw")) hits.push(relative(ROOT, file));
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });
});
