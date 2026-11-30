// Whether the app, and the sending of its messages, are well: what hosts and
// monitors ask (ADR-08, ADR-09).
import { isDeliveryStalled, type DeliveryWatch } from "@travelkind/core";

type Dependencies = Readonly<{
  database: Readonly<{ ping: () => Promise<void>; deliveries: DeliveryWatch }>;
  // Told why a check could not be made.
  report: (error: Error) => void;
}>;

export function createHealthChecks({ database, report }: Dependencies) {
  // A check that can't be made is a check failed.
  const passes = async (check: () => Promise<boolean>) => {
    try {
      return await check();
    } catch (error) {
      report(error as Error);
      return false;
    }
  };
  return {
    // The app reaches its database.
    isUp: () =>
      passes(async () => {
        await database.ping();
        return true;
      }),
    // No message has waited too long to be sent.
    isDelivering: () => passes(async () => !(await isDeliveryStalled(database.deliveries))),
  };
}
