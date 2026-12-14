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

describe("repo hygiene & pre-passcode privacy guards", () => {
  const PUBLIC_SURFACES = [
    join(ROOT, "src", "components", "AppChrome.tsx"),
    join(ROOT, "src", "app", "page.tsx"),
    join(ROOT, "README.md"),
    ...walk(join(ROOT, "src", "app", "grade-report"), [".ts", ".tsx"]),
    ...walk(join(ROOT, "docs", "diagrams"), [".svg"]),
  ];

  const FORBIDDEN_INTERNAL = /\b(WFDMS|modest-wombat-815|festive-skunk-409)\b/i;

  it("exposes no internal system codes or Convex deployment names on public/pre-passcode surfaces", () => {
    const hits: string[] = [];
    for (const file of PUBLIC_SURFACES) {
      const content = readFileSync(file, "utf8");
      const m = content.match(FORBIDDEN_INTERNAL);
      if (m) hits.push(`${relative(ROOT, file)}: matched "${m[0]}"`);
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("never pairs text-white with bg-qa-accent (use text-qa-primary-fg for theme contrast)", () => {
    const files = walk(join(ROOT, "src"), [".ts", ".tsx"]);
    const hits: string[] = [];
    for (const file of files) {
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (line.includes("bg-qa-accent") && line.includes("text-white")) {
          hits.push(`${relative(ROOT, file)}:${idx + 1}`);
        }
      });
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("has no UTF-8 BOM in source, convex, or test files", () => {
    const files = [
      ...walk(join(ROOT, "src"), [".ts", ".tsx", ".css"]),
      ...walk(join(ROOT, "convex"), [".ts"]),
      ...walk(join(ROOT, "tests"), [".ts"]),
    ];
    const hits: string[] = [];
    for (const file of files) {
      const buf = readFileSync(file);
      if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
        hits.push(relative(ROOT, file));
      }
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });
});
