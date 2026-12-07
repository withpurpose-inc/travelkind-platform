// Who is signed in, and in which role's area: shown in every area's header, so
// that nobody works in an account they did not mean to, with the way to that
// account's own page.
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { rolesCopy } from "./copy";

type Props = Readonly<{
  email: string;
  name?: string;
  // The area's name, where the person holds its role.
  area?: string;
  onAccountPage?: boolean;
}>;

export function SignedInAs({ email, name, area, onAccountPage = false }: Props) {
  return (
    <p className="flex basis-full flex-wrap items-center gap-x-2 text-caption wrap-anywhere wide:-mt-4 wide:justify-end">
      <span>{rolesCopy.signedInAs}</span>
      {name && <span className="font-semibold text-ink">{name}</span>}
      <span className={name ? undefined : "font-semibold text-ink"}>{email}</span>
      {area && <span className="font-semibold text-link">· {area}</span>}
      {/* Not loaded ahead: once signed out it turns the visit away. */}
      <PageLink
        href={routes.account}
        prefetch={false}
        aria-current={onAccountPage ? "page" : undefined}
        className="tap-target justify-center text-link underline"
      >
        {rolesCopy.account}
      </PageLink>
    </p>
  );
}
