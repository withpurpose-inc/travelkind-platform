// What a signed-in person does to keep their account safe (docs/02, ADR-03):
// signing other devices out, and for an Admin, changing the second step, which
// they prove once more first.
import { byRank, typedCode, type Role } from "../identity";
import type { SecondStepProof, SentCookies } from "../ports";
import type { AccountDependencies } from "./dependencies";
import { admitAttempt } from "./limits";
import { currentSession } from "./session";

type Who = Readonly<{ userId: string; role: Role }>;

async function signedInWith(
  dependencies: AccountDependencies,
  sent: SentCookies,
): Promise<Who | undefined> {
  const current = await currentSession(dependencies)(sent);
  if (current.status !== "signed-in") return undefined;
  const [role] = byRank(current.actor.roles);
  return role && { userId: current.actor.userId, role };
}

const record = ({ transaction, audit }: AccountDependencies, who: Who, action: string) =>
  transaction.run((context) =>
    audit.record(context, {
      actorRole: who.role,
      actorUserId: who.userId,
      action,
      entityType: "user",
      entityId: who.userId,
    }),
  );

export function signOutElsewhere(dependencies: AccountDependencies) {
  return async (sent: SentCookies): Promise<Readonly<{ outcome: "done" | "denied" }>> => {
    const who = await signedInWith(dependencies, sent);
    if (!who || !(await dependencies.auth.endOtherSessions(sent))) return { outcome: "denied" };
    await record(dependencies, who, "user.other_sessions_ended");
    return { outcome: "done" };
  };
}

// A code from the authenticator app is all digits. Anything else typed is taken
// as a backup code, so that one box serves for both.
function proofFrom(typed: string): SecondStepProof {
  const code = typedCode(typed);
  return code ? { kind: "authenticator", code } : { kind: "backup", code: typed.trim() };
}

type Refusal = Readonly<{ outcome: "refused" | "limited" | "denied" }>;

// Does what asks for the second step again, within the limits on trying it. Only
// an Admin has one, and one signed in has passed it.
async function withProof<Done>(
  dependencies: AccountDependencies,
  { sent, code, client }: Readonly<{ sent: SentCookies; code: string; client: string }>,
  action: string,
  change: (proof: SecondStepProof) => Promise<Done | undefined>,
): Promise<Readonly<{ outcome: "done"; done: Done }> | Refusal> {
  const who = await signedInWith(dependencies, sent);
  if (who?.role !== "admin") return { outcome: "denied" };
  const attempt = { client, person: who.userId };
  if (!(await admitAttempt(dependencies.limiter, "secondStep", attempt))) {
    return { outcome: "limited" };
  }
  const done = await change(proofFrom(code));
  if (done === undefined) return { outcome: "refused" };
  await record(dependencies, who, action);
  return { outcome: "done", done };
}

export function newBackupCodes(dependencies: AccountDependencies) {
  return (sent: SentCookies, code: string, client: string) =>
    withProof(dependencies, { sent, code, client }, "user.backup_codes_renewed", (proof) =>
      dependencies.auth.renewBackupCodes(sent, proof),
    );
}

// Takes the second step away, for a new one to be set up: until it is, an Admin
// may do nothing else.
export function replaceSecondStep(dependencies: AccountDependencies) {
  return (sent: SentCookies, code: string, client: string) =>
    withProof(dependencies, { sent, code, client }, "user.second_step_removed", async (proof) =>
      (await dependencies.auth.removeSecondStep(sent, proof)) ? true : undefined,
    );
}
