// What someone signed in is offered on the account pages: their areas, and the
// way out.
import { byRank, type Role } from "@travelkind/core";
import { leave } from "@/features/account/actions";
import { accountCopy } from "@/features/account/copy";
import { AREAS } from "@/features/roles/areas";
import { rolesCopy } from "@/features/roles/copy";
import { routes } from "@/features/site/routes";
import { currentVisitor } from "@/server/visitor";
import { ActionLink } from "@/ui/action-link";

// What an account page offers in place of its form to anyone already signed in:
// nothing for someone who is not.
export async function signedInInstead() {
  const visitor = await currentVisitor();
  if (visitor.status === "signed-out") return undefined;
  const roles = visitor.status === "signed-in" ? visitor.actor.roles : [];
  return <SignedIn roles={roles} settingUp={visitor.status === "second-step-setup"} />;
}

type Props = Readonly<{ roles: ReadonlyArray<Role>; settingUp: boolean }>;

function SignedIn({ roles, settingUp }: Props) {
  const { title, setUp, setUpLink, leave: label } = accountCopy.signedIn;
  return (
    <div className="mb-6">
      <h2 className="mb-6 text-heading-narrow font-medium leading-subheading">{title}</h2>
      {settingUp && (
        <>
          <p className="mb-6 text-note">{setUp}</p>
          <div className="mb-6">
            <ActionLink href={routes.secondStep}>{setUpLink}</ActionLink>
          </div>
        </>
      )}
      <ul className="mb-6 flex flex-col gap-3">
        {byRank(roles).map((role) => (
          <li key={role}>
            <ActionLink href={AREAS[role].home} prefetch={false}>
              {rolesCopy.open(AREAS[role].title)}
            </ActionLink>
          </li>
        ))}
      </ul>
      <form action={leave}>
        <button
          type="submit"
          className="tap-target w-full justify-center text-small text-link underline"
        >
          {label}
        </button>
      </form>
    </div>
  );
}
