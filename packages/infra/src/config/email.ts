// Which email adapter sends, and its settings (ADR-06). SMTP reaches any provider
// that offers it.
import { z } from "zod";
import { FAKE } from "../adapters/fake-provider";
import { fakeAllowed, oneOf, required, wholeNumber } from "./fields";
import type { Policy } from "./policy";

const PROVIDERS = ["smtp", FAKE] as const;
const MAX_PORT = 65535;

// A name or IP address only: no scheme, path or port. An IPv6 address has
// colons of its own, so only a single colon, or one after "]", starts a port.
const WITH_PORT = /^[^:]*:\d+$|\]:\d+$/;
const HOST_ONLY = "must be a host name on its own";
const host = required()
  .regex(/^[^\s/]+$/, { error: HOST_ONLY, abort: true })
  .refine((value) => !WITH_PORT.test(value), HOST_ONLY);

const sender = z.email({
  error: (issue) => (issue.input === undefined ? "is required" : "must be an email address"),
});

const smtp = (policy: Policy) => {
  // A mail catcher on a developer machine takes mail without signing in.
  const signIn = policy.secureTransport ? required() : z.string().optional();
  return z.object({
    EMAIL_PROVIDER: z.literal(PROVIDERS[0]),
    EMAIL_FROM: sender,
    SMTP_HOST: host,
    SMTP_PORT: wholeNumber(MAX_PORT),
    SMTP_USER: signIn,
    SMTP_PASSWORD: signIn,
  });
};

const fake = z.object({ EMAIL_PROVIDER: z.literal(PROVIDERS[1]) });

export const emailSection = (policy: Policy) =>
  z
    .discriminatedUnion("EMAIL_PROVIDER", [smtp(policy), fake], { error: oneOf(PROVIDERS) })
    .superRefine(fakeAllowed("EMAIL_PROVIDER", policy))
    .transform((settings, context) => {
      if (settings.EMAIL_PROVIDER === FAKE) return { provider: settings.EMAIL_PROVIDER };
      const { SMTP_USER: user, SMTP_PASSWORD: password } = settings;
      if (Boolean(user) !== Boolean(password)) {
        const [set, missing] = user
          ? ["SMTP_USER", "SMTP_PASSWORD"]
          : ["SMTP_PASSWORD", "SMTP_USER"];
        context.addIssue({
          code: "custom",
          path: [missing],
          message: `is required when ${set} is set`,
        });
        return z.NEVER;
      }
      return {
        provider: settings.EMAIL_PROVIDER,
        from: settings.EMAIL_FROM,
        host: settings.SMTP_HOST,
        port: settings.SMTP_PORT,
        requireTls: policy.secureTransport,
        ...(user && password ? { credentials: { user, password } } : {}),
      };
    });

export type EmailConfig = z.output<ReturnType<typeof emailSection>>;
