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
import type { ApplicationAction } from "./state";
import { asVolunteer } from "./within";

export type RespondResult =
  Readonly<{ outcome: "responded"; application: Application }> | ApplicationRefusal;

export function respondToApplications(dependencies: ChangeDependencies) {
  const { now = () => new Date() } = dependencies;
  const answer =
    (action: Extract<ApplicationAction, "decline" | "withdraw">) =>
    (actor: Actor | undefined, shown: Shown) =>
      changeApplication<RespondResult>(dependencies, {
        role: "volunteer",
        within: (_, who) => asVolunteer(who),
        actor,
        shown,
        action,
        async make({ write }) {
          return {
            outcome: "responded",
            application: await write({ volunteerDecidedAt: now() }),
          };
        },
      });

  return { decline: answer("decline"), withdraw: answer("withdraw") };
}
