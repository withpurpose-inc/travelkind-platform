// The only part of the web app that uses @travelkind/infra.
// "server-only" fails the build if browser code imports this.
import "server-only";

export {};
