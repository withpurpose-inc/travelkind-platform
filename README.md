# TravelKind platform

The build plan is in [`../docs/`](../docs/README.md), outside this repository.

## Layout

| Path | What it holds |
|---|---|
| `apps/web` | Next.js app |
| `apps/worker` | Start-up file for the `worker` job mode |
| `packages/core` | Business rules and adapter interfaces |
| `packages/infra` | Database, adapters, job handlers, configuration |

Dependencies point one way: `web` and `worker` → `infra` → `core`.

## Commands

Needs Node 22.12 or later and pnpm.

```sh
pnpm install
pnpm dev          # web app on http://localhost:3000
pnpm typecheck
pnpm lint         # web app only so far
pnpm build
```
