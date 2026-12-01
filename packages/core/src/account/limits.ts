// Counting an attempt at a step of signing in against its limits (docs/02 §4).
import { SIGN_IN_RATE_LIMITS } from "../identity";
import type { RateLimiter } from "../ports";

type Step = keyof typeof SIGN_IN_RATE_LIMITS;

type Attempt = Readonly<{
  // The address the request came from.
  client: string;
  // Who it is about, where that is known: their email address or user ID.
  person?: string;
}>;

// Whether the attempt is within every limit. They are counted from the client's
// own to the person's from anywhere, and the first to refuse ends it: so what is
// refused to one client uses up nothing of what others may do.
export async function admitAttempt(
  limiter: RateLimiter,
  step: Step,
  { client, person }: Attempt,
): Promise<boolean> {
  const limits = SIGN_IN_RATE_LIMITS[step];
  const key = (...parts: string[]) => JSON.stringify(["sign-in", step, ...parts]);
  if (!(await limiter.admit(key("client", client), limits.client))) return false;
  if (person === undefined) return true;
  const fromClient = key("from-client", person, client);
  if (!(await limiter.admit(fromClient, limits.fromClient))) return false;
  return limiter.admit(key("anywhere", person), limits.anywhere);
}
