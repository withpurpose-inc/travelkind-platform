// Compiles the real stylesheet with Tailwind and checks what utilities produce.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { compile } from "tailwindcss";
import { beforeAll, describe, expect, it } from "vitest";
import { WIDE_QUERY } from "../../src/ui/breakpoint";
import { FONT_LOADER_FILE, readSource, readTokens, sources, TOKENS_FILE, webRoot } from "./css";

const require = createRequire(import.meta.url);
const appDir = path.join(webRoot, "src/app");

async function loadStylesheet(id: string, base: string) {
  const file = id.startsWith(".") ? path.resolve(base, id) : require.resolve(`${id}/index.css`);
  return { path: file, base: path.dirname(file), content: fs.readFileSync(file, "utf8") };
}

const UTILITIES: ReadonlyArray<readonly [string, string]> = [
  ["bg-page", "background-color: var(--surface-page)"],
  ["text-ink", "color: var(--text-primary)"],
  ["text-link", "color: var(--text-link)"],
  ["bg-action", "background-color: var(--action-primary-bg)"],
  ["border-line", "border-color: var(--border-default)"],
  ["text-status-positive-ink", "color: var(--status-positive-text)"],
  ["rounded-card", "border-radius: var(--radius-card)"],
  ["font-sans", "font-family: var(--font-sans)"],
  ["font-wordmark", "font-family: var(--font-wordmark)"],
];
const DEFAULT_PALETTE = ["bg-zinc-50", "text-red-500", "border-blue-600", "bg-white"];
let css = "";

beforeAll(async () => {
  const compiler = await compile(readSource("app/globals.css"), { base: appDir, loadStylesheet });
  css = compiler.build([...UTILITIES.map(([name]) => name), ...DEFAULT_PALETTE, "tap-target"]);
});

const rule = (utility: string) => new RegExp(`\\.${utility} \\{([^}]*)\\}`).exec(css)?.[1].trim();

describe("brand theme", () => {
  it.each(UTILITIES)("%s resolves to its token", (utility, declaration) => {
    expect(rule(utility)).toContain(declaration);
  });

  it.each(DEFAULT_PALETTE)("offers no off-brand %s", (utility) => {
    expect(rule(utility)).toBeUndefined();
  });

  it("emits the tokens and no variable that refers to itself", () => {
    expect(css).toContain("--surface-page: var(--brand-surface)");
    expect(css.match(/(--[\w-]+):\s*var\(\1[,)]/g)).toBeNull();
  });

  it("maps only tokens that exist", () => {
    const tokens = readTokens(readSource(TOKENS_FILE));
    const used = [...readSource("ui/theme.css").matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(30);
    expect(used.filter((name) => !tokens.has(name))).toEqual([]);
  });

  it("makes a tap target at least 44px each way", () => {
    const block = /\.tap-target \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(block).toContain("min-height: var(--tap-target)");
    expect(block).toContain("min-width: var(--tap-target)");
    const rem = readTokens(readSource(TOKENS_FILE)).get("--tap-target") ?? "";
    expect(Number.parseFloat(rem) * 16).toBeGreaterThanOrEqual(44);
    expect(rem).toMatch(/rem$/);
  });

  it("lets a long word in a heading break instead of widening the page", () => {
    expect(css).toMatch(/h1, h2, h3 \{\s*overflow-wrap: anywhere;/);
  });

  it("changes layout where the components expect it to", () => {
    const breakpoint = /--breakpoint-wide:\s*([^;]+);/.exec(readSource("ui/theme.css"))?.[1];
    expect(WIDE_QUERY).toBe(`(min-width: ${breakpoint})`);
  });

  it("defines no dark theme", () => {
    expect(css).not.toContain("prefers-color-scheme: dark");
    expect(css).not.toContain('data-theme="dark"');
  });
});

describe("font variables", () => {
  const loader = readSource(FONT_LOADER_FILE);
  const tokensCss = readSource(TOKENS_FILE);
  // Font variables the tokens read but don't declare come from the font loader.
  const external = [...tokensCss.matchAll(/var\((--font-[\w-]+)/g)]
    .map((match) => match[1])
    .filter((name) => !readTokens(tokensCss).has(name));

  it("defines each variable the tokens read", () => {
    expect(external.sort()).toEqual(["--font-bebas", "--font-montserrat"]);
    for (const name of external) expect(loader).toContain(`variable: "${name}"`);
  });

  it("gathers every loaded font's variable for a document", () => {
    // Each font is what a call of a loader gives.
    const fonts = [...loader.matchAll(/^const (\w+) = \w+\(/gm)].map((match) => match[1]);
    expect(fonts).toHaveLength(2);
    const gathered = /export const fontVariables = (.*);/.exec(loader)?.[1];
    for (const font of fonts) expect(gathered).toContain(`\${${font}.variable}`);
  });

  it("puts them on every document the app renders", () => {
    const components = sources.filter((file) => file.endsWith(".tsx"));
    const documents = components.filter((file) => /<html[\s>]/.test(readSource(file)));
    expect(documents.sort()).toEqual(["app/global-error.tsx", "app/layout.tsx"]);
    for (const file of documents) {
      expect(readSource(file), file).toMatch(/<html\s[^>]*className=\{`\$\{fontVariables\}/);
    }
  });
});
