FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY proto-gen/package.json ./proto-gen/package.json
COPY libs/config/package.json ./libs/config/package.json
COPY libs/grpc-kit/package.json ./libs/grpc-kit/package.json
COPY libs/logger/package.json ./libs/logger/package.json
COPY services/gateway/package.json ./services/gateway/package.json
COPY services/identity/package.json ./services/identity/package.json
COPY services/operator/package.json ./services/operator/package.json
COPY services/parking/package.json ./services/parking/package.json
COPY services/reservation/package.json ./services/reservation/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci

COPY proto ./proto
COPY proto-gen ./proto-gen
COPY libs ./libs
COPY services ./services
COPY tsconfig.json tsconfig.base.json ./
RUN npm run proto:generate && npm run build

FROM node:22-alpine AS health-probe
ARG TARGETARCH
RUN apk add --no-cache curl \
    && curl -fsSL "https://github.com/grpc-ecosystem/grpc-health-probe/releases/download/v0.4.38/grpc_health_probe-linux-${TARGETARCH}" \
       -o /usr/local/bin/grpc_health_probe \
    && chmod 0555 /usr/local/bin/grpc_health_probe

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY proto-gen/package.json ./proto-gen/package.json
COPY libs/config/package.json ./libs/config/package.json
COPY libs/grpc-kit/package.json ./libs/grpc-kit/package.json
COPY libs/logger/package.json ./libs/logger/package.json
COPY services/gateway/package.json ./services/gateway/package.json
COPY services/identity/package.json ./services/identity/package.json
COPY services/operator/package.json ./services/operator/package.json
COPY services/parking/package.json ./services/parking/package.json
COPY services/reservation/package.json ./services/reservation/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --omit=dev --workspace=@parking/reservation --include-workspace-root=false \
    && npm cache clean --force

COPY --from=build /app/proto-gen/dist ./proto-gen/dist
COPY --from=build /app/libs/config/dist ./libs/config/dist
COPY --from=build /app/libs/grpc-kit/dist ./libs/grpc-kit/dist
COPY --from=build /app/libs/logger/dist ./libs/logger/dist
COPY --from=build /app/services/reservation/dist ./services/reservation/dist
COPY --from=health-probe /usr/local/bin/grpc_health_probe /usr/local/bin/grpc_health_probe

USER node
CMD ["node", "services/reservation/dist/main.js"]
