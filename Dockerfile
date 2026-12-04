FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir -p /app/data && chown node:node /app/data
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --chown=node:node worker worker
COPY --chown=node:node scripts scripts
COPY --chown=node:node drizzle drizzle
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
EXPOSE 8080
VOLUME ["/app/data"]
CMD ["node", "scripts/serve.mjs"]
