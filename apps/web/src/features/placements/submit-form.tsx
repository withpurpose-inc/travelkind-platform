// The button that sends a placement to TravelKind, and what it says when that was
// refused.
import { SubmitRecord } from "@/features/forms/submit-record";
import { placementsCopy } from "./copy";
import type { SubmitAction } from "./submit-state";

const { preview } = placementsCopy;

type Props = Readonly<{
  action: SubmitAction;
  // The placement as it is shown: a change made since refuses the submission.
  recordVersion: number;
  // Whether answers are missing: they are listed on the page.
  incomplete: boolean;
  sendingLabel: string;
}>;

export function SubmitPlacement({ incomplete, ...props }: Props) {
  return (
    <SubmitRecord
      {...props}
      disabled={incomplete}
      problems={preview.problems}
      label={preview.submit}
    />
  );
}
