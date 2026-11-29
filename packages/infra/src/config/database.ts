// The PostgreSQL connection (ADR-02).
import { z } from "zod";
import { oneOf, required } from "./fields";
import type { Policy } from "./policy";

const PROTOCOLS = ["postgres:", "postgresql:"];
const ENCRYPTED_MODES = ["require", "verify-ca", "verify-full"];

const isPostgres = (address: string) =>
  URL.canParse(address) && PROTOCOLS.includes(new URL(address).protocol);

// Every sslmode given must encrypt: a repeated one may override the first.
const isEncrypted = (address: string) => {
  const modes = new URL(address).searchParams.getAll("sslmode");
  return modes.length > 0 && modes.every((mode) => ENCRYPTED_MODES.includes(mode));
};

export const databaseSection = (policy: Policy) =>
  z
    .object({
      DATABASE_URL: required()
        .refine(isPostgres, {
          error: "must be a postgres:// or postgresql:// address",
          abort: true,
        })
        .refine((address) => !policy.secureTransport || isEncrypted(address), {
          error: `outside local and ci, sslmode ${oneOf(ENCRYPTED_MODES)}`,
        }),
    })
    .transform((settings) => ({ url: settings.DATABASE_URL }));
