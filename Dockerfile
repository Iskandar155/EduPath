FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /build
COPY package.json package-lock.json ./
COPY prisma/schema.prisma prisma/
RUN npm ci --include=dev --no-audit --no-fund && npm run prisma:generate
COPY . .
RUN bash deploy/linux/assemble.sh /runtime

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates fonts-dejavu-core gosu
WORKDIR /app
COPY --from=build /runtime/ ./
COPY deploy/railway/start.sh /app/start.sh
ENV NODE_ENV=production EDUPATH_RAILWAY_DEMO=true \
    EDUPATH_REPORT_FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf \
    EDUPATH_REPORT_BOLD_FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
CMD ["/bin/sh", "/app/start.sh"]
