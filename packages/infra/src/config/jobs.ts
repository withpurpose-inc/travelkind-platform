// Which job queue is used and how jobs are run (ADR-08).
import { z } from "zod";
import { choice, oneOf, required, wholeNumber } from "./fields";

// The in-memory queue is not a choice: it can't join a database transaction, so
// only tests use it.
const PROVIDERS = ["pg-boss"] as const;
const MODES = ["worker", "trigger"] as const;
// Long enough that the trigger URL can't be opened by guessing.
const SECRET_LENGTH = 32;
// What a request header carries as written. A secret with anything else, such as
// a space left at its end, would refuse every call.
const SENDABLE = /^[!-~]+$/;
const UNSENDABLE = "must be visible ASCII characters, with no spaces";
// For how long a triggered run keeps starting jobs. The setting must be well
// below the host's request limit, which a job started at the end may outlast.
const DEFAULT_RUN_SECONDS = 30;
const MAX_RUN_SECONDS = 600;

export const jobsProviderSection = z
  .object({ JOBS_PROVIDER: choice(PROVIDERS) })
  .transform((settings) => ({ provider: settings.JOBS_PROVIDER }));

export const jobsModeSection = z
  .discriminatedUnion(
    "JOBS_MODE",
    [
      z.object({ JOBS_MODE: z.literal(MODES[0]) }),
      z.object({
        JOBS_MODE: z.literal(MODES[1]),
        JOB_TRIGGER_SECRET: required()
          .min(SECRET_LENGTH, `must be at least ${SECRET_LENGTH} characters`)
          .regex(SENDABLE, UNSENDABLE),
        JOB_RUN_SECONDS: wholeNumber(MAX_RUN_SECONDS).default(DEFAULT_RUN_SECONDS),
      }),
    ],
    { error: oneOf(MODES) },
  )
  .transform((settings) =>
    settings.JOBS_MODE === "worker"
      ? { mode: settings.JOBS_MODE }
      : {
          mode: settings.JOBS_MODE,
          triggerSecret: settings.JOB_TRIGGER_SECRET,
          runSeconds: settings.JOB_RUN_SECONDS,
        },
  );
