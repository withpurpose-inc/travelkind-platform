// Rules inside packages/core. A feature imports only from levels below its own.
const { lib } = require("./package-rules.cjs");

// The libraries core may use: pure ones, which tie the rules to nothing outside.
const CORE_LIBS = "zod";

const LEVELS = [
  ["application", "saved-placement"],
  ["placement", "fee", "preparation"],
  // What the operator's commands do, which uses the sign-in rules.
  ["operator", "directory"],
  ["organisation", "account"],
  // What makes an address one that can sign in as an Admin.
  ["invitation"],
  // A form as people are shown it: its wording and the terms in its choices.
  ["forms"],
  // The Host conditions, which Admin writes and Hosts sign, and the other
  // content Admin keeps.
  ["conditions", "wording", "taxonomy"],
  ["identity", "content", "notification", "audit", "media"],
  ["ports", "privacy", "placeholder", "brand"],
];

const FEATURES = LEVELS.flat();
const KNOWN = `(${FEATURES.join("|")})`;
const SRC = "^packages/core/src/";
const UNKNOWN_FOLDER = `${SRC}(?!${KNOWN}/)[^/]+/`;

const layerRules = LEVELS.flatMap((level, index) =>
  level.flatMap((feature) => {
    // Same level and above, excluding the feature itself.
    const barred = LEVELS.slice(0, index + 1)
      .flat()
      .filter((other) => other !== feature);
    if (barred.length === 0) return [];
    return [
      {
        name: `feature-layer:${feature}`,
        from: { path: `${SRC}${feature}/` },
        to: { path: `${SRC}(${barred.join("|")})/` },
      },
    ];
  }),
);

const coreRules = [
  {
    name: "core-allowed-imports",
    comment: "No framework, database or provider libraries. Add a pure library here",
    from: { path: SRC },
    to: { pathNot: [SRC, lib(CORE_LIBS)] },
  },
  {
    name: "feature-through-index",
    from: { path: `${SRC}([^/]+)/` },
    to: {
      path: `${SRC}[^/]+/`,
      pathNot: [`${SRC}$1/`, `${SRC}[^/]+/index\\.ts$`],
    },
  },
  {
    name: "core-root-through-index",
    from: { path: `${SRC}[^/]+$` },
    to: { path: `${SRC}[^/]+/`, pathNot: `${SRC}[^/]+/index\\.ts$` },
  },
  {
    name: "core-unlisted-feature-imports",
    comment: "Give a new feature a level in tools/core-rules.cjs",
    from: { path: UNKNOWN_FOLDER },
    to: {},
  },
  {
    name: "core-unlisted-feature-imported",
    from: { path: SRC },
    to: { path: UNKNOWN_FOLDER },
  },
  ...layerRules,
];

module.exports = { coreRules };
