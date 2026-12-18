import { AccountLinks, SignedInLine, WhoIsLooking } from "@/features/roles/public-account";
import { publicLinks } from "@/features/site/routes";
import { SiteFrame } from "@/features/site/site-frame";

// The same for everyone, so made ahead of time: the header offers signing in, and
// the browser then says who is signed in.
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <WhoIsLooking>
      <SiteFrame items={publicLinks} extra={<AccountLinks />} note={<SignedInLine />}>
        {children}
      </SiteFrame>
    </WhoIsLooking>
  );
}
