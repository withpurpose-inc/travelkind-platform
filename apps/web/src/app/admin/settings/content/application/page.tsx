import type { Metadata } from "next";
import { wordingMetadata, wordingPage } from "@/features/wording/wording-page";
import { sendApplicationWording } from "./actions";

export const generateMetadata = (): Promise<Metadata> => wordingMetadata("application");
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default function ApplicationWording() {
  return wordingPage("application", sendApplicationWording);
}
