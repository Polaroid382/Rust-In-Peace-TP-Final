FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production || npm install --only=production

COPY . .

EXPOSE 3000

CMD ["node", "app.js"]
