// Which job queue is used and how jobs are run (ADR-08).
import { z } from "zod";
import { FAKE } from "../adapters/fake-provider";
import { choice, fakeAllowed, oneOf, required } from "./fields";
import type { Policy } from "./policy";

const PROVIDERS = ["pg-boss", FAKE] as const;
const MODES = ["worker", "trigger"] as const;
// Long enough that the trigger URL can't be opened by guessing.
const SECRET_LENGTH = 32;

export const jobsProviderSection = (policy: Policy) =>
  z
    .object({ JOBS_PROVIDER: choice(PROVIDERS) })
    .superRefine(fakeAllowed("JOBS_PROVIDER", policy))
    .transform((settings) => ({ provider: settings.JOBS_PROVIDER }));

export const jobsModeSection = z
  .discriminatedUnion(
    "JOBS_MODE",
    [
      z.object({ JOBS_MODE: z.literal(MODES[0]) }),
      z.object({
        JOBS_MODE: z.literal(MODES[1]),
        JOB_TRIGGER_SECRET: required().min(
          SECRET_LENGTH,
          `must be at least ${SECRET_LENGTH} characters`,
        ),
      }),
    ],
    { error: oneOf(MODES) },
  )
  .transform((settings) =>
    settings.JOBS_MODE === "worker"
      ? { mode: settings.JOBS_MODE }
      : { mode: settings.JOBS_MODE, triggerSecret: settings.JOB_TRIGGER_SECRET },
  );
