// The source that only runs against a real server. The integration run measures
// its coverage, and the unit run leaves it out.
export const SERVER_CODE = [
  "apps/web/src/app/api/**/*.ts",
  "apps/web/src/server/{health,jobs,services}.ts",
  "packages/db/src/**/*.ts",
  "packages/infra/src/adapters/auth/better-auth/**/*.ts",
  "packages/infra/src/adapters/email/smtp/**/*.ts",
  "packages/infra/src/adapters/jobs/pg-boss/**/*.ts",
  "packages/infra/src/config/{account,directory,invitations,operator,operator-command,organisations,publish-content,seed,services,wording}.ts",
];
