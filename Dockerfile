FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ARG VIDEOS_DB_URL=https://github.com/Delton241/revuu/releases/download/v0.1-beta/videos.beta.db.gz
RUN curl -fsSL "$VIDEOS_DB_URL" | gunzip > videos.beta.db
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js library.js spotlight.js channels.js independent.json creators.json channels.json ./
COPY public ./public
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=10000
ENV VIDEOS_DB=videos.beta.db
ENV CLOUD_PERSIST=1
EXPOSE 10000
CMD ["node", "server.js"]
