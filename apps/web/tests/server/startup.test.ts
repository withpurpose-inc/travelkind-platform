// The web server checks its settings before it serves anything.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import { exampleEnv } from "../../../../tools/example-env";

// The documented developer settings are the valid example.
const LOCAL = exampleEnv();

const start = (runtime: string, settings: typeof LOCAL) => {
  vi.stubEnv("NEXT_RUNTIME", runtime);
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  return register();
};

// Stands in for leaving the process, which would end the test run.
const leave = vi.fn();
const printed = vi.fn();

describe("web server start-up", () => {
  beforeEach(() => {
    vi.spyOn(process, "exit").mockImplementation((code) => {
      leave(code);
      throw new Error("process left");
    });
    vi.spyOn(console, "error").mockImplementation(printed);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("starts with valid settings", async () => {
    await expect(start("nodejs", LOCAL)).resolves.toBeUndefined();
    expect(leave).not.toHaveBeenCalled();
    expect(printed).not.toHaveBeenCalled();
  });

  it("stops the process on invalid settings, naming them", async () => {
    const settings = { ...LOCAL, APP_ENV: "production" };
    await expect(start("nodejs", settings)).rejects.toThrow("process left");
    expect(leave).toHaveBeenCalledExactlyOnceWith(1);
    expect(printed).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("EMAIL_PROVIDER: the fake provider is not allowed in production"),
    );
  });

  it("leaves the check to the Node.js server", async () => {
    await expect(start("edge", { ...LOCAL, APP_ENV: "wrong" })).resolves.toBeUndefined();
    expect(leave).not.toHaveBeenCalled();
  });
});
