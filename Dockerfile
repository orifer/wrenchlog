# syntax=docker/dockerfile:1

ARG NODE_VERSION=26
# Keep in step with "packageManager" in package.json.
ARG PNPM_VERSION=10.28.0

# --- Build ---------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS build
ARG PNPM_VERSION
WORKDIR /app
RUN npm install --global --no-fund --no-audit "pnpm@${PNPM_VERSION}"

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
RUN pnpm run build && mkdir -p /out/data

# --- Run -----------------------------------------------------------------
# Everything the server needs is bundled into build/, so no node_modules.
FROM node:${NODE_VERSION}-alpine
ARG APP_VERSION=dev

LABEL org.opencontainers.image.title="Wrenchlog" \
      org.opencontainers.image.description="Self-hosted maintenance log for your vehicles" \
      org.opencontainers.image.source="https://github.com/orifer/wrenchlog" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${APP_VERSION}"

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data

WORKDIR /app
COPY --from=build /app/build ./build
COPY --from=build /app/package.json ./package.json

# Unraid's default owner for appdata is nobody:users (99:100).
COPY --from=build --chown=99:100 /out/data /data
USER 99:100
VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1

CMD ["node", "build"]
