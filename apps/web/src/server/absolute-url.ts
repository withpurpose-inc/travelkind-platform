// The full address of a page, as an email has to carry it.
import "server-only";
import { getServices } from "./services";

export const absoluteUrl = (route: string): string =>
  new URL(route, getServices().app.url).toString();
