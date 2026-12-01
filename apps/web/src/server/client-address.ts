// Who a request comes from, as far as the proxy in front says: what limits how
// often anyone may try to sign in (docs/02 §4).
import "server-only";
import { headers } from "next/headers";
import { getServices } from "./services";

// Requests that name nobody are counted together.
export const UNKNOWN_CLIENT = "unknown";

// The last address in the header: the one the proxy in front added. What comes
// before it is whatever the caller wrote.
export const clientIn = (value: string | null): string =>
  value?.split(",").at(-1)?.trim() || UNKNOWN_CLIENT;

export async function requestClient(): Promise<string> {
  const sent = await headers();
  return clientIn(sent.get(getServices().app.clientAddressHeader));
}
