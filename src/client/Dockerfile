FROM node:20-alpine AS builder

WORKDIR /app

COPY src/client/package*.json ./
RUN npm install

COPY src/client/ .

ARG VITE_API_GATEWAY_URL=http://localhost:3000
ENV VITE_API_GATEWAY_URL=$VITE_API_GATEWAY_URL

RUN npm run build

FROM nginx:alpine

COPY src/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
