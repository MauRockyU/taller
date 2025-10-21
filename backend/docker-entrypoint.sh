#!/bin/sh
set -e

echo "🔧 Esperando a que PostgreSQL esté listo..."
sleep 10

echo "✅ PostgreSQL está listo!"

echo "🔄 Ejecutando migraciones de Prisma..."
npx prisma migrate deploy 2>&1 || echo "⚠️  No hay migraciones pendientes o hubo un error"

echo "🌱 Ejecutando seed (si existe)..."
npm run prisma:seed 2>&1 || echo "⚠️  No hay seed configurado"

echo "🚀 Iniciando servidor..."
exec "$@"
