// What the shared test helpers do when the other side misbehaves.
import net from "node:net";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { silentServer } from "../../failing-database";
import { scriptedServer } from "../../scripted-mail-server";
import { startWebServer } from "../../web-server";

const connected = async (port: number) => {
  const socket = net.connect(port, "127.0.0.1");
  await once(socket, "connect");
  return socket;
};

// Hangs up the rude way, which the other side hears as an error.
async function dropAbruptly(socket: net.Socket) {
  socket.resetAndDestroy();
  // Time for the other side to hear of it.
  await wait(100);
}

describe("the stand-in servers", () => {
  it("outlive a database client that drops the connection", async () => {
    const server = await silentServer();
    const port = Number(new URL(server.url).port);
    await dropAbruptly(await connected(port));
    await expect(connected(port).then((socket) => socket.end() && true)).resolves.toBe(true);
    await server.close();
  });

  it("outlive a mail sender that drops the connection", async () => {
    const server = await scriptedServer();
    await dropAbruptly(await connected(server.port));
    const again = await connected(server.port);
    const [greeting] = await once(again, "data");
    expect(String(greeting)).toContain("220");
    again.destroy();
    await server.close();
  });
});

describe("the built web server", () => {
  it("says what it printed when it ends instead of starting", async () => {
    await expect(startWebServer({ APP_ENV: "nowhere" })).rejects.toThrow(
      /did not start:[\s\S]*APP_ENV/,
    );
  });
});
