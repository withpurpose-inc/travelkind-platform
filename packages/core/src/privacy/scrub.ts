// What must never reach a log or an error report: addresses, secrets, and the
// links that sign people in (docs/02 §4, ADR-11).
const REMOVED = "[removed]";

// Names under which a value is secret, whatever it looks like.
const SECRET_NAME =
  /pass(word)?|secret|token|authori[sz]ation|cookie|credential|api[-_]?key|link|dsn/i;

// A web address, whole or from its path on. A path starts a word: a "/" within a
// name or after a host does not.
const ADDRESS = /(?:\bhttps?:\/\/|(?<![\w.~%/\\\]@-])\/)[^\s"'<>]*/gi;

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
// A long part of a path, mixing letters and digits, may be a token. A file name
// has a dot, and an ID of the app's own is no secret.
const TOKEN_PART = /(?<=\/)(?=[\w~-]*\d)(?=[\w~-]*[a-z])[\w~-]{20,}(?=\/|$)/gi;

// A web address without what may sign someone in: nothing after its path, and no
// token within it.
function cleanAddress(address: string): string {
  const [path] = address.split(/[?#]/);
  const kept = path.replace(TOKEN_PART, (part) => (UUID.test(part) ? part : REMOVED));
  return path === address ? kept : `${kept}?${REMOVED}`;
}

// An email address. In a web address its "@" may be written as %40. An
// apostrophe may be part of a name, but a quote before one is not. What follows
// the "@" ends at the next one, however it is written: otherwise a text of many
// %40s is read to the end from every one of them, which takes seconds.
const EMAIL =
  /[^\s<>()[\]"',;:\\/=@][^\s<>()[\]",;:\\/=@]{0,127}(?:@|%40)(?:(?!%40)[^\s<>()[\]"',;:\\/@]){1,253}\.[a-z]{2,24}/gi;

// Applied in this order. Every repeat that could be tried from many places in a
// text has a limit: without one, a long text takes time by its length squared.
const RULES: ReadonlyArray<(text: string) => string> = [
  // The name and password of an address such as postgres://name:word@host.
  // The password may itself hold an "@": the last one ends it.
  (text) => text.replace(/\b([a-z][a-z0-9+.-]{0,31}:\/\/)[^\s/?#"']+@/gi, `$1${REMOVED}@`),
  (text) => text.replace(ADDRESS, cleanAddress),
  // A query given without the rest of its address.
  (text) => text.replace(/([?&][\w-]+=)(?!\[removed\])[^&\s"'<>]+/g, `$1${REMOVED}`),
  (text) => text.replace(/\b(Bearer|Basic) +[^\s"',]+/gi, `$1 ${REMOVED}`),
  // The values a failed query was given, over however many lines, up to where a
  // stack trace goes on.
  (text) => text.replace(/\bparams: [\s\S]*?(?=\n {4}at |$)/g, `params: ${REMOVED}`),
  (text) => text.replace(EMAIL, "[email]"),
];

export const scrubText = (text: string): string =>
  RULES.reduce((cleaned, rule) => rule(cleaned), text);

const isPlain = (value: object) => {
  const prototype: object | null = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

// Any value at all may be in a report, so it is looked through as unknown.
function walk(value: unknown, within: ReadonlySet<object>): unknown {
  if (typeof value === "string") return scrubText(value);
  if (typeof value !== "object" || value === null) return value;
  if (within.has(value)) return "[circular]";
  const inside = new Set(within).add(value);
  if (Array.isArray(value)) return value.map((each) => walk(each, inside));
  // An error held in the data may carry what it was given.
  if (value instanceof Error) return rebuild(value, new Set());
  if (!isPlain(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, each]) => [
      name,
      SECRET_NAME.test(name) && each !== undefined ? REMOVED : walk(each, inside),
    ]),
  );
}

// The same data with everything private taken out. The value given is unchanged.
export const scrubValue = <Value>(value: Value): Value => walk(value, new Set()) as Value;

function rebuild(error: Error, within: ReadonlySet<Error>): Error {
  const inside = new Set(within).add(error);
  const { cause } = error;
  const cleaned = new Error(scrubText(error.message), {
    // A chain that comes back on itself ends there.
    cause: cause instanceof Error && !inside.has(cause) ? rebuild(cause, inside) : undefined,
  });
  cleaned.name = error.name;
  cleaned.stack = error.stack && scrubText(error.stack);
  return cleaned;
}

// The same error, fit to be kept: its words and those of its causes scrubbed, and
// nothing else it carried.
export const scrubError = (error: Error): Error => rebuild(error, new Set());
