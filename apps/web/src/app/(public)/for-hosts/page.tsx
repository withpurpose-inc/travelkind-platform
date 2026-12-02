import type { Metadata } from "next";
import { siteCopy } from "@/features/site/copy";
import { HostIntro } from "./_components/intro";
import { HostJourney } from "./_components/journey";
import { HostPractical } from "./_components/practical";

const { title, description } = siteCopy.hosts;

export const metadata: Metadata = { title, description };

export default function ForHosts() {
  return (
    <>
      <HostIntro />
      <HostJourney />
      <HostPractical />
    </>
  );
}
