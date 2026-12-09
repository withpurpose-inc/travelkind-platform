// Which status the address narrows the queue to: one the queue holds, or none.
import { QUEUED_STATUSES, type PlacementStatus } from "@travelkind/core";

export const queueStatusOf = (asked: string | string[] | undefined): PlacementStatus | undefined =>
  QUEUED_STATUSES.find((status) => status === asked);
