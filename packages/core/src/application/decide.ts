// What a Host decides on an application that was sent: selects the Volunteer, or
// does not, and says why (docs/03 §3).
import { FIELD_TYPE_RULES, type Finding } from "../content";
import type { Actor } from "../identity";
import {
  changeApplication,
  type ApplicationRefusal,
  type ChangeDependencies,
  type Shown,
} from "./change";
import type { Application } from "./model";
import { mayDecide } from "./policy";
import type { LinksTo, TellOfApplication } from "./tell";
import { asHost, type Organisations } from "./within";

type Dependencies = ChangeDependencies &
  Readonly<{
    organisations: Organisations;
    // Told, inside the same transaction, what was decided.
    tell: TellOfApplication;
  }>;

export type DecideResult =
  | Readonly<{ outcome: "decided"; application: Application }>
  // The message is missing, or longer than a message may be.
  | Readonly<{ outcome: "refused"; findings: ReadonlyArray<Finding> }>
  | ApplicationRefusal;

const rules = FIELD_TYPE_RULES.long_text;

const EVENTS = { select: "application.selected", not_select: "application.not_selected" } as const;

type Decision = keyof typeof EVENTS;

export function decideOnApplications(dependencies: Dependencies) {
  const { organisations, tell, now = () => new Date() } = dependencies;

  // `typed` is what was in the box: an offer takes a message, and may go without.
  const decide =
    <Action extends Decision>(action: Action) =>
    (
      actor: Actor | undefined,
      shown: Shown,
      typed: string,
      links: LinksTo<(typeof EVENTS)[Action]>,
    ) => {
      const message = rules.read(typed);
      const text = typeof message === "string" ? message : undefined;
      const problem = text === undefined ? undefined : rules.problem(text);
      const findings: Finding[] = [];
      if (problem) findings.push({ key: "message", problem });
      if (action === "not_select" && text === undefined) {
        findings.push({ key: "message", problem: "required" });
      }
      return changeApplication<DecideResult>(dependencies, {
        role: "host_member",
        within: (context, who) => asHost(organisations, context, who, mayDecide),
        actor,
        shown,
        action,
        async make({ context, write }) {
          if (findings.length > 0) return { outcome: "refused", findings };
          const application = await write({ decisionMessage: text, hostDecidedAt: now() });
          await tell(context, {
            event: EVENTS[action],
            application,
            links,
            // A refusal is explained in the message; an offer is read in the app.
            toVolunteer: action === "not_select" ? text : undefined,
          });
          return { outcome: "decided", application };
        },
      });
    };

  return { select: decide("select"), notSelect: decide("not_select") };
}
