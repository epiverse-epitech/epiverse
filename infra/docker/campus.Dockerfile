# syntax=docker/dockerfile:1
# EpiVerse — image du campus 2.5D (packages/campus) : build Vite statique servi par nginx (non-root, port 8080)
#
# Contexte de build : la racine du dépôt.
#   docker build -f infra/docker/campus.Dockerfile -t epiverse-campus .
#
# Le build utilise des chemins relatifs (--base=./) : la même image sert à la racine
# (http://localhost:8083/) ou sous /campus/ derrière le reverse proxy du profil "full".

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
ENV CI=1
ARG CAMPUS_DIR=packages/campus
COPY --chmod=755 infra/docker/install-deps.sh /usr/local/bin/install-deps
# Dépendances d'abord : cette couche reste en cache tant que package.json et le lockfile ne changent pas.
COPY ${CAMPUS_DIR}/package.json ${CAMPUS_DIR}/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm install-deps
COPY ${CAMPUS_DIR}/ ./
RUN npm run build -- --base=./

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
# Même configuration nginx que l'image web : en-têtes de sécurité, /healthz, cache long sur /assets/.
COPY infra/docker/nginx-web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
