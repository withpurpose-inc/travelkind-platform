#!/bin/sh
# The release step, run in the image before the new version starts (ADR-09): the
# database migrations, then the job queues, the wording the app starts with, the
# form versions and, given APP_DATABASE_PASSWORD, the app's database account.
#
# It signs in as the account that owns the tables: OWNER_DATABASE_URL where the
# app has an account of its own, and DATABASE_URL otherwise.
set -eu
export DATABASE_URL="${OWNER_DATABASE_URL:-${DATABASE_URL:-}}"
cd "$(dirname "$0")/release"
node node_modules/@travelkind/db/bin/migrate.mjs
node dist/setup-jobs.js
node dist/publish-content.js
node node_modules/@travelkind/db/bin/app-account.mjs
