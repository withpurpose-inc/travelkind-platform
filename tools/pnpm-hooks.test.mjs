// What pnpm is told to change in other packages' manifests (.pnpmfile.cjs).
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./repo-files.mjs";

const { hooks } = createRequire(import.meta.url)("../.pnpmfile.cjs");
const REMOVED = ["drizzle-kit", "next", "react", "react-dom", "vitest"];

const manifest = (name) => {
  const peers = [...REMOVED, "drizzle-orm", "pg"];
  return {
    name,
    peerDependencies: Object.fromEntries(peers.map((peer) => [peer, "^1.0.0"])),
    peerDependenciesMeta: Object.fromEntries(peers.map((peer) => [peer, { optional: true }])),
  };
};

describe("Better Auth's manifest", () => {
  it("loses the optional parts the app does not use, and keeps those it does", () => {
    const changed = hooks.readPackage(manifest("better-auth"));
    expect(Object.keys(changed.peerDependencies)).toEqual(["drizzle-orm", "pg"]);
    expect(Object.keys(changed.peerDependenciesMeta)).toEqual(["drizzle-orm", "pg"]);
  });

  it("is taken as it is when it names no such parts", () => {
    expect(hooks.readPackage({ name: "better-auth" })).toEqual({ name: "better-auth" });
  });

  // A part the installed version can't do without must never be removed.
  it("loses only parts the installed version marks as optional", () => {
    const installed = path.join(repoRoot, "packages/infra/node_modules/better-auth/package.json");
    const read = () => JSON.parse(fs.readFileSync(installed, "utf8"));
    const { peerDependencies, peerDependenciesMeta, dependencies } = read();
    const kept = Object.keys(hooks.readPackage(read()).peerDependencies);
    const lost = Object.keys(peerDependencies).filter((name) => !kept.includes(name));
    expect(lost.sort()).toEqual(REMOVED);
    for (const name of lost) {
      expect(peerDependenciesMeta[name], name).toEqual({ optional: true });
      expect(dependencies, name).not.toHaveProperty(name);
    }
  });
});

describe("any other package's manifest", () => {
  it("is left as it is", () => {
    expect(hooks.readPackage(manifest("another"))).toEqual(manifest("another"));
  });
});
