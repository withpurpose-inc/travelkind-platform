// What the forms' tests put in place of Next.js's headers and redirect and of the
// services. Imported first by each, so that these stand in before anything else is
// loaded. Apart from forms-support, which reads the modules these stand in for.
import { beforeEach, vi } from "vitest";
import { newRequest, nextHeaders, request } from "./request";

// The address the forms are sent from.
export const CLIENT = "203.0.113.7";

class Redirected extends Error {
  readonly to: string;

  constructor(to: string) {
    super(`redirected to ${to}`);
    this.to = to;
  }
}

// The use cases the forms ask of core.
export const account = {
  register: vi.fn(),
  askForCode: vi.fn(),
  confirmCode: vi.fn(),
  signOut: vi.fn(),
  currentSession: vi.fn(),
  passSecondStep: vi.fn(),
  startSecondStep: vi.fn(),
  confirmSecondStep: vi.fn(),
};

vi.mock("next/headers", () => nextHeaders);
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirected(to);
  },
}));
vi.mock("@/server/services", () => ({
  getServices: () => ({
    app: { url: "https://app.example.test", clientAddressHeader: "x-real-ip" },
    account,
  }),
}));

// Each case is a request of its own, from one client, with a session cookie held.
beforeEach(() => {
  newRequest();
  request.headers.set("x-real-ip", CLIENT);
  request.jar.set("session", "old");
  vi.resetAllMocks();
});
