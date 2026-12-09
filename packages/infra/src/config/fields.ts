// The kinds of setting the sections are built from. Messages never repeat a
// value, because it may be a secret.
import { z } from "zod";
import { FAKE } from "../adapters/fake-provider";
import type { Policy } from "./policy";

export const required = () => z.string({ error: "is required" });

export const wholeNumber = (max: number) => {
  const error = `must be a whole number from 1 to ${max}`;
  return required()
    .regex(/^\d+$/, error)
    .transform(Number)
    .pipe(z.number().min(1, error).max(max, error));
};

// Long enough not to be guessed.
const SECRET_LENGTH = 32;
// What a request header and an env file carry as written. A secret with anything
// else, such as a space left at its end, would not match.
const SENDABLE = /^[!-~]+$/;

export const secret = () =>
  required()
    .min(SECRET_LENGTH, `must be at least ${SECRET_LENGTH} characters`)
    .regex(SENDABLE, "must be visible ASCII characters, with no spaces");

// Applied to a web address: refuses plain http where the policy wants encryption.
export const httpsWhereSecure = (policy: Policy) => (address: string) =>
  !policy.secureTransport || new URL(address).protocol === "https:";
export const HTTPS_WHERE_SECURE = "must be https outside local and ci";

export const oneOf = (options: ReadonlyArray<string>) => `must be one of ${options.join(", ")}`;

export const choice = <const Options extends readonly [string, ...string[]]>(options: Options) =>
  z.enum(options, { error: oneOf(options) });

// Applied to a section: refuses the in-memory fake where it isn't allowed.
export const fakeAllowed =
  <Key extends string>(key: Key, policy: Policy) =>
  (section: Readonly<Record<Key, string>>, context: z.RefinementCtx) => {
    if (policy.fakesAllowed || section[key] !== FAKE) return;
    context.addIssue({
      code: "custom",
      path: [key],
      message: "the fake provider is not allowed in production",
    });
  };
