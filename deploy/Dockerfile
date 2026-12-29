FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --omit=dev
COPY apps ./apps
COPY packages ./packages
COPY templates ./templates
COPY images ./images
COPY CHANGELOG.md ./
COPY deploy/nas.mjs ./nas.mjs
RUN npx esbuild apps/panel/web/main.tsx --bundle --minify --outfile=dist/app.js
RUN mkdir -p /data /keys && chown -R node:node /data /keys
ENV NODE_ENV=production PANEL_DATA=/data PANEL_KEY_FILE=/keys/panel.key PANEL_HOST=0.0.0.0 PANEL_IN_CONTAINER=1
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/api/auth').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","apps/panel/api/server.ts"]

FROM base AS registry
USER root
ENV PANEL_PUBLIC_PORT=3000 PANEL_PUBLIC_BIND=0.0.0.0
CMD ["node","nas.mjs"]

FROM base AS local
