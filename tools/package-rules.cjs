// Direction between packages, public entry points and third-party libraries.
const lib = (names) => `(^|node_modules/)(@types/)?(${names})(/|$)`;

const DATABASE_LIBS = "drizzle-orm|drizzle-kit|pg|postgres";
// General libraries infra may use outside its adapters.
const INFRA_LIBS = "zod";

// Each provider library is allowed in one adapter folder only.
const PROVIDER_LIBS = {
  "auth/better-auth": "better-auth|@better-auth/[^/]+",
  "payments/stripe": "stripe",
  "email/mailgun": "mailgun\\.js",
  "email/smtp": "nodemailer",
  "storage/r2": "@aws-sdk/[^/]+",
  "jobs/pg-boss": "pg-boss",
};

const DB_INDEX = "^packages/db/src/index\\.ts$";
const DB_AUTH_SCHEMA = "^packages/db/src/schema/auth\\.ts$";
const DB_TRANSACTION = "^packages/db/src/transaction\\.ts$";

const dbDoor = (name, file, allowedFrom) => ({
  name,
  from: { pathNot: `^(packages/db/|${allowedFrom})` },
  to: { path: file },
});

const packageRules = [
  {
    name: "packages-not-apps",
    from: { path: "^packages/" },
    to: { path: "^(apps/|@travelkind/(web|worker))" },
  },
  {
    name: "apps-not-each-other",
    from: { path: "^apps/([^/]+)/" },
    to: { path: "^apps/", pathNot: "^apps/$1/" },
  },
  {
    name: "db-not-infra",
    from: { path: "^packages/db/" },
    to: { path: "^(packages/infra/|@travelkind/infra)" },
  },
  {
    name: "apps-not-db",
    from: { path: "^apps/" },
    to: { path: "^(packages/db/|@travelkind/db)" },
  },
  {
    name: "infra-entry-only",
    from: { path: "^apps/" },
    to: { path: "^packages/infra/", pathNot: "^packages/infra/src/index\\.ts$" },
  },
  {
    name: "core-entry-only",
    from: { pathNot: "^packages/core/" },
    to: { path: "^packages/core/", pathNot: "^packages/core/src/index\\.ts$" },
  },
  dbDoor("db-index-only-from-config", DB_INDEX, "packages/infra/src/config/"),
  dbDoor("db-auth-schema-only-auth", DB_AUTH_SCHEMA, "packages/infra/src/adapters/auth/"),
  dbDoor("db-transaction-only-jobs", DB_TRANSACTION, "packages/infra/src/adapters/jobs/"),
  {
    name: "db-no-deep-imports",
    from: { pathNot: "^packages/db/" },
    to: {
      path: "^packages/db/",
      pathNot: [DB_INDEX, DB_AUTH_SCHEMA, DB_TRANSACTION],
    },
  },
  {
    name: "database-libraries",
    comment: "Only db, and the adapters that need it",
    from: { pathNot: "^(packages/db/|packages/infra/src/adapters/(auth|jobs)/)" },
    to: { path: lib(DATABASE_LIBS) },
  },
  ...Object.entries(PROVIDER_LIBS).map(([folder, names]) => ({
    name: `provider-library:${folder}`,
    from: { pathNot: `^packages/infra/src/adapters/${folder}/` },
    to: { path: lib(names) },
  })),
  {
    name: "db-allowed-imports",
    comment: "Add a general library here before db uses it",
    from: { path: "^packages/db/src/" },
    to: {
      pathNot: ["^packages/(db|core)/", lib(DATABASE_LIBS)],
      dependencyTypesNot: ["core"],
    },
  },
  {
    name: "infra-allowed-imports",
    comment: "Outside adapters, add a general library here before using it",
    from: { path: "^packages/infra/src/", pathNot: "^packages/infra/src/adapters/" },
    to: { pathNot: ["^packages/", lib(INFRA_LIBS)], dependencyTypesNot: ["core"] },
  },
];

module.exports = { packageRules };
