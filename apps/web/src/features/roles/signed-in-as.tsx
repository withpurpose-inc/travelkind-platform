// Who is signed in, and in which role's area: shown in every area's header, so
// that nobody works in an account they did not mean to.
import { rolesCopy } from "./copy";

type Props = Readonly<{
  email: string;
  // The area's name, where the person holds its role.
  area?: string;
}>;

export function SignedInAs({ email, area }: Props) {
  return (
    <p className="flex basis-full flex-wrap items-baseline gap-x-2 text-caption wrap-anywhere wide:-mt-4 wide:justify-end">
      <span>{rolesCopy.signedInAs}</span>
      <span className="font-semibold text-ink">{email}</span>
      {area && <span className="font-semibold text-link">· {area}</span>}
    </p>
  );
}
