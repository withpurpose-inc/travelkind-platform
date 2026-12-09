// What an image form tells of what came of it.
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { placementsCopy } from "../copy";
import type { ImageFormState } from "../image-state";

const { images } = placementsCopy;

export function ImageMessage({
  state,
  faultId,
}: Readonly<{ state: ImageFormState; faultId: string }>) {
  return (
    <>
      <DoneMessage>{state.saved ? images.saved : undefined}</DoneMessage>
      <FaultMessage id={faultId}>{state.problem && images.problems[state.problem]}</FaultMessage>
    </>
  );
}
