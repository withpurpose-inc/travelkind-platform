// What the library says goes to the app's own log, which takes private things
// out. Left alone, it writes to the console itself.
import type { LogLevel } from "better-auth";

export type Report = (error: Error) => void;

export const libraryLog = (report: Report) => ({
  level: "warn" as const,
  log(level: LogLevel, message: string, ...details: ReadonlyArray<object | string>) {
    const cause = details.find((detail) => detail instanceof Error);
    report(new Error(`Sign-in library ${level}: ${message}`, { cause }));
  },
});
