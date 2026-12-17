// What a Volunteer answers to an offer, or does about an application they have
// sent: declines it, or withdraws it (docs/03 §3). Committing is the fee's.
import type { Actor } from "../identity";
import {
  changeApplication,
  type ApplicationRefusal,
  type ChangeDependencies,
  type Shown,
} from "./change";
import type { Application } from "./model";
import type { LinksTo, TellOfApplication } from "./tell";
import { asVolunteer } from "./within";

export type RespondResult =
  Readonly<{ outcome: "responded"; application: Application }> | ApplicationRefusal;

const EVENTS = { decline: "application.declined", withdraw: "application.withdrawn" } as const;

type Dependencies = ChangeDependencies &
  Readonly<{
    // Told, inside the same transaction, what the Volunteer answered.
    tell: TellOfApplication;
  }>;

export function respondToApplications(dependencies: Dependencies) {
  const { tell, now = () => new Date() } = dependencies;
  const answer =
    <Action extends keyof typeof EVENTS>(action: Action) =>
    (actor: Actor | undefined, shown: Shown, links: LinksTo<(typeof EVENTS)[Action]>) =>
      changeApplication<RespondResult>(dependencies, {
        role: "volunteer",
        within: (_, who) => asVolunteer(who),
        actor,
        shown,
        action,
        async make({ context, write }) {
          const application = await write({ volunteerDecidedAt: now() });
          await tell(context, { event: EVENTS[action], application, links });
          return { outcome: "responded", application };
        },
      });

  return { decline: answer("decline"), withdraw: answer("withdraw") };
}
