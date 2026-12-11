# syntax=docker/dockerfile:1
# EpiVerse — image web de l'app Expo : export statique servi par nginx (non-root, port 8080)
#
# Contexte de build : la racine du dépôt.
#   docker build -f infra/docker/web.Dockerfile --build-arg APP_DIR=apps/app -t epiverse-web .
#
# L'app appelle l'API en relatif (EXPO_PUBLIC_API_URL=/api) : le reverse proxy envoie /api vers l'API
# sur le même domaine. La même image sert donc en local, en staging et en production.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
ENV CI=1 \
    EXPO_NO_TELEMETRY=1
ARG APP_DIR=apps/app
COPY --chmod=755 infra/docker/install-deps.sh /usr/local/bin/install-deps
COPY infra/docker/web-placeholder.html /tmp/web-placeholder.html
COPY ${APP_DIR}/ ./
ARG EXPO_PUBLIC_API_URL=/api
ENV EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL}
# Tant que l'app Expo n'existe pas (pas de package.json dans APP_DIR), l'image sert une page d'accueil
# provisoire au lieu d'échouer : le profil "full" se lance quand même, avec l'API et le campus.
# Le déploiement (deploy.yml) ne construit cette image que si package.json existe.
# EXPO_OFFLINE : l'export n'a besoin d'aucun service Expo en ligne, le build ne dépend donc pas du réseau.
RUN --mount=type=cache,target=/root/.npm \
    if [ -f package.json ]; then \
      install-deps && EXPO_OFFLINE=1 npx expo export --platform web --output-dir dist; \
    else \
      echo "[web] Pas d'app Expo dans ${APP_DIR} : page d'accueil provisoire." >&2; \
      mkdir -p dist && cp /tmp/web-placeholder.html dist/index.html; \
    fi

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY infra/docker/nginx-web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
