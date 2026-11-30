// Stands in for the error reporting service: it takes what is sent to it and
// keeps it for a test to read.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";

type Options = Readonly<{
  // Where to listen. Left out, a free port that only this machine reaches.
  host?: string;
  port?: number;
  // Told of each thing sent, as it arrives.
  heard?: (text: string) => void;
}>;

export async function errorIngest({ host = "127.0.0.1", port = 0, heard }: Options = {}) {
  const received: string[] = [];
  const server = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => {
      const body = Buffer.concat(parts);
      const packed = request.headers["content-encoding"] === "gzip";
      const text = (packed ? gunzipSync(body) : body).toString();
      received.push(text);
      heard?.(text);
      // As the service does: a page on another address sends reports to it.
      response.setHeader("Access-Control-Allow-Origin", "*");
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(port, host, resolve));
  const listening = server.address() as AddressInfo;
  return {
    // The address to report to, as a setting names it.
    dsn: `http://key@${host}:${listening.port}/1`,
    // Everything sent so far, as one text.
    received: () => received.join("\n"),
    close: () =>
      new Promise<void>((closed) => {
        server.closeAllConnections();
        server.close(() => closed());
      }),
  };
}
