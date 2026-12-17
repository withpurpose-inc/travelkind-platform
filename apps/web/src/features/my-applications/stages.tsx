// How far an application has come. One that ended short of the fee has no stages
// left to show.
import type { ApplicationStatus } from "@travelkind/core";
import { Steps, stepsAt } from "@/ui/steps";
import { myApplicationsCopy } from "./copy";

const { stages } = myApplicationsCopy;
const ORDER = ["applied", "selected", "committed", "paid"] as const;

// How many of them are behind, by status.
const DONE: Readonly<Partial<Record<ApplicationStatus, number>>> = {
  submitted: 1,
  selected: 2,
  committed: 3,
  paid: 4,
};

export function Stages({ status }: Readonly<{ status: ApplicationStatus }>) {
  const done = DONE[status];
  if (done === undefined) return null;
  return (
    <nav aria-label={stages.label} className="mb-6">
      <Steps
        across
        done={stages.done}
        steps={stepsAt(
          ORDER.map((each) => stages[each]),
          done,
        )}
      />
    </nav>
  );
}
