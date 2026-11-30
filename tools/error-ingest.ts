// Stands in for the error reporting service: it takes what is sent to it and
// keeps it for a test to read.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";

export async function errorIngest() {
  const received: string[] = [];
  const server = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => {
      const body = Buffer.concat(parts);
      const packed = request.headers["content-encoding"] === "gzip";
      received.push((packed ? gunzipSync(body) : body).toString());
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    // The address to report to, as a setting names it.
    dsn: `http://key@127.0.0.1:${port}/1`,
    // Everything sent so far, as one text.
    received: () => received.join("\n"),
    close: () =>
      new Promise<void>((closed) => {
        server.closeAllConnections();
        server.close(() => closed());
      }),
  };
}
