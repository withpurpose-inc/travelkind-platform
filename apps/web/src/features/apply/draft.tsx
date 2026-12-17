// What the pages of a draft share: what each is drawn from, the stage its
// answers are needed for, and the word that the Host's question has changed.
import type { Application, Form, Stage } from "@travelkind/core";
import { Banner } from "@/ui/workspace/banner";
import { applyCopy } from "./copy";

// The answers a draft must have before it can be sent.
export const SENDING: Stage = "application_submission";

export type DraftProps = Readonly<{
  slug: string;
  // The application form as this placement asks it.
  form: Form;
  application: Application;
  // The Host's question, as the form shows it.
  question?: string;
  // The draft answers the question as it was.
  questionChanged: boolean;
}>;

type Change = Pick<DraftProps, "question" | "questionChanged">;

export function QuestionChanged({ question, questionChanged }: Change) {
  if (!questionChanged || question === undefined) return null;
  return (
    <Banner tone="attention" title={question}>
      {applyCopy.editor.questionChanged}
    </Banner>
  );
}
