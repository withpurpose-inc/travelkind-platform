// Where a Host is among the three stages of joining. Whoever sees this has made
// an account and shown the address to be theirs.
import { Steps, type Step } from "@/ui/workspace/steps";
import { hostCopy } from "./copy";

const { stages, done } = hostCopy.journey;

export function HostJourney({ active }: Readonly<{ active: boolean }>) {
  const now = active ? 2 : 1;
  const steps = stages.map((title, at): Step => ({
    title,
    state: at < now ? "done" : at === now ? "current" : "upcoming",
  }));
  return <Steps steps={steps} done={done} />;
}
