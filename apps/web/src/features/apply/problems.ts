// Why an application was not sent.
import type { applyCopy } from "./copy";

export type SendProblem = keyof typeof applyCopy.review.problems;
