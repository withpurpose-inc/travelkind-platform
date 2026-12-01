# syntax=docker/dockerfile:1
# One image for the whole app (docs/02, ADR-09). The command says what it runs:
#   node apps/web/server.js          the web server (the default)
#   node apps/worker/dist/main.js    the worker, in `worker` job mode
#   sh release.sh                    the release step, before the others start
# Settings come from the environment when it runs. None are built in but the key
# for Server Actions, below.

# The version in .nvmrc, and the pnpm that package.json names. A test keeps both
# the same.
ARG NODE_VERSION=24
ARG PNPM_VERSION=10.22.0

FROM node:${NODE_VERSION}-trixie-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM base AS build
ARG PNPM_VERSION
RUN npm install --global "pnpm@${PNPM_VERSION}"
# Libraries first, from the lock file and pnpm's settings alone, so that a change
# to the code doesn't fetch them again.
COPY pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs package.json ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
# Next.js seals Server Actions with a key, kept in the build, and names each
# action by it (ADR-09). Builds given the same key serve each other's forms. It
# arrives as a secret, which the image's history doesn't keep, with its mark, an
# argument that makes Docker build again when the key changes: `pnpm
# image:build` passes both. Given neither, the build makes a key of its own.
ARG ACTIONS_MARK
RUN --mount=type=secret,id=actions_key node tools/run-with-actions-key.mjs pnpm build
# What the release step and the operator's commands need: their built files and
# the libraries they use at run time, without the tools that built them.
RUN pnpm --filter @travelkind/infra deploy --prod --legacy /release

FROM base AS runtime
ENV NODE_ENV=production
# The web server listens on every address of the container.
ENV HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /app/apps/worker/dist ./apps/worker/dist
COPY --from=build /release ./release
COPY docker/release.sh ./
# Not root, and unable to change the app: every file belongs to root.
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
