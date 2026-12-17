// Where a Host is among the three stages of joining. Whoever sees this has made
// an account and shown the address to be theirs.
import { Steps, stepsAt } from "@/ui/steps";
import { hostCopy } from "./copy";

const { stages, done } = hostCopy.journey;

export function HostJourney({ active }: Readonly<{ active: boolean }>) {
  return <Steps steps={stepsAt(stages, active ? 2 : 1)} done={done} />;
}
