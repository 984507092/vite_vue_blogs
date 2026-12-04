FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir data && chown node:node data
COPY src ./src
ENV HOST=0.0.0.0 PORT=3100 NOTES_FILE=/app/data/notes.json
USER node
EXPOSE 3100
CMD ["node", "src/server.js"]
