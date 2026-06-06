FROM node:20-alpine AS builder

WORKDIR /app

# Copiar archivos de configuración
COPY package*.json ./
COPY tsconfig.json ./

# Instalar TODAS las dependencias (incluyendo devDependencies)
RUN npm install

# Copiar código fuente
COPY src ./src

# Compilar TypeScript (tsc ahora está disponible)
RUN npx tsc

# Etapa de producción
FROM node:20-alpine

WORKDIR /app

# Copiar built files y dependencias
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

# Instalar SOLO dependencias de producción
RUN npm install --only=production

EXPOSE 8080

CMD ["node", "dist/app.js"]