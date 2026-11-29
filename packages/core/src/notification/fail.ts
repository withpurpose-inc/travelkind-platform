// Giving up a message whose attempts ran out.
import { recordDelivery, type Records } from "./record";

// Says whether it was marked, which it is not when something else has settled it.
export const failNotification = (records: Records, id: string): Promise<boolean> =>
  recordDelivery(records, id, { status: "failed" });
