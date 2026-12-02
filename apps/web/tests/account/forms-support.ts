// What the tests of the account's forms share.
import { expect } from "vitest";
import { PENDING_COOKIE } from "@/server/pending-sign-in";
import { request } from "./request";

export { CLIENT } from "./forms-mocks";
export const cookie = (name: string, value: string) =>
  ({ name, value, path: "/", httpOnly: true, secure: true, sameSite: "lax" }) as const;

export { formWith } from "../form-data";
export const pending = (value: string) => request.jar.set(PENDING_COOKIE, value);
export const kept = () => request.jar.get(PENDING_COOKIE);
export const goesTo = (to: string, sending: Promise<unknown>) =>
  expect(sending).rejects.toMatchObject({ to });
