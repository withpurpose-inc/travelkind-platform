// Rules that apply to every package, including apps/web.
import { MAX_FILE_LINES } from "./tools/limits.mjs";

const sharedRules = [
  {
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    rules: {
      "max-lines": ["error", { max: MAX_FILE_LINES }],
      // Prettier owns layout, and can print a long chain in a shape this rule rejects.
      "no-unexpected-multiline": "off",
    },
  },
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
];

export default sharedRules;
