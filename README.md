# TravelKind platform

The build plan is in [`../docs/`](../docs/README.md), outside this repository.

## Layout

| Path | What it holds |
|---|---|
| `apps/web` | Next.js app |
| `apps/worker` | Start-up file for the `worker` job mode |
| `packages/core` | Business rules and adapter interfaces |
| `packages/db` | Database tables, repositories, migrations |
| `packages/infra` | Provider adapters, job handlers, configuration |
| `tools` | The import rules and their tests |

Dependencies point one way: `web` and `worker` → `infra` → `db` → `core`.
`pnpm lint` fails on an import that crosses a boundary. The rules are
explained in `../docs/02-architecture.md` §2.

## Commands

Needs Node 22.12 or later and pnpm.

```sh
pnpm install
pnpm dev          # web app on http://localhost:3000
pnpm typecheck
pnpm lint         # code rules and import boundaries
pnpm test         # tests of the lint rules
pnpm build
```
