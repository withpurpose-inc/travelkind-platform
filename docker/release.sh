#!/bin/sh
# The release step, run in the image before the new version starts (ADR-09): the
# database migrations, then the job queues, the wording the app starts with and
# the form versions.
# DATABASE_URL names the account that owns the tables.
set -eu
cd "$(dirname "$0")/release"
node node_modules/@travelkind/db/bin/migrate.mjs
node dist/setup-jobs.js
node dist/publish-content.js
