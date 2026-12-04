// The colours of an email are the app's own.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND } from "../../src/messages/theme";

const tokens = fs.readFileSync(
  path.resolve(import.meta.dirname, "../../../../apps/web/src/ui/tokens.css"),
  "utf8",
);

describe("the colours of an email", () => {
  it.each(Object.entries(BRAND))("has %s as the app's tokens give it", (name, colour) => {
    expect(new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens)?.[1]).toBe(colour);
  });
});
