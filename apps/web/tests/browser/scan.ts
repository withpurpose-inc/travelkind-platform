// Reads the code in a picture, as a phone's camera would. The reader is the one
// installed here: left to itself it fetches one from the internet.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

const READER = fileURLToPath(import.meta.resolve("zxing-wasm/reader/zxing_reader.wasm"));

export async function scan(picture: Buffer): Promise<string[]> {
  const bytes = await readFile(READER);
  prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(bytes).buffer } });
  const found = await readBarcodes(new Blob([new Uint8Array(picture)]), { formats: ["QRCode"] });
  return found.map((code) => code.text);
}
