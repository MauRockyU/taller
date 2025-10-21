# Dockerfile para Backend (Node.js + Express + TypeScript)

FROM node:20-alpine AS base

# Instalar dependencias del sistema incluyendo openssl para Prisma
RUN apk add --no-cache libc6-compat bash curl openssl

WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./
COPY prisma ./prisma/

# Instalar dependencias
RUN npm install

# Generar Prisma Client
RUN npx prisma generate

# Copiar código fuente
COPY . .

# Copiar script de inicio
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Exponer puerto
EXPOSE 3000

# Usar el script de inicio
ENTRYPOINT ["docker-entrypoint.sh"]

# Comando por defecto
CMD ["npm", "run", "dev"]
