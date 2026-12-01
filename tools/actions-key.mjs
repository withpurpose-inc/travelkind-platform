// The key Next.js seals Server Actions with, and names them by (docs/02, ADR-09).
// Builds given the same key serve each other's forms. Nothing here repeats it.
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";

export const KEY_VARIABLE = "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY";
// The image build's secret, and the argument that goes with it.
export const SECRET_ID = "actions_key";
// Its name says nothing of a key, which Docker's checks would take for a secret.
export const MARK_VARIABLE = "ACTIONS_MARK";
const HOW_TO_MAKE_ONE = "openssl rand -base64 32";
// The sizes of AES key, in bytes, that Next.js takes.
const KEY_BYTES = [16, 24, 32];

// A hash of the key. Docker builds again when an argument changes, as it doesn't
// when a secret does, and the hash gives nothing of the key away.
export const markOf = (key) => createHash("sha256").update(key).digest("hex");

export function checkKey(key) {
  const bytes = Buffer.from(key, "base64");
  if (bytes.toString("base64") !== key || !KEY_BYTES.includes(bytes.length)) {
    throw new Error(
      `${KEY_VARIABLE} must be 16, 24 or 32 random bytes in base64: ${HOW_TO_MAKE_ONE}`,
    );
  }
}

export function requireKey(key) {
  if (!key) {
    throw new Error(`Set ${KEY_VARIABLE}, the same for every build: ${HOW_TO_MAKE_ONE}`);
  }
  checkKey(key);
  return key;
}

// The key a build is to use, from the secret and the mark it was given: nothing
// when it was given neither.
export function keyForBuild({ key, mark }) {
  if (!key && !mark) return undefined;
  if (!key) throw new Error(`${MARK_VARIABLE} was given without the ${SECRET_ID} secret`);
  checkKey(key);
  if (mark !== markOf(key)) {
    throw new Error(
      `${MARK_VARIABLE} is not the mark of the key, so a cached build could keep ` +
        "another: build with pnpm image:build",
    );
  }
  return key;
}
