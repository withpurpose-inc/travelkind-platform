// The headers the proxy puts on answers (docs/02 §4).
import "server-only";
import { loadConfig } from "@travelkind/infra";

type Surroundings = Readonly<{
  // Where errors are reported, if anywhere.
  dsn?: string;
  development: boolean;
}>;

type HeaderList = ReadonlyArray<readonly [name: string, value: string]>;

// Two years. It binds the app's own host only: whether the domain's other hosts
// are all encrypted is not the app's to say.
const ENCRYPTED_SECONDS = 2 * 365 * 24 * 60 * 60;

// What a page may use. Scripts and styles written into a page are allowed because
// Next.js writes them, and refusing them would need every page rendered anew for
// each visit, which Cache Components rules out.
function contentPolicy({ dsn, development }: Surroundings): string {
  const own = "'self'";
  const inline = "'unsafe-inline'";
  const directives = {
    "default-src": [own],
    // React builds error details from text in development alone.
    "script-src": [own, inline, ...(development ? ["'unsafe-eval'"] : [])],
    "style-src": [own, inline],
    "connect-src": [own, ...(dsn ? [new URL(dsn).origin] : [])],
    "object-src": ["'none'"],
    "base-uri": [own],
    "form-action": [own],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, allowed]) => `${name} ${allowed.join(" ")}`)
    .join("; ");
}

export const headerList = (surroundings: Surroundings): HeaderList => [
  ["Content-Security-Policy", contentPolicy(surroundings)],
  ["Strict-Transport-Security", `max-age=${ENCRYPTED_SECONDS}`],
  ["X-Content-Type-Options", "nosniff"],
];

let headers: HeaderList | undefined;

// For the settings the app runs with, which are read as it first answers: a build
// serves every environment.
export const securityHeaders = (): HeaderList =>
  (headers ??= headerList({
    dsn: loadConfig(process.env).errorReporting.dsn,
    development: process.env.NODE_ENV === "development",
  }));
