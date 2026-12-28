# syntax=docker/dockerfile:1
# Node major matches .nvmrc.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Install scripts only fetch native helpers the web build doesn't use (sharp for @capacitor/assets, fsevents...).
RUN npm ci --ignore-scripts
COPY angular.json tsconfig.json tsconfig.app.json .browserslistrc ./
COPY src ./src
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=0755 docker/runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
COPY --from=build /app/www /usr/share/nginx/html
EXPOSE 8080
