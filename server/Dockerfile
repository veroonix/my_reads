FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=1337
ENV MONGO_URI=mongodb://mongo:27017/book-app
ENV COOKIE_SECURE=false
ENV COOKIE_SAME_SITE=lax
ENV CLIENT_ORIGIN=http://localhost:3000

EXPOSE 1337
CMD ["node", "index.js"]
