FROM node:20-alpine

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci --only=production

# Create required directories
RUN mkdir -p logs uploads/avatars uploads/images uploads/files

# Copy source
COPY src/ ./src/

EXPOSE 5000

CMD ["node", "src/index.js"]
