FROM node:22-alpine AS runtime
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
RUN npm ci --omit=dev --workspace=@parking/identity --workspace=@parking/operator \
    --workspace=@parking/parking --workspace=@parking/reservation \
    --include-workspace-root=false \
    && npm cache clean --force

COPY scripts/migrate-all.cjs ./scripts/migrate-all.cjs
COPY services/identity/scripts ./services/identity/scripts
COPY services/identity/migrations ./services/identity/migrations
COPY services/operator/scripts ./services/operator/scripts
COPY services/operator/migrations ./services/operator/migrations
COPY services/parking/scripts ./services/parking/scripts
COPY services/parking/migrations ./services/parking/migrations
COPY services/reservation/scripts ./services/reservation/scripts
COPY services/reservation/migrations ./services/reservation/migrations

USER node
CMD ["npm", "run", "migrate:all"]
