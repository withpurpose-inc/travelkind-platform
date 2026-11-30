// Where errors are reported, if anywhere (ADR-11).
import { z } from "zod";

// No example address: the log would take the key in it for a secret.
const FORM = "must be a Sentry DSN: a web address with a key, a host and a project number";

// A web address as the reporting library reads one, written out in full: scheme,
// key and host. It reports nothing, and stops nothing, given any other form.
// There is no secret part: browsers are given the whole address.
const START = /^https?:\/\/\w+@(?:[\w.-]+|\[[\da-f:.]+\])(?::\d+)?\//;
const PROJECT = /\/\d+$/;

const isDsn = (value: string) =>
  START.test(value) && URL.canParse(value) && PROJECT.test(new URL(value).pathname);

export const errorReportingSection = z
  .object({ SENTRY_DSN: z.string().refine(isDsn, FORM).optional() })
  .transform(({ SENTRY_DSN: dsn }) => (dsn ? { dsn } : {}));
