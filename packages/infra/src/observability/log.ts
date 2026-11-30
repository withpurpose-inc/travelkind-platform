// The app's log: one line of JSON for each entry, with private things taken out
// (docs/02, ADR-11).
import { scrubValue } from "@travelkind/core";

type Level = "info" | "error";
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

const toConsole = (level: Level, line: string) =>
  (level === "error" ? console.error : console.log)(line);

export type Logger = ReturnType<typeof createLogger>;

export function createLogger(write: (level: Level, line: string) => void = toConsole) {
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
  };
}
