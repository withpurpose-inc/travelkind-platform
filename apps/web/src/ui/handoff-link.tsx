// A link that leads to no page: to another app on the device, or to a file made
// here to be saved. Pages are PageLink's.
import type { ComponentProps } from "react";

const HANDED_ON = ["otpauth:", "data:", "mailto:"];

type Props = ComponentProps<"a"> & Readonly<{ href: string }>;

export function HandoffLink({ href, ...props }: Props) {
  if (!HANDED_ON.some((scheme) => href.startsWith(scheme))) {
    throw new Error("a link to a page is a PageLink");
  }
  return <a {...props} href={href} />;
}
