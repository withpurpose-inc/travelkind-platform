// Repositories that implement core's data interfaces. Used by infra's wiring only.
export { createDatabase, type Database } from "./client";
export { createHealthDatabase } from "./health";
export { createAuthIdentityRepository } from "./repositories/auth-identity";
export { createContentRepository } from "./repositories/content";
export { createFormRepository } from "./repositories/form";
export { createNotificationRepository } from "./repositories/notification";
export { createRateLimiter } from "./repositories/rate-limit";
export { createUserRepository } from "./repositories/user";
export { writeFictionalRecords } from "./seed/write";
