# zes-connect web — one process serves the UI, the API and /mcp
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=8787 \
    ZES_CONNECT_DATA_DIR=/data
WORKDIR /app
# production deps only (express + MCP sdk)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY agent ./agent
RUN addgroup -S zes && adduser -S zes -G zes && mkdir -p /data && chown -R zes:zes /data /app
USER zes
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "server/index.js"]
