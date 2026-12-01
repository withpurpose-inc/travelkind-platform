// Which auth provider signs people in, and its settings (ADR-03).
import { z } from "zod";
import { BETTER_AUTH } from "../adapters/auth/better-auth/name";
import { FAKE } from "../adapters/fake-provider";
import { fakeAllowed, oneOf, secret } from "./fields";
import type { Policy } from "./policy";

const PROVIDERS = [BETTER_AUTH, FAKE] as const;
// How the secret in .env.example begins. Anyone can read it there.
const EXAMPLE_SECRET = "local-only-";

const betterAuth = (policy: Policy) =>
  z.object({
    AUTH_PROVIDER: z.literal(PROVIDERS[0]),
    AUTH_SECRET: secret().refine(
      (value) => policy.exampleSecretsAllowed || !value.startsWith(EXAMPLE_SECRET),
      "must not be the example's secret outside local and ci",
    ),
  });

const fake = z.object({ AUTH_PROVIDER: z.literal(PROVIDERS[1]) });

export const authSection = (policy: Policy) =>
  z
    .discriminatedUnion("AUTH_PROVIDER", [betterAuth(policy), fake], { error: oneOf(PROVIDERS) })
    .superRefine(fakeAllowed("AUTH_PROVIDER", policy))
    .transform((settings) =>
      settings.AUTH_PROVIDER === FAKE
        ? { provider: settings.AUTH_PROVIDER }
        : { provider: settings.AUTH_PROVIDER, secret: settings.AUTH_SECRET },
    );
