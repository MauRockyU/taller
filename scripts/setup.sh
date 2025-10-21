#!/bin/bash

echo "=================================================="
echo "  Sistema de Gestión para Taller Mecánico"
echo "  Script de Instalación"
echo "=================================================="
echo ""

# Verificar Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js no está instalado. Por favor instalar Node.js >= 20.0.0"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    echo "❌ Node.js version $NODE_VERSION es menor a 20. Por favor actualizar."
    exit 1
fi

echo "✅ Node.js $(node -v) detectado"

# Verificar npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm no está instalado"
    exit 1
fi

echo "✅ npm $(npm -v) detectado"

# Verificar Docker
if ! command -v docker &> /dev/null; then
    echo "⚠️  Docker no está instalado. Se necesita para desarrollo local."
    echo "   Puedes instalarlo desde: https://docs.docker.com/get-docker/"
fi

# Copiar .env si no existe
if [ ! -f .env ]; then
    echo ""
    echo "📝 Creando archivo .env desde .env.example..."
    cp .env.example .env
    echo "✅ Archivo .env creado. Por favor edítalo con tus configuraciones."
else
    echo "ℹ️  El archivo .env ya existe, no se sobrescribirá."
fi

# Instalar dependencias
echo ""
echo "📦 Instalando dependencias del proyecto..."
npm install

echo ""
echo "📦 Instalando dependencias del backend..."
cd backend && npm install && cd ..

echo ""
echo "📦 Instalando dependencias del frontend..."
cd frontend && npm install && cd ..

echo ""
echo "📦 Instalando dependencias de la app móvil..."
cd mobile && npm install && cd ..

echo ""
echo "=================================================="
echo "  ✅ Instalación completada!"
echo "=================================================="
echo ""
echo "Próximos pasos:"
echo ""
echo "1. Editar el archivo .env con tus configuraciones"
echo "2. Levantar servicios Docker:"
echo "   $ npm run docker:up"
echo ""
echo "3. Configurar base de datos:"
echo "   $ cd backend"
echo "   $ npm run prisma:generate"
echo "   $ npm run prisma:migrate"
echo "   $ npm run prisma:seed"
echo ""
echo "4. Iniciar aplicación:"
echo "   $ npm run dev"
echo ""
echo "=================================================="
echo "  Documentación completa en README.md"
echo "=================================================="
