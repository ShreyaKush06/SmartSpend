# Stage 1: Build the React Application
FROM node:22-slim AS build

WORKDIR /app

# Copy package descriptors and install dependencies
COPY frontend/package*.json ./
RUN npm install

# Copy source files and build
COPY frontend/ ./
RUN npm run build

# Stage 2: Serve the application using Nginx
FROM nginx:alpine

# Copy built distribution files to Nginx html directory
COPY --from=build /app/dist /usr/share/nginx/html

# Expose HTTP port
EXPOSE 80

# Run Nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
