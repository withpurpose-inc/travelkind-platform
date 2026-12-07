// The Admin's second step, through the provider (docs/02, ADR-03). The provider
// limits wrong tries for an account; these limits are the app's, on every call.
import { typedName } from "../identity";
import type { Cookie, SecondStepProof, SecondStepSetup, SentCookies } from "../ports";
import type { AccountDependencies } from "./dependencies";
import { admitAttempt } from "./limits";
import { nameChanged } from "./name-changed";
import { currentSession } from "./session";

type Limited = Readonly<{ outcome: "limited" }>;
type Refused = Readonly<{ outcome: "refused" }>;
// Only someone who has to set the step up may do so.
type Denied = Readonly<{ outcome: "denied" }>;

const LIMITED = { outcome: "limited" } as const;
const REFUSED = { outcome: "refused" } as const;
const DENIED = { outcome: "denied" } as const;

// Completes a sign-in that waits for its second step.
export function passSecondStep({ auth, limiter }: AccountDependencies) {
  return async (
    sent: SentCookies,
    proof: SecondStepProof,
    client: string,
  ): Promise<
    Readonly<{ outcome: "signed-in"; cookies: ReadonlyArray<Cookie> }> | Refused | Limited
  > => {
    // Whose sign-in waits is the provider's to know.
    if (!(await admitAttempt(limiter, "secondStep", { client }))) return LIMITED;
    const cookies = await auth.passSecondStep(sent, proof);
    return cookies ? { outcome: "signed-in", cookies } : REFUSED;
  };
}

export function startSecondStep(dependencies: AccountDependencies) {
  const { auth, limiter } = dependencies;
  const current = currentSession(dependencies);
  return async (
    sent: SentCookies,
    client: string,
  ): Promise<
    Readonly<{ outcome: "started"; setup: SecondStepSetup }> | Denied | Refused | Limited
  > => {
    const session = await current(sent);
    if (session.status !== "second-step-setup") return DENIED;
    const attempt = { client, person: session.userId };
    if (!(await admitAttempt(limiter, "secondStep", attempt))) return LIMITED;
    const setup = await auth.startSecondStep(sent);
    return setup ? { outcome: "started", setup } : REFUSED;
  };
}

// An Admin who has no name may give it with the code. It is kept only once the
// code is right, so that it is no way past the step.
export function confirmSecondStep(dependencies: AccountDependencies) {
  const { auth, limiter, transaction, audit, users } = dependencies;
  const current = currentSession(dependencies);
  return async (
    sent: SentCookies,
    code: string,
    client: string,
    givenName = "",
  ): Promise<
    | Readonly<{ outcome: "confirmed"; cookies: ReadonlyArray<Cookie> }>
    // Said before the code is tried, so that it is not spent on a form that
    // has to be sent again.
    | Readonly<{ outcome: "invalid-name" }>
    | Denied
    | Refused
    | Limited
  > => {
    const session = await current(sent);
    if (session.status !== "second-step-setup") return DENIED;
    const { userId } = session;
    const typed = typedName(givenName);
    if (!typed.ok) return { outcome: "invalid-name" };
    const attempt = { client, person: userId };
    if (!(await admitAttempt(limiter, "secondStep", attempt))) return LIMITED;
    const cookies = await auth.confirmSecondStep(sent, code);
    if (!cookies) return REFUSED;
    const byThem = { actorRole: "admin", actorUserId: userId } as const;
    await transaction.run(async (context) => {
      await audit.record(context, {
        ...byThem,
        action: "user.second_step_set_up",
        entityType: "user",
        entityId: userId,
      });
      const user = await users.find(context, userId);
      // A name they have already is not for this form to change.
      if (!typed.name || !user || user.name !== undefined) return;
      await users.setName(context, user, typed.name);
      await audit.record(context, nameChanged(byThem, userId));
    });
    return { outcome: "confirmed", cookies };
  };
}
