// The app's log: one line of JSON for each entry, with private things taken out
// (docs/02, ADR-11).
import { scrubValue } from "@travelkind/core";
import { format, stripVTControlCharacters } from "node:util";

type Level = "info" | "warn" | "error";
type Fields = Readonly<Record<string, string | number | boolean>>;

// How far a chain of causes is followed.
const CAUSES = 5;

type Described = Readonly<{
  name: string;
  message: string;
  stack?: string;
  cause?: Described;
}>;

// Only these of an error: others may hold what it was given.
const describe = ({ name, message, stack, cause }: Error, left: number): Described => ({
  name,
  message,
  stack,
  cause: cause instanceof Error && left > 0 ? describe(cause, left - 1) : undefined,
});

// Straight to the process's output: what is printed to the console may itself
// come here (captureConsole).
const toOutput = (level: Level, line: string) => {
  (level === "info" ? process.stdout : process.stderr).write(`${line}\n`);
};

export type Logger = ReturnType<typeof createLogger>;

export function createLogger(write: (level: Level, line: string) => void = toOutput) {
  const entry = (level: Level, message: string, fields: Fields, error?: Described) => {
    const time = new Date().toISOString();
    write(level, JSON.stringify(scrubValue({ ...fields, time, level, message, error })));
  };
  return {
    info: (message: string, fields: Fields = {}) => entry("info", message, fields),
    // Anything at all can be thrown, hence unknown.
    error: (thrown: unknown, fields: Fields = {}) => {
      const error = thrown instanceof Error ? thrown : new Error(String(thrown));
      entry("error", error.message, fields, describe(error, CAUSES));
    },
    // What was handed to the console, which can be anything, hence unknown. Of
    // the first error among it only what `error` keeps is kept. Scrubbing keeps
    // as much of any other.
    printed: (level: Level, given: ReadonlyArray<unknown>) => {
      const thrown = given.find((one): one is Error => one instanceof Error);
      const rest = given.filter((one) => one !== thrown).map((one) => scrubValue(one));
      const words = stripVTControlCharacters(format(...rest));
      const message = [words, thrown?.message].filter(Boolean).join(" ");
      entry(level, message, {}, thrown && describe(thrown, CAUSES));
    },
  };
}

// Each way of printing to the console, and how much it matters.
const PRINTS = [
  ["debug", "info"],
  ["log", "info"],
  ["info", "info"],
  ["trace", "info"],
  ["dir", "info"],
  ["warn", "warn"],
  ["error", "error"],
] as const;

// Sends what is printed to the console through the log, whoever prints it. A
// framework or a library prints an error with all it carries, such as the values
// of a query that failed.
export function captureConsole(log: Logger = createLogger()): void {
  for (const [method, level] of PRINTS) {
    console[method] = (...given: unknown[]) => log.printed(level, given);
  }
}
