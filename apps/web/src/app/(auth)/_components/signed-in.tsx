// What someone signed in sees here until their dashboard is built.
import { accountCopy } from "@/features/account/copy";
import { currentVisitor } from "@/server/visitor";
import { ACTION_STYLE } from "@/ui/action-style";
import { leave } from "../actions";

// What an account page offers in place of its form to anyone already signed in:
// nothing for someone who is not.
export async function signedInInstead() {
  const visitor = await currentVisitor();
  if (visitor.status === "signed-out") return undefined;
  return <SignedIn settingUp={visitor.status === "second-step-setup"} />;
}

function SignedIn({ settingUp }: Readonly<{ settingUp: boolean }>) {
  const { title, next, setUp, leave: label } = accountCopy.signedIn;
  return (
    <div className="mb-6">
      <h2 className="mb-2.5 text-heading-narrow font-medium leading-subheading">{title}</h2>
      <p className="mb-6 text-note">{settingUp ? setUp : next}</p>
      <form action={leave}>
        <button type="submit" className={`${ACTION_STYLE} w-full`}>
          {label}
        </button>
      </form>
    </div>
  );
}
