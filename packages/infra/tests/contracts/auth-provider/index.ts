// What every adapter of core's AuthProvider must do (ADR-03).
import { ADDRESS_CASES } from "./address";
import { CHALLENGE_CASES } from "./challenge";
import { CODE_CASES } from "./codes";
import { RESET_CASES } from "./reset";
import { SETUP_CASES } from "./second-step";
import { SESSION_CASES } from "./sessions";

export const AUTH_CASES = [
  ...CODE_CASES,
  ...SESSION_CASES,
  ...SETUP_CASES,
  ...CHALLENGE_CASES,
  ...RESET_CASES,
  ...ADDRESS_CASES,
];
