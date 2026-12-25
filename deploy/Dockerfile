FROM node:24-bookworm-slim
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY apps ./apps
COPY packages ./packages
COPY templates ./templates
COPY images ./images
COPY CHANGELOG.md ./
RUN npx esbuild apps/panel/web/main.tsx --bundle --minify --outfile=dist/app.js
RUN mkdir -p /data /keys && chown -R node:node /data /keys
ENV NODE_ENV=production PANEL_DATA=/data PANEL_KEY_FILE=/keys/panel.key PANEL_HOST=0.0.0.0
USER node
EXPOSE 3000
CMD ["node","apps/panel/api/server.ts"]
