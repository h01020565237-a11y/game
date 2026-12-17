FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-noto-cjk && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY pvp-online/package*.json ./pvp-online/
RUN cd pvp-online && npm ci --omit=dev --no-audit --no-fund
COPY pvp-online/ ./pvp-online/
COPY v29/ ./v29/
ENV NODE_ENV=production CHROMIUM_PATH=/usr/bin/chromium PORT=10000 PVP_MAX_MATCHES=1
EXPOSE 10000
CMD ["node","pvp-online/server.mjs"]
