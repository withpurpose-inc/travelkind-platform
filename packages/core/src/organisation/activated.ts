// Telling a Host that their organisation is active (docs/05, `host.activated`).
import { tellHost } from "./tell-host";

export const tellActivated = (dependencies: Parameters<typeof tellHost>[0]) =>
  tellHost(dependencies, "host.activated");
