// Where a Volunteer stands with one published placement (docs/03 §3): whether
// they may apply, the application they have made, and what the Host asks them.
import type { Actor } from "../identity";
import { applicantQuestionOf, type PlacementRepository } from "../placement";
import type { Transaction, TransactionContext } from "../ports";
import { approachPlacement, type ApproachDependencies } from "./approach";
import type { Application } from "./model";
import { answersAnotherQuestion, questionAnswered } from "./question";

type Dependencies = ApproachDependencies &
  Readonly<{
    transaction: Transaction;
    placements: Pick<PlacementRepository, "findSubmission">;
  }>;

export type Standing =
  | Readonly<{
      outcome: "open";
      // None until they start one.
      application?: Application;
      // For a draft, what the Host asks now; for one sent, what was answered.
      question?: string;
      // A draft answers a question the Host has since changed.
      questionChanged: boolean;
    }>
  | Readonly<{ outcome: "unavailable" }>
  | Readonly<{ outcome: "own_placement" }>
  | Readonly<{ outcome: "denied" }>;

export function applicationStanding(dependencies: Dependencies) {
  const { transaction, placements } = dependencies;

  const standingOf = async (
    context: TransactionContext,
    actor: Actor,
    slug: string,
  ): Promise<Standing> => {
    const found = await approachPlacement(dependencies, context, actor, slug);
    if (found.outcome !== "open") return { outcome: found.outcome };
    const { submission, existing: application } = found;
    const asked = applicantQuestionOf(submission.answers);
    if (!application) return { outcome: "open", question: asked, questionChanged: false };
    const answered = await questionAnswered(placements, context, application);
    if (application.status !== "draft") {
      return { outcome: "open", application, question: answered, questionChanged: false };
    }
    const questionChanged = answersAnotherQuestion(application, answered, asked);
    return { outcome: "open", application, question: asked, questionChanged };
  };

  return (actor: Actor | undefined, slug: string): Promise<Standing> =>
    actor
      ? transaction.run((context) => standingOf(context, actor, slug))
      : Promise.resolve({ outcome: "denied" });
}
