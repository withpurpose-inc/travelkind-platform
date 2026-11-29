// A mail server that answers as a test tells it to, and notes what it is asked.
import { createServer, type AddressInfo, type Socket } from "node:net";

type Step = "greeting" | "auth" | "recipient" | "message";

// An answer to give instead of the usual one, or nothing at all.
export type Script = Partial<Record<Step, string | null>>;

const USUAL: Record<Step, string> = {
  greeting: "220 ready",
  auth: "235 signed in",
  recipient: "250 accepted",
  message: "250 queued",
};

export async function scriptedServer(script: Script = {}) {
  const commands: string[] = [];
  const open = new Set<Socket>();
  const server = createServer((socket) => {
    open.add(socket);
    const say = (line: string) => socket.write(`${line}\r\n`);
    const answer = (step: Step) => {
      const line = step in script ? script[step] : USUAL[step];
      if (line) say(line);
    };
    let inMessage = false;
    socket.on("data", (data) => {
      for (const line of data.toString().split("\r\n").filter(Boolean)) {
        if (inMessage) {
          if (line !== ".") continue;
          inMessage = false;
          answer("message");
          continue;
        }
        commands.push(line);
        const verb = line.split(" ")[0].toUpperCase();
        if (verb === "EHLO") say("250-test\r\n250 AUTH PLAIN");
        else if (verb === "AUTH") answer("auth");
        else if (verb === "RCPT") answer("recipient");
        else if (verb === "DATA") {
          inMessage = true;
          say("354 go on");
        } else say("250 ok");
      }
    });
    // The sender hanging up is not a failure of the test.
    socket.on("error", () => {});
    answer("greeting");
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  const { port } = server.address() as AddressInfo;
  return {
    host: "127.0.0.1",
    port,
    commands,
    close: () =>
      new Promise<void>((closed) => {
        for (const socket of open) socket.destroy();
        server.close(() => closed());
      }),
  };
}
