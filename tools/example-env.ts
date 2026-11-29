// The settings documented in .env.example, as the tests start the apps with them.
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const file = path.resolve(import.meta.dirname, "../.env.example");

export const exampleEnv = () => parseEnv(fs.readFileSync(file, "utf8"));
