// Reads the environment once, at start-up, and refuses to go on with settings
// that are missing, unknown or unsafe for the environment (ADR-00).
import { z } from "zod";
import { databaseSection } from "./database";
import { emailSection } from "./email";
import { errorReportingSection } from "./error-reporting";
import { choice } from "./fields";
import { jobsModeSection, jobsProviderSection } from "./jobs";
import { APP_ENVS, policyFor } from "./policy";

type Environment = Readonly<Record<string, string | undefined>>;

export class ConfigError extends Error {
  constructor(readonly problems: ReadonlyArray<string>) {
    super(["Invalid configuration:", ...problems.map((problem) => `- ${problem}`)].join("\n"));
    this.name = "ConfigError";
  }
}

// A blank line such as `NAME=` in an env file means the setting isn't there.
const present = (environment: Environment) =>
  Object.fromEntries(Object.entries(environment).filter(([, value]) => value?.trim()));

function read<Output>(schema: z.ZodType<Output>, input: object): Output {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new ConfigError(
    result.error.issues.map((issue) => `${String(issue.path.at(-1))}: ${issue.message}`),
  );
}

export function loadConfig(environment: Environment) {
  const settings = present(environment);
  // Read first: it decides what the other settings may be.
  const { APP_ENV: appEnv } = read(z.object({ APP_ENV: choice(APP_ENVS) }), settings);
  const policy = policyFor(appEnv);
  const sections = z.object({
    database: databaseSection(policy),
    email: emailSection(policy),
    jobsProvider: jobsProviderSection,
    jobsMode: jobsModeSection,
    errorReporting: errorReportingSection,
  });
  // Every section reads the same flat list of settings.
  const input = Object.fromEntries(Object.keys(sections.shape).map((name) => [name, settings]));
  const { database, email, jobsProvider, jobsMode, errorReporting } = read(sections, input);
  const jobs = { ...jobsProvider, ...jobsMode };
  return { appEnv, database, email, jobs, errorReporting };
}

export type Config = ReturnType<typeof loadConfig>;
