import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { SignInStages } from "@/features/account/stages";
import { AccountEntry } from "../_components/account-entry";
import { FormIntro } from "../_components/form-intro";
import { ModeSwitch } from "../_components/mode-switch";
import { SignInForm } from "../_components/sign-in-form";
import { signedInInstead } from "../_components/signed-in";
import { onlyValue } from "@/server/search-params";

export const metadata: Metadata = { title: accountCopy.titles.signIn };
// Made whole for each request: it depends on who asks, and has to read without
// scripts (docs/02, ADR-01).
export const instant = false;

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  // The page that asked for a sign-in, to go back to: checked when it is used.
  const { next } = await searchParams;
  const back = onlyValue(next);
  const signedIn = await signedInInstead();
  return (
    <AccountEntry>
      {signedIn ?? (
        <>
          <ModeSwitch current="signIn" next={back} />
          <SignInStages at="email" />
          <FormIntro {...accountCopy.signIn} />
          <SignInForm next={back} />
        </>
      )}
    </AccountEntry>
  );
}
