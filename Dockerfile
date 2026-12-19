# syntax=docker/dockerfile:1

# ---- 1. Cliente de API: único paso que necesita Java --------------------------------------------
# OpenAPI Generator es un .jar (incluso su paquete npm lo ejecuta con Java), así que la generación
# del cliente desde el contrato fijado en api-contract.json requiere un JRE. Se aísla en esta
# etapa para que Java NO llegue a la imagen final y la capa se reutilice mientras no cambie el contrato.
FROM node:25-bookworm-slim AS api
RUN apt-get update \
    && apt-get install -y --no-install-recommends default-jre-headless ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /workspace
COPY api-contract.json ./
COPY scripts/generate-api.mjs scripts/
RUN node scripts/generate-api.mjs

# ---- 2. Construcción de la SPA -----------------------------------------------------------------
FROM node:25-bookworm-slim AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
COPY --from=api /workspace/src/generated src/generated
COPY --from=api /workspace/.cache/openapi/generated.stamp .cache/openapi/generated.stamp
# El script api:generate detecta el sello y no repite la generación.
RUN npm test && npm run build

# ---- 3. Servidor estático ----------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.31.7-alpine3.24
# Destino del proxy /api/ (se resuelve al arrancar; el servicio debe existir en la red).
ENV API_UPSTREAM=http://app:8080 \
    NGINX_ENVSUBST_OUTPUT_DIR=/tmp
USER root
# Alpine corrige CVE-2026-38754 en la revisión r33 de los tres paquetes de BusyBox.
RUN apk upgrade --no-cache \
    && apk add --no-cache 'busybox>=1.37.0-r33' 'busybox-binsh>=1.37.0-r33' 'ssl_client>=1.37.0-r33'
# La plantilla se procesa en /tmp para que funcione con el sistema de ficheros en solo lectura.
RUN rm -f /etc/nginx/conf.d/default.conf && ln -s /tmp/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /workspace/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
