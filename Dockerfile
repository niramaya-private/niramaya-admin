FROM node:22-slim AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Next writes rewrites into the build, so API_URL is a build argument (the upstream of the /api proxy, no trailing slash). On AWS Caddy sends
# /api (websockets included) straight to the API and API_URL is never used; locally it is the compose service name.
ARG API_URL=http://api:8000
ARG APP_VERSION=0.0.0
ENV API_URL=$API_URL NEXT_PUBLIC_APP_VERSION=$APP_VERSION NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3001 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
RUN useradd -r -u 10001 niramaya && chown -R niramaya /app
USER niramaya
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3001/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
