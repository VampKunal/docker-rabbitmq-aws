# Multi-stage Dockerfile for Order Service
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm install --only=production && npm cache clean --force

# Development stage
FROM node:18-alpine AS development
WORKDIR /app
COPY package*.json ./
RUN npm install && npm cache clean --force
COPY . .
EXPOSE 3003
CMD ["npm", "run", "dev"]

# Production stage
FROM base AS production
COPY . .
EXPOSE 3003
USER node
CMD ["npm", "start"]