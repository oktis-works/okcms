# Dockerfile
# ===========================================
# Stage 1: Base
# ===========================================
FROM oven/bun:1.1-alpine AS base
WORKDIR /app

# Install cloudflared for tunnel support
RUN apk add --no-cache curl && \
    curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb && \
    dpkg -i cloudflared.deb && \
    rm cloudflared.deb && \
    apk del curl

# ===========================================
# Stage 2: Dependencies
# ===========================================
FROM base AS deps
# The build needs Vite/TypeScript from devDependencies, so do not omit them.
ENV NODE_ENV=development
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ===========================================
# Stage 3: Builder
# ===========================================
FROM base AS builder
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# ===========================================
# Stage 4: Development
# ===========================================
FROM base AS development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NODE_ENV=development
EXPOSE 3000 3001 3002
CMD ["bun", "run", "dev"]

# ===========================================
# Stage 5: Production
# ===========================================
FROM base AS runner
ENV NODE_ENV=production

# The build output lives in packages/cms/dist (server, cli, admin, themes).
COPY --from=builder /app/packages/cms/dist ./dist
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/packages/cms/themes ./themes
COPY package.json ./

RUN mkdir -p storage/media storage/sitemaps logs public

EXPOSE 3000
CMD ["bun", "dist/cli/index.js", "start"]