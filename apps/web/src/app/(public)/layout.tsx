import { SiteFrame } from "@/features/site/site-frame";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return <SiteFrame>{children}</SiteFrame>;
}
