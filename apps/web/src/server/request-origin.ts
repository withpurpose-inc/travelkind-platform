// Turning away changes asked for by other sites (docs/02 §4). Server Actions are
// checked by Next.js as well: this covers routes, and whatever is added next.
import "server-only";

const ONLY_ASKING = new Set(["GET", "HEAD", "OPTIONS"]);

// Called by other services rather than browsers, and each proves who it is in its
// own way. A path ending in "/" stands for all that is under it.
const OWN_PROOF = ["/api/jobs/run", "/api/webhooks/"];

const provesItself = (path: string) =>
  OWN_PROOF.some((open) => (open.endsWith("/") ? path.startsWith(open) : path === open));

// The host the request was sent to: as a proxy in front saw it, if there is one.
const askedHost = ({ headers }: Request) =>
  (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0].trim();

// Whether a host names the same place as an origin does, where one may spell out
// the usual port or use capitals.
function isHostOf(origin: URL, host: string) {
  const asked = `${origin.protocol}//${host}`;
  return URL.canParse(asked) && new URL(asked).host === origin.host;
}

// Browsers name the sending site on every request that changes something, and a
// page can't change what they name.
export function isForeignWrite(request: Request): boolean {
  if (ONLY_ASKING.has(request.method)) return false;
  if (provesItself(new URL(request.url).pathname)) return false;
  const origin = request.headers.get("origin");
  const host = askedHost(request);
  if (!origin || !host || !URL.canParse(origin)) return true;
  return !isHostOf(new URL(origin), host);
}
