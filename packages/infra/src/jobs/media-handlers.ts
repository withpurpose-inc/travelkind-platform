// The jobs that keep the public image files to what is published (docs/03 §2).
import { unsharePublicly, type JobHandlers } from "@travelkind/core";

type Dependencies = Parameters<typeof unsharePublicly>[0] &
  Readonly<{
    // Told of public copies that could not be removed.
    report: (error: Error) => void;
  }>;

export function mediaHandlers({
  report,
  ...work
}: Dependencies): Pick<JobHandlers, "media.unpublish" | "media.unpublish.failed"> {
  return {
    "media.unpublish": ({ data }) => unsharePublicly(work, data.placementId),
    "media.unpublish.failed": async ({ data }) => {
      report(new Error(`Public images of placement ${data.placementId} were not removed`));
    },
  };
}
