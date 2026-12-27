FROM node:20-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl python3 unzip \
  && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL -o /tmp/luau.zip https://github.com/luau-lang/luau/releases/download/0.739/luau-ubuntu.zip \
  && unzip -q /tmp/luau.zip -d /usr/local/bin \
  && chmod +x /usr/local/bin/luau* \
  && rm /tmp/luau.zip

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src

USER node

CMD ["node", "src/index.mjs"]
