// The app's own address, where people reach it.
import { z } from "zod";
import { required } from "./fields";
import type { Policy } from "./policy";

const WEB = ["http:", "https:"];
const NOT_AN_ADDRESS = "must be an http:// or https:// address with nothing after the host";

// A scheme, a host and perhaps a port: no path, query or sign-in.
const isOrigin = (address: string) => {
  if (!URL.canParse(address)) return false;
  const { protocol, origin, href } = new URL(address);
  return WEB.includes(protocol) && href === `${origin}/`;
};

export const appSection = (policy: Policy) =>
  z
    .object({
      APP_URL: required()
        .refine(isOrigin, { error: NOT_AN_ADDRESS, abort: true })
        .refine((address) => !policy.secureTransport || new URL(address).protocol === "https:", {
          error: "must be https outside local and ci",
        }),
    })
    .transform((settings) => ({ url: new URL(settings.APP_URL).origin }));
