import type { Metadata } from "next";
import { wordingMetadata, wordingPage } from "@/features/wording/wording-page";
import { sendOrganisationWording } from "./actions";

export const generateMetadata = (): Promise<Metadata> => wordingMetadata("organisation_details");
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default function OrganisationWording() {
  return wordingPage("organisation_details", sendOrganisationWording);
}
