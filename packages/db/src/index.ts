// Repositories that implement core's data interfaces. Used by infra's wiring only.
export { createDatabase, type Database } from "./client";
export { createNotificationRepository } from "./repositories/notification";
export { createRateLimiter } from "./repositories/rate-limit";
