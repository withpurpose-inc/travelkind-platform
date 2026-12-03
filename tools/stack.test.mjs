// Which container the stack asks about (tools/stack.ts). Compose 2, which CI
// has, would otherwise answer for a one-off container of the same service.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeStack } from "./stack";

const runCommand = vi.hoisted(() => vi.fn());
vi.mock("./docker", async (original) => ({ ...(await original()), runCommand }));

// What follows the options every `docker compose` command of the stack starts with.
const asked = () => {
  const [, args] = runCommand.mock.lastCall;
  return args.slice(args.indexOf("--profile") + 2);
};

beforeEach(() => {
  runCommand.mockReset().mockResolvedValue({ stdout: " 127.0.0.1:4000\n" });
});

describe("a service that may have one-off containers too", () => {
  it("gives the address of its own container", async () => {
    await expect(composeStack().address("web", 3000)).resolves.toBe("127.0.0.1:4000");
    expect(asked()).toEqual(["port", "--index", "1", "web", "3000"]);
  });

  it("runs a command in its own container", async () => {
    await composeStack().exec("web", "id", "--user");
    expect(asked()).toEqual(["exec", "--index", "1", "--no-TTY", "web", "id", "--user"]);
  });
});
