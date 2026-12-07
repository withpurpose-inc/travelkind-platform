// Which folders may import which. Explained in docs/02-architecture.md §2.
// Every rule has a failing example in tools/boundary-cases.mjs.
const { privateFolderRules } = require("./tools/private-folders.cjs");
const { coreRules } = require("./tools/core-rules.cjs");
const { packageRules } = require("./tools/package-rules.cjs");

// Every top-level folder in app/ is an area (volunteer, host, admin, api, any
// new role). Route groups "(…)" and private "_…" folders are not.
const AREA = "([^/(_][^/]*)";

const webRules = [
  {
    name: "web-infra-only-from-server",
    comment: "Pages reach infra through apps/web/src/server",
    from: { path: "^apps/web/", pathNot: "^apps/web/src/server/" },
    to: { path: "^(packages/infra/|@travelkind/infra)" },
  },
  {
    name: "role-areas-separate",
    comment: "A role folder never imports from another role folder",
    from: { path: `^apps/web/src/app/${AREA}/` },
    to: {
      path: `^apps/web/src/app/${AREA}/`,
      pathNot: "^apps/web/src/app/$1/",
    },
  },
  {
    name: "shared-web-code-not-app",
    comment: "features, ui and server don't depend on pages",
    from: { path: "^apps/web/src/(features|ui|server)/" },
    to: { path: "^apps/web/src/app/" },
  },
  {
    name: "ui-has-no-business-knowledge",
    from: { path: "^apps/web/src/ui/" },
    to: { path: "^(apps/web/src/(features|server)/|packages/|@travelkind/)" },
  },
];

const generalRules = [
  { name: "no-circular", from: {}, to: { circular: true } },
  {
    name: "not-to-unresolvable",
    from: {},
    to: { couldNotResolve: true, pathNot: "^server-only$" },
  },
];

module.exports = {
  forbidden: [
    ...generalRules,
    ...packageRules,
    ...coreRules,
    ...webRules,
    ...privateFolderRules("apps/web/src"),
  ].map((rule) => ({ severity: "error", ...rule })),
  required: [
    {
      name: "server-folder-is-server-only",
      severity: "error",
      module: { path: "^apps/web/src/server/" },
      to: { path: "(^|node_modules/)server-only(/|$)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // What builds and test runs leave behind is nobody's source.
    exclude: {
      path: "(^|/)(\\.next|dist|coverage|playwright-report|test-results)/|next-env\\.d\\.ts$",
    },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "apps/web/tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
