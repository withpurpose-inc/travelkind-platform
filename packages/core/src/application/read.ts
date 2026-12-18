// Reading applications, each as far as the person may (docs/04): Admin's reads are
// in review.ts, a Host's in candidates.ts, and a Volunteer's own in mine.ts.
import { readCandidates } from "./candidates";
import { readMine } from "./mine";
import { readForAdmin } from "./review";

type Dependencies = Parameters<typeof readCandidates>[0] &
  Parameters<typeof readMine>[0] &
  Parameters<typeof readForAdmin>[0];

export const readApplications = (dependencies: Dependencies) => ({
  ...readCandidates(dependencies),
  ...readMine(dependencies),
  ...readForAdmin(dependencies),
});
