// Databases that can't be used: one that is not there, and ones that have stopped
// answering, as happens when a network or a database stalls.
import net from "node:net";

// Nothing listens on port 1, so a connection is refused at once.
export const ABSENT_DATABASE = "postgresql://nobody:none@127.0.0.1:1/none";

// Listens on a port of its own, doing with each connection what it is told.
async function listen(accept: (socket: net.Socket) => net.Socket[]) {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    for (const each of [socket, ...accept(socket)]) {
      sockets.add(each);
      // A side that hangs up abruptly is not a failure of the test.
      each.on("error", () => {});
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  return {
    port,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

// Accepts a connection and then never says anything.
export async function silentServer() {
  const { port, close } = await listen(() => []);
  return { url: `postgresql://nobody:none@127.0.0.1:${port}/none`, close };
}

// The way to a real database, which passes everything on until told to stall.
// What is sent while it stalls is lost, as on a broken network.
export async function stallingDatabase(url: string) {
  const real = new URL(url);
  let stalled = false;
  const { port, close } = await listen((client) => {
    const server = net.connect(Number(real.port || 5432), real.hostname);
    const pass = (from: net.Socket, to: net.Socket) => {
      from.on("data", (data) => {
        if (!stalled) to.write(data);
      });
      from.on("close", () => to.destroy());
    };
    pass(client, server);
    pass(server, client);
    return [server];
  });
  const through = new URL(url);
  through.hostname = "127.0.0.1";
  through.port = String(port);
  return {
    url: through.toString(),
    stall: () => (stalled = true),
    resume: () => (stalled = false),
    close,
  };
}
