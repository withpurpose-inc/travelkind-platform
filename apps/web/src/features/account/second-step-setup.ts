// What is shown of a second step being set up, and what is taken back of it.

// What an authenticator app needs, and the codes to keep for when it is lost.
export type SetupShown = Readonly<{ uri: string; backupCodes: ReadonlyArray<string> }>;

// What the setup form's two buttons ask for.
export const SETUP_INTENT = { start: "start", confirm: "confirm" } as const;

const AUTHENTICATOR_ADDRESS = "otpauth://totp/";

// A form is sent back what it showed, and what comes back is not trusted: it is
// shown again, so it has to be of the shape it was and no address to run.
// Anything at all can come back, hence unknown.
export function isSetupShown(given: unknown): given is SetupShown {
  if (typeof given !== "object" || given === null) return false;
  const { uri, backupCodes } = given as Partial<Record<keyof SetupShown, unknown>>;
  return (
    typeof uri === "string" &&
    uri.startsWith(AUTHENTICATOR_ADDRESS) &&
    Array.isArray(backupCodes) &&
    backupCodes.every((code) => typeof code === "string")
  );
}

// The secret an authenticator app takes by hand, for when it can't read the
// address: nothing where the address holds none.
export const keyOf = ({ uri }: SetupShown): string =>
  URL.canParse(uri) ? (new URL(uri).searchParams.get("secret") ?? "") : "";
