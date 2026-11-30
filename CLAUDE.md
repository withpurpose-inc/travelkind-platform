# TravelKind platform

Read before writing code:

- `../docs/02-architecture.md` §2: folders, import rules, and where each fact lives.
- `../docs/README.md`: the business rules the build must never break.
- `apps/web/AGENTS.md`: read the bundled Next.js docs before changing the web app.

## Before calling work done

Run `pnpm verify` (CI's first job runs it, then `pnpm audit`;
`.github/workflows/ci.yml` lists the rest, which need Docker). After changing
database code also run `pnpm test:integration` (it needs
`docker compose up -d --wait`).

Never weaken or remove a check to make code pass. If a rule is wrong, say so
and change it on purpose, with its failing example.

## Where code goes

| Code                                    | Place                                            |
| --------------------------------------- | ------------------------------------------------ |
| Business rules, permissions, interfaces | `packages/core/src/<feature>/`                   |
| Tables, repositories, migrations        | `packages/db`                                    |
| Provider SDKs                           | `packages/infra/src/adapters/<port>/<provider>/` |
| Job handlers, wiring                    | `packages/infra/src/`                            |
| Pages and actions                       | `apps/web/src/app/<role>/…`                      |

## Rules the tools can't check

- Before adding a rule, list, label or setting, find its one home (§2) and use it.
- Merge a repeated business rule at once. Leave look-alike code until a third
  case shows a real shared pattern.
- Pages and actions hold no business rules. Every use case checks permission.
- Only a feature's own repository writes its tables.
- No `utils` or `common` folders. Name shared code for what it does.
- Don't write TravelKind's copy. Use marked placeholders.

## Dependencies

- Check a library is maintained and not deprecated before adding it.
- A version used by two packages goes in the `catalog` in `pnpm-workspace.yaml`.
- A new library in `core`, `db` or `infra` needs a rule change in `tools/`.
- Scaffold with a tool's official command, not by installing pieces by hand.

## Tests

- Every behaviour gets a passing case and a rejected one.
- Prove a new test can fail by breaking the code it guards.
- Coverage stays above 90%. Pages are covered end to end.
