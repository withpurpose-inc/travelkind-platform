// What someone signed in is offered on the account pages in place of the way in:
// their areas, and the way out. One with a role is sent past the pages that sign
// in before they are made (server/area-gate.ts), so meets this on the page an
// invitation opens.
import { byRank, type Role } from "@travelkind/core";
import { leave } from "@/features/account/actions";
import { accountCopy } from "@/features/account/copy";
import { AREAS } from "@/features/roles/areas";
import { rolesCopy } from "@/features/roles/copy";
import { routes } from "@/features/site/routes";
import { currentVisitor } from "@/server/visitor";
import { ActionLink } from "@/ui/action-link";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { LinkCards } from "@/ui/link-cards";

// What an account page offers in place of the way in to anyone already signed in:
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
  const areas = byRank(roles).map((role) => ({
    href: AREAS[role].home,
    label: rolesCopy.open(AREAS[role].title),
  }));
  return (
    <div>
      <h2 className="mb-6 text-heading-narrow font-medium leading-subheading">{title}</h2>
      {settingUp && (
        <>
          <p className="mb-4 text-small">{setUp}</p>
          <div className="mb-4">
            <ActionLink href={routes.secondStep}>{setUpLink}</ActionLink>
          </div>
        </>
      )}
      {areas.length > 0 && (
        <div className="mb-4">
          <LinkCards links={areas} />
        </div>
      )}
      <form action={leave}>
        <button type="submit" className={`${SECONDARY_STYLE} w-full wide:w-auto`}>
          {label}
        </button>
      </form>
    </div>
  );
}
