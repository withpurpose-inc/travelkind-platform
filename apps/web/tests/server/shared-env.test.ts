// The web app reads the same .env as the worker: the one at the workspace root.
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const exists = vi.hoisted(() => vi.fn<(file: string) => boolean>());
vi.mock("node:fs", async (original) => ({
  ...(await original<typeof import("node:fs")>()),
  existsSync: exists,
}));

const rootEnv = path.resolve(import.meta.dirname, "../../../../.env");

const readConfig = async () => {
  vi.resetModules();
  const load = vi.spyOn(process, "loadEnvFile").mockImplementation(() => {});
  await import("../../next.config");
  return load;
};

describe("the shared .env", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is loaded when it exists", async () => {
    exists.mockReturnValue(true);
    const load = await readConfig();
    expect(exists).toHaveBeenCalledWith(rootEnv);
    expect(load).toHaveBeenCalledExactlyOnceWith(rootEnv);
  });

  it("is not required: a host provides settings itself", async () => {
    exists.mockReturnValue(false);
    expect(await readConfig()).not.toHaveBeenCalled();
  });
});
