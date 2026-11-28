// Fixture imports for the boundary tests. Paths are relative to the repo root.
const CORE = "packages/core/src";
const DB = "packages/db/src";
const INFRA = "packages/infra/src";
const APP = "apps/web/src/app";
const WEB = "apps/web/src";

// Files that only need to exist so imports can resolve to them.
export const targets = [
  `${CORE}/index.ts`,
  `${CORE}/ports/index.ts`,
  ...["application", "placement", "fee", "preparation", "organisation"].map(
    (name) => `${CORE}/${name}/index.ts`,
  ),
  ...["identity", "content", "notification", "audit"].map(
    (name) => `${CORE}/${name}/index.ts`,
  ),
  `${CORE}/organisation/state.ts`,
  `${CORE}/newthing/index.ts`,
  `${DB}/index.ts`,
  `${DB}/schema/auth.ts`,
  `${DB}/schema/fee.ts`,
  `${DB}/transaction.ts`,
  `${INFRA}/index.ts`,
  `${INFRA}/config/index.ts`,
  `${WEB}/server/index.ts`,
  `${WEB}/features/placement/card.tsx`,
  `${WEB}/ui/button.tsx`,
  `${APP}/host/page-data.ts`,
  `${APP}/volunteer/page-data.ts`,
  `${APP}/host/applications/[id]/_components/form.tsx`,
  "apps/worker/src/jobs.ts",
];

// [file, import] pairs that must pass every rule.
export const allowed = [
  [`${CORE}/application/submit.ts`, "../fee/index"],
  [`${CORE}/application/select.ts`, "../organisation/index"],
  [`${CORE}/placement/create.ts`, "../organisation/index"],
  [`${CORE}/fee/quote.ts`, "../ports/index"],
  [`${CORE}/organisation/sign.ts`, "./state"],
  [`${DB}/repositories/fee.ts`, "@travelkind/core"],
  [`${DB}/repositories/audit.ts`, "drizzle-orm"],
  [`${INFRA}/config/wire.ts`, "@travelkind/db"],
  [`${INFRA}/jobs/email-send.ts`, "@travelkind/core"],
  [`${INFRA}/adapters/auth/better-auth/schema.ts`, "@travelkind/db/auth-schema"],
  [`${INFRA}/adapters/auth/better-auth/client.ts`, "better-auth"],
  [`${INFRA}/adapters/auth/better-auth/orm.ts`, "drizzle-orm"],
  [`${INFRA}/adapters/jobs/pg-boss/queue.ts`, "pg-boss"],
  [`${INFRA}/adapters/jobs/pg-boss/tx.ts`, "@travelkind/db/transaction"],
  [`${INFRA}/adapters/payments/stripe/checkout.ts`, "stripe"],
  [`${INFRA}/adapters/email/mailgun/send.ts`, "mailgun.js"],
  [`${INFRA}/adapters/email/smtp/send.ts`, "nodemailer"],
  [`${INFRA}/adapters/storage/r2/put.ts`, "@aws-sdk/client-s3"],
  [`${INFRA}/jobs/uses-node.ts`, "node:path"],
  ["apps/worker/src/main.ts", "@travelkind/infra"],
  [`${APP}/host/page.tsx`, "../../server/index"],
  [`${APP}/host/applications/[id]/page.tsx`, "./_components/form"],
  [`${APP}/host/applications/[id]/_components/panel.tsx`, "./form"],
  [`${APP}/admin/page.tsx`, "@/features/placement/card"],
  [`${APP}/admin/list.tsx`, "@travelkind/core"],
  [`${APP}/(public)/page.tsx`, "../../features/placement/card"],
  [`${APP}/volunteer/own.ts`, "./page-data"],
  [`${WEB}/features/placement/list.tsx`, "../../ui/button"],
];

// [rule, file, import]: the import in that file must break that rule.
export const rejected = [
  ["not-to-unresolvable", `${INFRA}/config/missing.ts`, "./nowhere"],
  ["packages-not-apps", `${INFRA}/jobs/to-app.ts`, "../../../../apps/worker/src/jobs"],
  ["apps-not-each-other", `${WEB}/server/to-worker.ts`, "../../../worker/src/jobs"],
  ["db-not-infra", `${DB}/repositories/to-infra.ts`, "@travelkind/infra"],
  ["apps-not-db", `${WEB}/server/to-db.ts`, "@travelkind/db"],
  ["infra-entry-only", "apps/worker/src/deep.ts", "../../../packages/infra/src/config/index"],
  ["core-entry-only", `${INFRA}/jobs/deep.ts`, "../../../core/src/organisation/index"],
  ["db-index-only-from-config", `${INFRA}/jobs/to-db.ts`, "@travelkind/db"],
  ["db-index-only-from-config", `${INFRA}/index-reexport.ts`, "@travelkind/db"],
  ["db-auth-schema-only-auth", `${INFRA}/config/auth.ts`, "@travelkind/db/auth-schema"],
  ["db-transaction-only-jobs", `${INFRA}/config/tx.ts`, "@travelkind/db/transaction"],
  ["db-no-deep-imports", `${INFRA}/config/deep.ts`, "../../../db/src/schema/fee"],
  ["database-libraries", `${INFRA}/jobs/query.ts`, "drizzle-orm"],
  ["database-libraries", `${INFRA}/adapters/email/smtp/query.ts`, "pg"],
  ["provider-library:auth/better-auth", `${WEB}/server/auth.ts`, "better-auth"],
  ["provider-library:payments/stripe", `${INFRA}/adapters/email/smtp/pay.ts`, "stripe"],
  ["provider-library:email/mailgun", `${INFRA}/jobs/mail.ts`, "mailgun.js"],
  ["provider-library:email/smtp", `${INFRA}/adapters/email/mailgun/smtp.ts`, "nodemailer"],
  ["provider-library:storage/r2", `${WEB}/server/files.ts`, "@aws-sdk/client-s3"],
  ["provider-library:jobs/pg-boss", `${INFRA}/jobs/boss.ts`, "pg-boss"],
  ["db-allowed-imports", `${DB}/repositories/extra.ts`, "zod"],
  ["infra-allowed-imports", `${INFRA}/config/extra.ts`, "zod"],
  ["core-has-no-dependencies", `${CORE}/fee/next.ts`, "next"],
  ["core-has-no-dependencies", `${CORE}/fee/node.ts`, "node:fs"],
  ["feature-through-index", `${CORE}/application/deep.ts`, "../organisation/state"],
  ["core-root-through-index", `${CORE}/extra.ts`, "./organisation/state"],
  ["core-unlisted-feature-imports", `${CORE}/newthing/use.ts`, "../ports/index"],
  ["core-unlisted-feature-imported", `${CORE}/application/new.ts`, "../newthing/index"],
  ["feature-layer:placement", `${CORE}/placement/up.ts`, "../application/index"],
  ["feature-layer:fee", `${CORE}/fee/up.ts`, "../application/index"],
  ["feature-layer:preparation", `${CORE}/preparation/side.ts`, "../fee/index"],
  ["feature-layer:organisation", `${CORE}/organisation/up.ts`, "../placement/index"],
  ["feature-layer:identity", `${CORE}/identity/side.ts`, "../audit/index"],
  ["feature-layer:content", `${CORE}/content/up.ts`, "../organisation/index"],
  ["feature-layer:notification", `${CORE}/notification/up.ts`, "../fee/index"],
  ["feature-layer:audit", `${CORE}/audit/up.ts`, "../application/index"],
  ["feature-layer:ports", `${CORE}/ports/up.ts`, "../identity/index"],
  ["web-infra-only-from-server", `${APP}/admin/direct.tsx`, "@travelkind/infra"],
  ["role-areas-separate", `${APP}/volunteer/peek.ts`, "../host/page-data"],
  ["role-areas-separate", `${APP}/admin/peek.ts`, "@/app/volunteer/page-data"],
  ["role-areas-separate", `${APP}/partner/peek.ts`, "../host/page-data"],
  ["shared-web-code-not-app", `${WEB}/features/placement/up.ts`, "../../app/host/page-data"],
  ["ui-has-no-business-knowledge", `${WEB}/ui/card.tsx`, "../features/placement/card"],
  [
    "private-folder:apps/web/src/app/host/applications/[id]/_components",
    `${APP}/host/borrow.ts`,
    "./applications/[id]/_components/form",
  ],
  ["server-folder-is-server-only", `${WEB}/server/unguarded.ts`, ""],
  ["no-circular", `${CORE}/audit/a.ts`, "./b"],
];

// The other half of the cycle. A cycle is reported once, from the first file.
export const cyclePartner = [`${CORE}/audit/b.ts`, "./a"];
