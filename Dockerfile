# syntax=docker/dockerfile:1
FROM node:24-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS migrate
COPY package.json ./
RUN npm install --global "supabase@$(node -p "require('./package.json').devDependencies.supabase")"
# The seed never reaches this image (.dockerignore): it creates an account with a public password.
COPY supabase ./supabase
USER node
CMD ["sh", "-c", "exec supabase db push --yes --remote=\"${SUPABASE_DB_URL:?Set SUPABASE_DB_URL in .env}\""]

FROM deps AS build
COPY . .
# Next.js writes these into the browser bundle, so a new value needs a new image. Never add a secret here.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV BUILD_STANDALONE=1
RUN pnpm build

FROM base AS app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/robots.txt').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
