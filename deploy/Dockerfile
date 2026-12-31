FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --omit=dev
COPY apps ./apps
COPY packages ./packages
RUN ./node_modules/.bin/esbuild apps/panel/web/main.tsx --bundle --minify --outfile=dist/app.js

FROM base AS runtime
LABEL org.opencontainers.image.licenses="AGPL-3.0-only"
COPY LICENSE /app/LICENSE
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json tsconfig.json ./
COPY apps/panel/api ./apps/panel/api
COPY apps/panel/web/brands ./apps/panel/web/brands
COPY packages ./packages
COPY templates ./templates
COPY images ./images
COPY CHANGELOG.md ./
COPY deploy/nas.mjs ./nas.mjs
RUN mkdir -p /data /keys && chown -R node:node /data /keys
ENV NODE_ENV=production PANEL_DATA=/data PANEL_KEY_FILE=/keys/panel.key PANEL_HOST=0.0.0.0 PANEL_IN_CONTAINER=1
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/api/auth').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","apps/panel/api/server.ts"]

FROM runtime AS registry
USER root
ENV PANEL_PUBLIC_PORT=3000 PANEL_PUBLIC_BIND=0.0.0.0
CMD ["node","nas.mjs"]

FROM runtime AS local
