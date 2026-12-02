// What the tests of the account's forms share.
import { expect } from "vitest";
import { PENDING_COOKIE } from "@/server/pending-sign-in";
import { request } from "./request";

export { CLIENT } from "./forms-mocks";
export const cookie = (name: string, value: string) =>
  ({ name, value, path: "/", httpOnly: true, secure: true, sameSite: "lax" }) as const;

export const formWith = (fields: Record<string, string | Blob>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};
export const pending = (value: string) => request.jar.set(PENDING_COOKIE, value);
export const kept = () => request.jar.get(PENDING_COOKIE);
export const goesTo = (to: string, sending: Promise<unknown>) =>
  expect(sending).rejects.toMatchObject({ to });
