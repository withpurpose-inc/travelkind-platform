// Reads the design tokens and measures colour contrast (WCAG 2.2).
import fs from "node:fs";
import path from "node:path";

export const webRoot = path.resolve(import.meta.dirname, "../..");
const read = (file: string): string => fs.readFileSync(path.join(webRoot, file), "utf8");

// Every stylesheet and component under src, as paths relative to it.
export const sources: ReadonlyArray<string> = fs
  .readdirSync(path.join(webRoot, "src"), { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(css|tsx?)$/.test(file));

// Paths under src of the two files that own the brand choices.
export const TOKENS_FILE = "ui/tokens.css";
export const FONT_LOADER_FILE = "app/fonts.ts";

export const readSource = (file: string): string => read(`src/${file}`);

export type Tokens = ReadonlyMap<string, string>;

export function readTokens(css: string): Tokens {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    // A second declaration would silently override the one being measured.
    if (tokens.has(name)) throw new Error(`Token ${name} is declared twice`);
    tokens.set(name, value.trim());
  }
  return tokens;
}

// Follows var(--a) references until a literal value is reached.
export function resolveToken(tokens: Tokens, name: string, seen: string[] = []): string {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`Unknown token ${name}`);
  if (seen.includes(name)) throw new Error(`Token ${name} refers to itself`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolveToken(tokens, reference[1], [...seen, name]) : value;
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Not a six-digit colour: ${hex}`);
  const [red, green, blue] = [0, 2, 4].map((start) => {
    const channel = parseInt(match[1].slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
