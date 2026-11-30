// Who may start a run through the trigger, and how often (docs/02 §4).
import { createHash, timingSafeEqual } from "node:crypto";
import type { RateLimit, RateLimiter } from "@travelkind/core";

// The scheduler calls about once a minute (ADR-08). This leaves room for calls
// by hand and for more than one scheduler.
export const TRIGGER_LIMIT: RateLimit = { max: 10, windowSeconds: 60 };
const LIMIT_KEY = "jobs.trigger";

// "absent": there is no trigger in this job mode.
export type TriggerOutcome = "ran" | "refused" | "limited" | "absent";

type Dependencies = Readonly<{
  limiter: RateLimiter;
  // None outside trigger mode.
  trigger?: Readonly<{ secret: string; run: () => Promise<void> }>;
}>;

// Compared as digests of equal length, in a time that tells nothing about how
// much of the secret was right.
const digest = (value: string) => createHash("sha256").update(value).digest();
const matches = (given: string, expected: string) =>
  timingSafeEqual(digest(given), digest(expected));

// Takes the request's Authorization header.
export const createJobTrigger =
  ({ limiter, trigger }: Dependencies) =>
  async (authorization: string | null): Promise<TriggerOutcome> => {
    if (!trigger) return "absent";
    if (!authorization || !matches(authorization, `Bearer ${trigger.secret}`)) return "refused";
    // Counted only for callers who know the secret, so that others can't use up
    // the scheduler's runs. Refusing them costs nothing.
    if (!(await limiter.admit(LIMIT_KEY, TRIGGER_LIMIT))) return "limited";
    await trigger.run();
    return "ran";
  };
