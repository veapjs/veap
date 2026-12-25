# syntax = docker/dockerfile:1

# Adjust NODE_VERSION as desired
ARG NODE_VERSION=26.13.0
FROM node:${NODE_VERSION}-slim AS base

LABEL fly_launch_runtime="Next.js"

WORKDIR /app
ENV NODE_ENV="production"


# Throw-away build stage to reduce size of final image
FROM base AS build

# Install node modules for apps/veap-docs
COPY apps/veap-docs/package.json ./apps/veap-docs/package.json
WORKDIR /app/apps/veap-docs
RUN npm install --include=dev

# Copy documentation sources and application code
WORKDIR /app
COPY docs/developer-docs ./docs/developer-docs
COPY docs/scripts/check-docs.mjs ./docs/scripts/check-docs.mjs
COPY apps/veap-docs ./apps/veap-docs

# Optional build-time public analytics ID
ARG NEXT_PUBLIC_DATABUDDY_CLIENT_ID=""
ENV NEXT_PUBLIC_DATABUDDY_CLIENT_ID=${NEXT_PUBLIC_DATABUDDY_CLIENT_ID}

# Validate docs, sync docs/developer-docs, and build Next.js standalone output
WORKDIR /app/apps/veap-docs
RUN npm run build


# Final stage for app image
FROM base

ENV PORT="3000"
ENV HOSTNAME="0.0.0.0"

# Copy built standalone application and runtime assets
COPY --from=build --chown=node:node /app/apps/veap-docs/.next/standalone /app
COPY --from=build --chown=node:node /app/apps/veap-docs/.next/static /app/.next/static
COPY --from=build --chown=node:node /app/apps/veap-docs/public /app/public
COPY --from=build --chown=node:node /app/apps/veap-docs/docs /app/docs
COPY --from=build --chown=node:node /app/apps/veap-docs/content /app/content

USER node

EXPOSE 3000
CMD [ "node", "server.js" ]
