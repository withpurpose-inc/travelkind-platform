// Telling a Host that the details are complete (docs/05, `organisation.details_completed`).
import { tellHost } from "./tell-host";

export const tellDetailsCompleted = (dependencies: Parameters<typeof tellHost>[0]) =>
  tellHost(dependencies, "organisation.details_completed");
