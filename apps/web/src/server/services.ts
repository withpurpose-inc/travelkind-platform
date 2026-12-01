// The app's services, for server code. One set per server process, made when
// first needed: the build imports pages without any settings.
import "server-only";
import { createServices, loadConfig, type Services } from "@travelkind/infra";
import { afterResponse } from "./after-response";
import { report } from "./error-reporting";

let services: Services | undefined;

export const getServices = () =>
  (services ??= createServices(loadConfig(process.env), { report, afterResponse }));

// Disconnects. The next use connects again.
export async function closeServices(): Promise<void> {
  const open = services;
  services = undefined;
  await open?.close();
}
