// The source that only runs against a real server. The integration run measures
// its coverage, and the unit run leaves it out.
export const SERVER_CODE = [
  "packages/db/src/**/*.ts",
  "packages/infra/src/adapters/email/smtp/**/*.ts",
  "packages/infra/src/adapters/jobs/pg-boss/**/*.ts",
];
