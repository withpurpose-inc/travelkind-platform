import type { Metadata } from "next";
import { wordingMetadata, wordingPage } from "@/features/wording/wording-page";
import { sendPlacementWording } from "./actions";

export const generateMetadata = (): Promise<Metadata> => wordingMetadata("placement");
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default function PlacementWording() {
  return wordingPage("placement", sendPlacementWording);
}
