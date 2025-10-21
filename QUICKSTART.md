# 🚀 Inicio Rápido - 5 Minutos

Esta guía te permitirá tener el sistema corriendo en 5 minutos.

## Prerrequisitos

```bash
# Verificar Node.js (necesitas >= 20)
node --version

# Verificar npm
npm --version

# Verificar Docker
docker --version
docker-compose --version
```

Si falta algo, instalar desde:
- Node.js: https://nodejs.org/ (versión LTS)
- Docker: https://docs.docker.com/get-docker/

## Instalación Automática

### Opción 1: Script de Setup (Recomendado)

```bash
# Dar permisos y ejecutar
chmod +x scripts/setup.sh
./scripts/setup.sh

# El script hará:
# ✓ Verificar dependencias
# ✓ Crear archivo .env
# ✓ Instalar todas las dependencias npm
```

### Opción 2: Manual

```bash
# 1. Copiar variables de entorno
cp .env.example .env

# 2. Instalar dependencias
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
cd mobile && npm install && cd ..
```

## Configurar Base de Datos

```bash
# 1. Levantar servicios (PostgreSQL, Redis, MinIO, n8n)
npm run docker:up

# Esperar 10 segundos a que levanten los servicios
# Deberías ver: "database system is ready to accept connections"

# 2. Configurar Prisma
cd backend
npm run prisma:generate   # Genera el cliente de Prisma
npm run prisma:migrate    # Crea las tablas en la BD
npm run prisma:seed       # Puebla con datos de ejemplo
cd ..
```

## Iniciar el Sistema

```bash
# Opción A: Todo junto (backend + frontend)
npm run dev

# Opción B: Por separado
npm run dev:backend    # Puerto 3000
npm run dev:frontend   # Puerto 3001
npm run dev:mobile     # Expo para móvil
```

## Acceder al Sistema

### Aplicación Web
Abre tu navegador en: http://localhost:3001

**Credenciales de prueba:**
```
Admin:
  Email: admin@taller.com
  Password: admin123

Mecánico:
  Email: mecanico@taller.com
  Password: mecanico123
```

### API Backend
- **URL**: http://localhost:3000
- **Health check**: http://localhost:3000/health
- **Documentación**: http://localhost:3000/api/docs (próximamente)

### Servicios Adicionales

| Servicio | URL | Usuario | Contraseña |
|----------|-----|---------|------------|
| MinIO (Archivos) | http://localhost:9001 | minioadmin | minioadmin123 |
| n8n (Automatizaciones) | http://localhost:5678 | admin | admin123 |
| Adminer (DB Admin) | http://localhost:8080 | - | - |
| Prisma Studio | http://localhost:5555 | - | - |

Para abrir Prisma Studio:
```bash
npm run db:studio
```

## Probar la API

### Con curl:

```bash
# Health check
curl http://localhost:3000/health

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@taller.com",
    "password": "admin123"
  }'

# Listar clientes (necesitas el token del login)
curl http://localhost:3000/api/customers \
  -H "Authorization: Bearer TU_TOKEN_AQUI"
```

### Con Postman/Insomnia:

1. Importar colección (crear en `/docs/postman_collection.json`)
2. Crear environment con:
   - `base_url`: http://localhost:3000
   - `token`: (se llena automáticamente al hacer login)

## Datos de Ejemplo

El seed creó:

**Usuarios:**
- Admin: admin@taller.com / admin123
- Mecánico: mecanico@taller.com / mecanico123

**Clientes:**
- María González (cliente@example.com)

**Vehículos:**
- Toyota Corolla 2020 (Patente: ABCD12)

**Productos:**
- Aceite Motor 5W-30
- Filtro de Aceite
- Pastillas de Freno

**Proveedores:**
- Repuestos Chile S.A.

## Comandos Útiles

```bash
# Ver logs de Docker
npm run docker:logs

# Detener servicios Docker
npm run docker:down

# Reiniciar base de datos (BORRA TODO!)
cd backend && npm run prisma:reset && cd ..

# Formatear código
npm run lint:fix

# Ejecutar tests
npm test

# Ver estructura de BD
npm run db:studio
```

## Solución de Problemas

### Puerto 3000 ya en uso
```bash
# Encontrar proceso
lsof -i :3000

# Matar proceso (cambiar PID)
kill -9 PID

# O cambiar puerto en .env
PORT=3001
```

### Error "Cannot connect to Docker"
```bash
# Iniciar Docker Desktop (Windows/Mac)
# O iniciar servicio Docker (Linux)
sudo systemctl start docker
```

### Error de Prisma "Environment variable not found"
```bash
# Verificar que existe .env
ls -la .env

# Verificar que tiene DATABASE_URL
cat .env | grep DATABASE_URL

# Regenerar cliente Prisma
cd backend && npm run prisma:generate
```

### Base de datos no se conecta
```bash
# Verificar que PostgreSQL está corriendo
docker ps | grep postgres

# Ver logs de PostgreSQL
docker logs taller_postgres

# Reiniciar contenedor
docker restart taller_postgres
```

## Próximos Pasos

1. **Explorar el código:**
   - `backend/src/` - Lógica del servidor
   - `backend/prisma/schema.prisma` - Modelo de datos
   - `frontend/src/` - Interfaz web

2. **Leer documentación:**
   - `README.md` - Documentación completa
   - `docs/ARQUITECTURA.md` - Arquitectura del sistema
   - `docs/CIBERSEGURIDAD.md` - Seguridad
   - `docs/MODELO-NEGOCIO.md` - Modelo de negocio

3. **Empezar a desarrollar:**
   - Crear tu primer endpoint en `backend/src/routes/`
   - Crear tu primer componente en `frontend/src/components/`
   - Modificar el schema en `backend/prisma/schema.prisma`

4. **Configurar para producción:**
   - Cambiar todos los secretos en `.env`
   - Configurar dominio y SSL
   - Configurar backups automáticos

## Obtener Ayuda

- 📖 **Documentación**: Ver carpeta `/docs`
- 🐛 **Reportar bug**: Crear issue en GitHub
- 💬 **Preguntas**: Abrir discussion en GitHub
- 📧 **Contacto**: tu-email@ejemplo.com

---

**¡Listo! Ya tienes el sistema corriendo.** 🎉

Ahora puedes empezar a desarrollar o personalizar según tus necesidades.
