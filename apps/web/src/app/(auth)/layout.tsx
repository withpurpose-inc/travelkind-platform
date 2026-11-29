import { SiteFrame } from "@/features/site/site-frame";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <SiteFrame>{children}</SiteFrame>;
}
