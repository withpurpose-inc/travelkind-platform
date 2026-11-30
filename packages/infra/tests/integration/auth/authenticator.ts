// What an authenticator app does with the address it is given (RFC 6238): the
// code for the half minute at hand. Written here, apart from the library, so
// that the tests show the two agree.
import { createHmac } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// The secret in the address, as the bytes it stands for.
export function decodeBase32(text: string) {
  const bits = [...text]
    .map((letter) => ALPHABET.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
}

export function authenticatorCode(address: string) {
  const settings = new URL(address).searchParams;
  const digits = Number(settings.get("digits"));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / Number(settings.get("period")))));
  const digest = createHmac("sha1", decodeBase32(settings.get("secret") ?? ""))
    .update(counter)
    .digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(value).padStart(digits, "0");
}
