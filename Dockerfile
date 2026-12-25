FROM node:20-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build:api && npm prune --omit=dev
ENV NODE_ENV=production HOST=0.0.0.0
USER node
CMD ["npm", "run", "start:api"]
