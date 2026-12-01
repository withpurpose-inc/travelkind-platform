// Rules inside packages/core. A feature imports only from levels below its own.
const LEVELS = [
  ["application"],
  ["placement", "fee", "preparation"],
  ["organisation"],
  ["identity", "content", "notification", "audit"],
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
    name: "core-has-no-dependencies",
    comment: "No framework, database or provider libraries",
    from: { path: SRC },
    to: { pathNot: SRC },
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
