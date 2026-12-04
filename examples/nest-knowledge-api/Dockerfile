FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY test ./test
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist/src ./dist/src
RUN mkdir data && chown node:node data
ENV HOST=0.0.0.0 PORT=3200 DATABASE_PATH=/app/data/knowledge.sqlite
USER node
EXPOSE 3200
CMD ["node", "dist/src/main.js"]
