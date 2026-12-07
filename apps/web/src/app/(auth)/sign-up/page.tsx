import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { SignInStages } from "@/features/account/stages";
import { AccountEntry } from "../_components/account-entry";
import { FormIntro } from "../_components/form-intro";
import { ModeSwitch } from "../_components/mode-switch";
import { RegisterForm } from "../_components/register-form";
import { signedInInstead } from "../_components/signed-in";

export const metadata: Metadata = { title: accountCopy.titles.signUp };
// Made whole for each request: it depends on who asks and on the address's
// role, and has to read without scripts (docs/02, ADR-01).
export const instant = false;

export default async function SignUp({ searchParams }: PageProps<"/sign-up">) {
  const { role } = await searchParams;
  const signedIn = await signedInInstead();
  return (
    <AccountEntry>
      {signedIn ?? (
        <>
          <ModeSwitch current="signUp" />
          <SignInStages at="email" />
          <FormIntro {...accountCopy.register} />
          {/* Links that say "?role=host" open with the Host role chosen. */}
          <RegisterForm chosen={role === "host" ? "host_member" : "volunteer"} />
        </>
      )}
    </AccountEntry>
  );
}
