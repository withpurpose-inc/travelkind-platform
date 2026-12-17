// What a placement's submit form is told when it was refused, and what it is sent to.
import type * as forms from "@/features/forms/state";

// It was not submitted: answers are missing, or it changed since it was shown.
type Problem = "incomplete" | "stale";

export type SubmitState = forms.SubmitState<Problem>;

export type SubmitAction = forms.SubmitAction<Problem>;
