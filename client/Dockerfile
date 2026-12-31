# Build stage
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.18.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Inlined at build time: the public origin that also proxies both APIs.
ARG PUBLIC_URL
ENV VITE_API_BASE_URL=$PUBLIC_URL VITE_AUTH_SERVICE_URL=$PUBLIC_URL
RUN test -n "$PUBLIC_URL" && pnpm run build

# Serve static files and proxy the APIs on one origin
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
