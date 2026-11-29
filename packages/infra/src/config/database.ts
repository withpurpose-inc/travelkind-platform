// The PostgreSQL connection (ADR-02).
import { z } from "zod";
import { oneOf, required, wholeNumber } from "./fields";
import type { Policy } from "./policy";

const PROTOCOLS = ["postgres:", "postgresql:"];
const ENCRYPTED_MODES = ["require", "verify-ca", "verify-full"];
// Hosts limit connections, so one process takes a modest share unless told.
const DEFAULT_POOL_SIZE = 10;
const MAX_POOL_SIZE = 100;

// The host is in the address itself, or in ?host= for a local socket.
const isPostgres = (address: string) => {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname, searchParams } = new URL(address);
  return PROTOCOLS.includes(protocol) && Boolean(hostname || searchParams.get("host"));
};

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
          error: "must be a postgres:// or postgresql:// address that names a host",
          abort: true,
        })
        .refine((address) => !policy.secureTransport || isEncrypted(address), {
          error: `outside local and ci, sslmode ${oneOf(ENCRYPTED_MODES)}`,
        }),
      DATABASE_POOL_SIZE: wholeNumber(MAX_POOL_SIZE).default(DEFAULT_POOL_SIZE),
    })
    .transform((settings) => ({
      url: settings.DATABASE_URL,
      poolSize: settings.DATABASE_POOL_SIZE,
    }));
