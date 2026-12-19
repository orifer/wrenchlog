# syntax=docker/dockerfile:1

ARG NODE_VERSION=26
# Keep in step with "packageManager" in package.json.
ARG PNPM_VERSION=10.28.0

# --- Build ---------------------------------------------------------------
# The output is plain JavaScript, so the build runs on the builder's own platform
# and the arm64 image only copies files.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS build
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

# BODY_SIZE_LIMIT: no limit of the app's own (the default is 512 KB). Imports are
# streamed to disk, uploads have their own limits, and visitors who aren't logged
# in can't send large requests. The server in front may still have one: Cloudflare's
# free plan stops uploads at 100 MB.
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    BODY_SIZE_LIMIT=Infinity

WORKDIR /app
COPY --from=build /app/build ./build
COPY --from=build /app/package.json ./package.json

# Unraid's default owner for appdata is nobody:users (99:100).
# No RUN steps in this stage, so building for arm64 needs no emulation.
COPY --from=build --chown=99:100 /out/data /data
USER 99:100
VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1

CMD ["node", "build"]
