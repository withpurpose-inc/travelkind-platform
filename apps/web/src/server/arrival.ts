// Where someone just signed in goes (docs/04).
import "server-only";
import { landingPath } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { getServices } from "./services";
import { sentCookies } from "./session-cookies";

// Asked with the cookies just set: the request's own still show the old ones.
export async function arrival(asked: string | undefined): Promise<string> {
  const visitor = await getServices().account.currentSession(await sentCookies());
  if (visitor.status === "second-step-setup") return routes.secondStep;
  if (visitor.status === "signed-out") return routes.signIn;
  return landingPath(visitor.actor.roles, asked);
}
