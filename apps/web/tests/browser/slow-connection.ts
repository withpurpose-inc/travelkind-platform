// The app as a slow connection delivers its pages: each as far as the end of its
// footer, and the rest only when it is let through. All else passes straight on.
import { once } from "node:events";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { text } from "node:stream/consumers";

const FOOTER_END = "</footer>";

export async function slowConnection(app: string) {
  let letThrough = () => {};
  const rest = new Promise<void>((resolve) => (letThrough = resolve));
  const server = createServer((asked, answer) => {
    // Uncompressed, so that a page can be cut where it is wanted.
    const headers = { ...asked.headers, "accept-encoding": "identity" };
    const onward = new URL(asked.url ?? "/", app);
    request(onward, { method: asked.method, headers }, async (given) => {
      answer.writeHead(given.statusCode ?? 500, given.headers);
      if (!given.headers["content-type"]?.startsWith("text/html")) return given.pipe(answer);
      const page = await text(given);
      const cut = page.indexOf(FOOTER_END) + FOOTER_END.length;
      answer.write(page.slice(0, cut));
      await rest;
      answer.end(page.slice(cut));
    }).end();
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  const { port } = server.address() as AddressInfo;
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  return { url: `http://127.0.0.1:${port}`, letThrough, close };
}
