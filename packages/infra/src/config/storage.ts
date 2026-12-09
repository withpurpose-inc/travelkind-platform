// Which file storage adapter keeps uploads, and its settings (ADR-04). Left out
// altogether, nothing is stored: a deployment is not stopped for want of storage
// before something needs it.
import { z } from "zod";
import { FAKE } from "../adapters/fake-provider";
import { fakeAllowed, oneOf, required } from "./fields";
import type { Policy } from "./policy";

const PROVIDERS = ["r2", FAKE] as const;
// Said of a deployment that has set none.
const NONE = "none";

// Lower-case letters, digits, "-" and "." as buckets are named: from 3 to 63.
const BUCKET = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const bucket = () =>
  required().regex(BUCKET, "must be a bucket name: 3 to 63 lower-case characters");

// An address with a scheme and host, and perhaps a path that the files sit under.
const address = (policy: Policy) =>
  required()
    .refine((value) => URL.canParse(value) && /^https?:$/.test(new URL(value).protocol), {
      error: "must be an http:// or https:// address",
      abort: true,
    })
    .refine((value) => !policy.secureTransport || new URL(value).protocol === "https:", {
      error: "must be https outside local and ci",
    })
    .refine((value) => !/[?#]/.test(value) && !new URL(value).username, {
      error: "must have no query, fragment or sign-in in it",
    });

const r2 = (policy: Policy) =>
  z.object({
    STORAGE_PROVIDER: z.literal(PROVIDERS[0]),
    STORAGE_ENDPOINT: address(policy),
    // R2 takes "auto".
    STORAGE_REGION: z.string().default("auto"),
    STORAGE_ACCESS_KEY_ID: required(),
    STORAGE_SECRET_ACCESS_KEY: required(),
    STORAGE_PRIVATE_BUCKET: bucket(),
    STORAGE_PUBLIC_BUCKET: bucket(),
    STORAGE_PUBLIC_BASE_URL: address(policy),
  });

const fake = z.object({ STORAGE_PROVIDER: z.literal(PROVIDERS[1]) });
const none = z.object({ STORAGE_PROVIDER: z.literal(NONE) });

export const storageSection = (policy: Policy) =>
  z
    .preprocess(
      (settings) => ({ STORAGE_PROVIDER: NONE, ...(settings as object) }),
      z
        .discriminatedUnion("STORAGE_PROVIDER", [r2(policy), fake, none], {
          error: oneOf(PROVIDERS),
        })
        .superRefine(fakeAllowed("STORAGE_PROVIDER", policy))
        .superRefine((settings, context) => {
          if (
            settings.STORAGE_PROVIDER === PROVIDERS[0] &&
            settings.STORAGE_PRIVATE_BUCKET === settings.STORAGE_PUBLIC_BUCKET
          ) {
            context.addIssue({
              code: "custom",
              path: ["STORAGE_PUBLIC_BUCKET"],
              message: "must not be the private bucket: what is public is copied there",
            });
          }
        }),
    )
    .transform((settings) => {
      if (settings.STORAGE_PROVIDER === NONE) return undefined;
      if (settings.STORAGE_PROVIDER === FAKE) return { provider: FAKE } as const;
      return {
        provider: settings.STORAGE_PROVIDER,
        endpoint: settings.STORAGE_ENDPOINT,
        region: settings.STORAGE_REGION,
        accessKeyId: settings.STORAGE_ACCESS_KEY_ID,
        secretAccessKey: settings.STORAGE_SECRET_ACCESS_KEY,
        privateBucket: settings.STORAGE_PRIVATE_BUCKET,
        publicBucket: settings.STORAGE_PUBLIC_BUCKET,
        publicBaseUrl: settings.STORAGE_PUBLIC_BASE_URL.replace(/\/+$/, ""),
      } as const;
    });

export type StorageConfig = z.output<ReturnType<typeof storageSection>>;
