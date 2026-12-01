// The library refuses with an error of the 400s. Anything else that goes wrong
// is a failure, and is not mistaken for a refusal.
import { APIError } from "better-auth/api";

export async function unlessRefused<Answer>(call: Promise<Answer>): Promise<Answer | undefined> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof APIError && error.statusCode >= 400 && error.statusCode < 500) {
      return undefined;
    }
    throw error;
  }
}
