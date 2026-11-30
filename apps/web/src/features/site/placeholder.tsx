// A page that is linked from the site but not built yet.
import type { Metadata } from "next";
import { siteCopy } from "./copy";
import { Notice } from "./notice";

type PlaceholderKey = Exclude<keyof typeof siteCopy.placeholders, "backHome">;

export function placeholderRoute(key: PlaceholderKey) {
  const placeholder = siteCopy.placeholders[key];
  const metadata: Metadata = { title: placeholder.title };
  function Page() {
    return <Notice {...placeholder} />;
  }
  return { metadata, Page };
}
