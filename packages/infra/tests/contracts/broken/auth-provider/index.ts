// Auth providers broken in one way each, to prove the contract notices.
import { BROKEN_ADDRESS } from "./address";
import { BROKEN_CHALLENGE } from "./challenge";
import { BROKEN_CODES } from "./codes";
import { BROKEN_RESET } from "./reset";
import { BROKEN_SETUP } from "./second-step";
import { BROKEN_SECURITY } from "./security";
import { BROKEN_SESSIONS } from "./sessions";

export const BROKEN_AUTH_PROVIDERS = {
  ...BROKEN_CODES,
  ...BROKEN_SESSIONS,
  ...BROKEN_SETUP,
  ...BROKEN_CHALLENGE,
  ...BROKEN_RESET,
  ...BROKEN_ADDRESS,
  ...BROKEN_SECURITY,
};
