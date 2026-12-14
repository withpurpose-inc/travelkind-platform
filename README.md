# TravelKind platform

The build plan is in [`../docs/`](../docs/README.md), outside this repository.

## Branches

`staging` is the default branch: work goes there, and each push that passes CI
is deployed to the staging server (`deploy/coolify/`). `main` takes merges from
`staging` only, and deploys nowhere yet.

## Layout

| Path             | What it holds                                  |
| ---------------- | ---------------------------------------------- |
| `apps/web`       | Next.js app                                    |
| `apps/worker`    | Start-up file for the `worker` job mode        |
| `packages/core`  | Business rules and adapter interfaces          |
| `packages/db`    | Database tables, repositories, migrations      |
| `packages/infra` | Provider adapters, job handlers, configuration |
| `tools`          | Repository checks, their tests, test helpers   |

Dependencies point one way: `web` and `worker` → `infra` → `db` → `core`.
`pnpm lint` fails on an import that crosses a boundary. The rules are
explained in `../docs/02-architecture.md` §2.

## Commands

Needs Node 22.12 or later, pnpm, and Docker for the local database.

```sh
pnpm install
cp .env.example .env # settings for your machine
pnpm compose up -d --wait # PostgreSQL (port 5433) and a mail catcher
pnpm release      # migrate the database, set up the job queues, publish wording and forms
                  # (and, given APP_DATABASE_PASSWORD, make the app's database account)
pnpm dev          # web app on http://localhost:3000, and the worker (JOBS_MODE=worker);
                  # run it again to pick up a change to the worker's code
pnpm start:worker # the worker alone, after pnpm build
pnpm format       # rewrite files with Prettier
pnpm verify       # everything below, as CI runs it
pnpm format:check # fail on unformatted files
pnpm lint         # code rules, import boundaries, file size
pnpm typecheck
pnpm test         # tests and coverage
pnpm unused       # unused files, exports and dependencies
pnpm duplicates   # copied blocks of code
pnpm db:check     # migrations match the tables
pnpm build
```

Needing the database:

```sh
# Not part of verify. Uses the docker/compose.yaml services: DATABASE_URL names another
# database, and MAILPIT_HOST, MAILPIT_SMTP_PORT and MAILPIT_WEB_PORT another
# mail catcher.
pnpm test:integration
pnpm db:generate      # after changing a table
pnpm db:migrate       # after adding a migration
pnpm jobs:setup       # after changing a queue's settings
pnpm content:publish  # after adding a message or a form version, or changing a field type
pnpm mail:test someone@example.test # queues a test email
pnpm db:seed          # fictional records to work with; refused in production
pnpm admin:first someone@example.test # makes the first Admin; refused once there is one
pnpm admin:reset-second-step someone@example.test # for an Admin who lost the device and the backup codes
```

Mail sent on your machine goes no further than the mail catcher: read it at
<http://localhost:8025>.

Needing Docker:

```sh
pnpm compose --profile app up -d --build --wait # the app, from its image
pnpm test:stack       # the image and the app from it, apart from your own, then removed
pnpm --filter @travelkind/web exec playwright install chromium # once
pnpm test:browser     # pages, wireframe match and accessibility, on that image
pnpm secrets:scan     # no secret in anything committed
pnpm image:build      # the image to deploy, with NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
```

Settings are listed in `.env.example`. The web server and the worker read
`.env` at the repository root, and stop if a setting is missing or unsafe.

Shared dependency versions are in `pnpm-workspace.yaml`.
