// How attempts at a step of signing in are counted (docs/02 §4).
import { describe, expect, it } from "vitest";
import { askForCode, SIGN_IN_RATE_LIMITS, type RateLimiter } from "../../src";
import { inMemory } from "./memory";

// Counts as the database does, within one window.
function counting(): RateLimiter {
  const counts = new Map<string, number>();
  return {
    async admit(key, { max }) {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count <= max;
    },
  };
}

const STEPS = Object.entries(SIGN_IN_RATE_LIMITS);

describe("the limits on signing in", () => {
  it.each(STEPS)("keep one client well short of shutting a person out: %s", (_, limits) => {
    const { fromClient, anywhere } = limits;
    const alone = fromClient.max * (anywhere.windowSeconds / fromClient.windowSeconds);
    expect(alone * 2).toBeLessThanOrEqual(anywhere.max);
  });

  const setUp = () => {
    const memory = inMemory();
    const ask = askForCode({ ...memory, limiter: counting() });
    const attempts = async (email: string, client: string, count: number) => {
      const outcomes: string[] = [];
      for (let at = 0; at < count; at += 1) outcomes.push((await ask(email, client)).outcome);
      return outcomes.filter((outcome) => outcome === "sent").length;
    };
    return { attempts };
  };
  const { fromClient, anywhere, client } = SIGN_IN_RATE_LIMITS.codeRequest;
  const VICTIM = "victim@example.test";

  it("stop one client at its allowance for a person, and leave the person theirs", async () => {
    const { attempts } = setUp();
    await expect(attempts(VICTIM, "one", client.max)).resolves.toBe(fromClient.max);
    // What was refused used up nothing of what the person may ask from elsewhere.
    await expect(attempts(VICTIM, "two", fromClient.max)).resolves.toBe(fromClient.max);
  });

  it("stop everyone at what a person may be asked about from anywhere", async () => {
    const { attempts } = setUp();
    let sent = 0;
    for (let at = 0; sent < anywhere.max && at < anywhere.max; at += 1) {
      sent += await attempts(VICTIM, `client ${at}`, fromClient.max);
    }
    expect(sent).toBe(anywhere.max);
    await expect(attempts(VICTIM, "one more", 1)).resolves.toBe(0);
    await expect(attempts("another@example.test", "one more", 1)).resolves.toBe(1);
  });

  it("stop one client at its own allowance, whoever it asks about", async () => {
    const { attempts } = setUp();
    let sent = 0;
    for (let at = 0; at <= client.max; at += 1) {
      sent += await attempts(`person${at}@example.test`, "one", 1);
    }
    expect(sent).toBe(client.max);
  });
});
