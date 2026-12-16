// Rules about applications that a server setting turns on (docs/03 §3).
import { z } from "zod";
import { wholeNumber } from "./fields";

const MAX_LIMIT = 100;

// PROVISIONAL (O10): the most applications a Volunteer may have sent and open at
// once. Left out, there is no limit.
export const applicationLimitSection = z
  .object({ MAX_ACTIVE_APPLICATIONS: wholeNumber(MAX_LIMIT).optional() })
  .transform(({ MAX_ACTIVE_APPLICATIONS: maxActive }) => ({ maxActive }));
