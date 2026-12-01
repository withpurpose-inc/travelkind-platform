// Nothing serves the auth library's web addresses (docs/02, ADR-03): the app
// asks it from the server alone, where the app's own rules and limits apply.
import { expect, test } from "./fixtures";

const CALLS = [
  ["GET", "/api/auth/get-session"],
  ["POST", "/api/auth/email-otp/send-verification-otp"],
  ["POST", "/api/auth/sign-in/email-otp"],
  ["POST", "/api/auth/two-factor/enable"],
] as const;

for (const [method, path] of CALLS) {
  test(`${method} ${path} is not served`, async ({ request, baseURL }) => {
    // As the app's own pages would send it, so that it is not turned away first.
    const headers = { origin: new URL(String(baseURL)).origin };
    const answer = await request.fetch(path, { method, headers, data: {} });
    expect(answer.status()).toBe(404);
  });
}
