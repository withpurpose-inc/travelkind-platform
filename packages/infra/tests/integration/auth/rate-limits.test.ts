// The library limits only requests to its web addresses, which the app serves
// none of (docs/02, ADR-03). So the app has to limit what it asks of it.
import { describe, expect, it, vi } from "vitest";
import { createAuthFixture } from "./fixture";

// The library switches its limits on in production alone, and reads which this
// is as it loads.
vi.hoisted(() => {
  process.env.NODE_ENV = "production";
});

const fixture = await createAuthFixture();
const REQUESTS = 8;

describe("the library's limits, as in production", () => {
  it("stop repeated requests to its web address", async () => {
    const { baseURL } = fixture.settings;
    const { email } = await fixture.register();
    const statuses: number[] = [];
    for (let request = 0; request < REQUESTS; request += 1) {
      const answer = await fixture.auth.handler(
        new Request(`${baseURL}/api/auth/email-otp/send-verification-otp`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: baseURL },
          body: JSON.stringify({ email, type: "sign-in" }),
        }),
      );
      statuses.push(answer.status);
    }
    expect(statuses).toEqual([200, 200, 200, 429, 429, 429, 429, 429]);
    expect(fixture.codesFor(email)).toHaveLength(3);
  });

  it("stop nothing the server asks", async () => {
    const { email } = await fixture.register();
    for (let request = 0; request < REQUESTS; request += 1) await fixture.askForCode(email);
    expect(fixture.codesFor(email)).toHaveLength(REQUESTS);
  });
});
