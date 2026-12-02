// What each command an operator runs does with its one address: asks, says what
// came of it, and fails unless it did what was asked.
import { createLogger } from "../observability/log";
import { createServices, type Services } from "./services";
import { loadConfigOrExit } from "./start-config";

type Said = Readonly<{ text: string; done: boolean }>;

type Command<Outcome extends string> = Readonly<{
  // How to give the command, for when it is given wrongly.
  usage: string;
  act: (services: Services, address: string) => Promise<{ outcome: Outcome }>;
  // What to tell for each way it can end: the same for every one.
  says: Readonly<Record<Outcome, Said>>;
}>;

export async function runOperatorCommand<Outcome extends string>(
  { usage, act, says }: Command<Outcome>,
  [address, ...others]: ReadonlyArray<string>,
): Promise<void> {
  // A second address would be passed over without a word.
  if (!address || others.length > 0) throw new Error(`Give one address: ${usage}`);
  const log = createLogger();
  const services = createServices(loadConfigOrExit(process.env), { report: log.error });
  try {
    const { outcome } = await act(services, address);
    const { text, done } = says[outcome];
    console.log(text);
    if (!done) process.exitCode = 1;
  } catch (error) {
    // Logged, so that what it was given isn't printed with it.
    log.error(error);
    process.exitCode = 1;
  } finally {
    await services.close();
  }
}
