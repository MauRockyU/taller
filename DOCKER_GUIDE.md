# 🐳 Guía Completa de Docker para el Sistema de Taller

## 📋 Descripción

Este proyecto está **completamente dockerizado**. Puedes levantar toda la infraestructura con un solo comando.

## 🏗️ Servicios Incluidos

El `docker-compose.yml` incluye **7 servicios**:

| Servicio | Descripción | Puerto | Imagen |
|----------|-------------|--------|--------|
| **PostgreSQL** | Base de datos principal | 5432 | postgres:16-alpine |
| **Redis** | Cache y sesiones | 6379 | redis:7-alpine |
| **MinIO** | Almacenamiento S3-compatible | 9000, 9001 | minio/minio |
| **n8n** | Automatizaciones | 5678 | n8nio/n8n |
| **Backend** | API Express + TypeScript | 3000 | (build local) |
| **Frontend** | Next.js (futuro) | 3001 | (build local) |
| **Adminer** | Admin de PostgreSQL | 8080 | adminer |

---

## 🚀 Inicio Rápido

### Opción 1: Levantar TODO (Recomendado)

```bash
# 1. Copiar variables de entorno
cp .env.example .env

# 2. Editar .env (opcional - tiene valores por defecto)
nano .env

# 3. Levantar TODOS los servicios
docker-compose up -d

# 4. Ver logs en tiempo real
docker-compose logs -f backend

# 5. Verificar que todo está corriendo
docker-compose ps
```

### Opción 2: Solo Servicios Auxiliares

Si quieres ejecutar el backend localmente (para desarrollo):

```bash
# Levantar solo PostgreSQL, Redis, MinIO, n8n
docker-compose up -d postgres redis minio n8n adminer

# Luego ejecutar backend localmente
cd backend
npm install
npm run dev
```

---

## 📝 Variables de Entorno

El archivo `.env` controla toda la configuración:

```env
# General
NODE_ENV=development

# PostgreSQL
POSTGRES_USER=taller_user
POSTGRES_PASSWORD=taller_password
POSTGRES_DB=taller_db
POSTGRES_PORT=5432

# Backend
BACKEND_PORT=3000
JWT_SECRET=change-this-in-production
JWT_REFRESH_SECRET=change-this-too-in-production

# Redis
REDIS_PORT=6379

# MinIO
MINIO_PORT=9000
MINIO_CONSOLE_PORT=9001
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin123

# n8n
N8N_PORT=5678
N8N_USER=admin
N8N_PASSWORD=admin123

# Frontend (futuro)
FRONTEND_PORT=3001
NEXT_PUBLIC_API_URL=http://localhost:3000

# Adminer
ADMINER_PORT=8080

# Email (configurar con tu SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=tu-email@gmail.com
SMTP_PASSWORD=tu-password
EMAIL_FROM=noreply@taller.com
```

---

## 🔧 Comandos Útiles

### Gestión de Contenedores

```bash
# Levantar todos los servicios
docker-compose up -d

# Levantar solo algunos servicios
docker-compose up -d postgres redis backend

# Detener todos los servicios
docker-compose down

# Detener y eliminar volúmenes (¡CUIDADO! Borra datos)
docker-compose down -v

# Reiniciar un servicio específico
docker-compose restart backend

# Ver estado de los servicios
docker-compose ps

# Ver logs
docker-compose logs -f                    # Todos
docker-compose logs -f backend            # Solo backend
docker-compose logs -f backend postgres   # Backend + PostgreSQL
```

### Gestión de Logs

```bash
# Ver logs de un servicio
docker-compose logs backend

# Seguir logs en tiempo real
docker-compose logs -f backend

# Ver últimas 100 líneas
docker-compose logs --tail=100 backend

# Ver logs desde hace 10 minutos
docker-compose logs --since 10m backend
```

### Rebuild y Actualización

```bash
# Rebuild del backend (después de cambios en package.json)
docker-compose build backend

# Rebuild sin cache
docker-compose build --no-cache backend

# Rebuild y levantar
docker-compose up -d --build backend

# Rebuild todo
docker-compose build
```

### Ejecución de Comandos Dentro de Contenedores

```bash
# Entrar al contenedor del backend
docker-compose exec backend sh

# Ejecutar migraciones manualmente
docker-compose exec backend npx prisma migrate deploy

# Ejecutar seed
docker-compose exec backend npm run prisma:seed

# Ver Prisma Studio (desde el contenedor)
docker-compose exec backend npx prisma studio

# Entrar a PostgreSQL
docker-compose exec postgres psql -U taller_user -d taller_db
```

---

## 🔍 Verificación y Debugging

### 1. Verificar que los servicios estén corriendo

```bash
docker-compose ps
```

Deberías ver algo como:
```
NAME                STATUS         PORTS
taller_backend      Up             0.0.0.0:3000->3000/tcp
taller_postgres     Up (healthy)   0.0.0.0:5432->5432/tcp
taller_redis        Up (healthy)   0.0.0.0:6379->6379/tcp
taller_minio        Up (healthy)   0.0.0.0:9000-9001->9000-9001/tcp
taller_n8n          Up             0.0.0.0:5678->5678/tcp
taller_adminer      Up             0.0.0.0:8080->8080/tcp
```

### 2. Health Check del Backend

```bash
curl http://localhost:3000/health
```

Respuesta esperada:
```json
{
  "status": "ok",
  "timestamp": "2025-10-21T...",
  "environment": "development",
  "version": "1.0.0"
}
```

### 3. Verificar Logs si algo falla

```bash
# Ver errores del backend
docker-compose logs backend | grep -i error

# Ver últimos logs de PostgreSQL
docker-compose logs --tail=50 postgres

# Ver si hay errores de conexión
docker-compose logs backend | grep -i "connection"
```

### 4. Verificar Conectividad entre Servicios

```bash
# Probar conexión desde backend a PostgreSQL
docker-compose exec backend ping postgres

# Probar conexión a Redis
docker-compose exec backend ping redis

# Probar conexión a MinIO
docker-compose exec backend ping minio
```

---

## 🌐 Acceso a los Servicios

Una vez levantado con `docker-compose up -d`:

| Servicio | URL | Credenciales |
|----------|-----|--------------|
| **API Backend** | http://localhost:3000/api | Bearer Token |
| **Health Check** | http://localhost:3000/health | - |
| **PostgreSQL** | localhost:5432 | taller_user / taller_password |
| **Redis** | localhost:6379 | - |
| **MinIO Console** | http://localhost:9001 | minioadmin / minioadmin123 |
| **n8n** | http://localhost:5678 | admin / admin123 |
| **Adminer** | http://localhost:8080 | postgres / taller_user / taller_password |

---

## 🔒 Configuración de MinIO

MinIO necesita que se cree el bucket manualmente la primera vez:

### Opción 1: Via Web Console

1. Ir a http://localhost:9001
2. Login: `minioadmin` / `minioadmin123`
3. Crear bucket llamado `taller-files`
4. Configurar acceso público si es necesario

### Opción 2: Via CLI (Automático)

```bash
# Instalar mc (MinIO Client)
docker-compose exec minio mc alias set local http://localhost:9000 minioadmin minioadmin123

# Crear bucket
docker-compose exec minio mc mb local/taller-files

# Verificar
docker-compose exec minio mc ls local/
```

---

## 🧪 Flujo de Desarrollo

### Desarrollo Local con Hot Reload

El backend está configurado con volúmenes que permiten hot reload:

```yaml
volumes:
  - ./backend:/app          # Monta tu código local
  - /app/node_modules       # node_modules del contenedor
```

**Esto significa:**
✅ Los cambios en tu código local se reflejan automáticamente
✅ No necesitas rebuil cada vez que cambias algo
✅ Hot reload funciona con `tsx watch`

### Flujo Típico:

```bash
# 1. Levantar servicios
docker-compose up -d

# 2. Ver logs para debugging
docker-compose logs -f backend

# 3. Hacer cambios en el código
# (Los cambios se reflejan automáticamente)

# 4. Si cambias package.json, rebuild:
docker-compose up -d --build backend

# 5. Si cambias el schema de Prisma:
docker-compose exec backend npx prisma migrate dev --name mi_cambio
```

---

## 📊 Base de Datos

### Migraciones

Las migraciones se ejecutan automáticamente al iniciar el backend gracias al script `docker-entrypoint.sh`.

Si necesitas ejecutarlas manualmente:

```bash
# Ejecutar migraciones pendientes
docker-compose exec backend npx prisma migrate deploy

# Crear nueva migración
docker-compose exec backend npx prisma migrate dev --name nombre_migracion

# Ver estado de migraciones
docker-compose exec backend npx prisma migrate status

# Resetear BD (¡CUIDADO! Borra todo)
docker-compose exec backend npx prisma migrate reset
```

### Seed

```bash
# Ejecutar seed
docker-compose exec backend npm run prisma:seed

# Ver datos con Prisma Studio
docker-compose exec backend npx prisma studio
# Luego abrir http://localhost:5555
```

### Backup de PostgreSQL

```bash
# Crear backup
docker-compose exec postgres pg_dump -U taller_user taller_db > backup.sql

# Restaurar backup
docker-compose exec -T postgres psql -U taller_user -d taller_db < backup.sql
```

---

## 🏭 Producción

### docker-compose.prod.yml

Para producción, crea un archivo separado:

```yaml
version: '3.8'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    environment:
      NODE_ENV: production
    command: npm start  # Sin hot reload
    restart: always
```

Luego ejecuta:
```bash
docker-compose -f docker-compose.prod.yml up -d
```

### Variables de Entorno en Producción

```bash
# Crear .env.production con valores seguros
JWT_SECRET=$(openssl rand -base64 32)
JWT_REFRESH_SECRET=$(openssl rand -base64 32)

# Usar archivo específico
docker-compose --env-file .env.production up -d
```

---

## 🐛 Troubleshooting

### Problema: "Port already in use"

```bash
# Encontrar proceso usando el puerto
lsof -i :3000

# Matar proceso
kill -9 <PID>

# O cambiar puerto en .env
BACKEND_PORT=3001
```

### Problema: "Cannot connect to database"

```bash
# Verificar que PostgreSQL esté healthy
docker-compose ps postgres

# Ver logs de PostgreSQL
docker-compose logs postgres

# Verificar variables de entorno
docker-compose exec backend env | grep DATABASE_URL

# Reiniciar PostgreSQL
docker-compose restart postgres
```

### Problema: "Module not found" después de npm install

```bash
# Rebuild sin cache
docker-compose build --no-cache backend

# O borrar volúmenes de node_modules
docker-compose down
docker volume rm taller_backend_node_modules
docker-compose up -d --build
```

### Problema: Backend no inicia

```bash
# Ver logs completos
docker-compose logs backend

# Entrar al contenedor para debugging
docker-compose exec backend sh

# Verificar que las dependencias estén instaladas
docker-compose exec backend ls -la node_modules

# Verificar que Prisma esté generado
docker-compose exec backend ls -la node_modules/.prisma
```

### Problema: MinIO no guarda archivos

```bash
# Verificar que el bucket exista
docker-compose exec minio mc ls local/

# Crear bucket si no existe
docker-compose exec minio mc mb local/taller-files

# Verificar permisos
docker-compose exec minio mc policy set public local/taller-files
```

---

## 📚 Recursos Adicionales

### Documentos Relacionados
- `SETUP_GUIDE.md` - Guía de instalación general
- `BACKEND_COMPLETE.md` - Documentación completa del backend
- `docker-compose.yml` - Configuración de servicios

### Comandos Docker Útiles

```bash
# Ver uso de recursos
docker stats

# Limpiar todo (¡CUIDADO!)
docker system prune -a --volumes

# Ver espacio usado
docker system df

# Eliminar imágenes no usadas
docker image prune

# Eliminar contenedores detenidos
docker container prune

# Eliminar volúmenes no usados
docker volume prune
```

---

## ✅ Checklist de Inicio

- [ ] Copiar `.env.example` a `.env`
- [ ] Editar `.env` con tus configuraciones
- [ ] Ejecutar `docker-compose up -d`
- [ ] Verificar con `docker-compose ps`
- [ ] Crear bucket en MinIO (http://localhost:9001)
- [ ] Probar health check: `curl http://localhost:3000/health`
- [ ] Probar login: `curl -X POST http://localhost:3000/api/auth/login ...`
- [ ] Ver Adminer: http://localhost:8080

---

## 🎉 ¡Listo!

Tu sistema completo está corriendo en Docker. Todos los servicios están conectados entre sí en la red `taller_network` y pueden comunicarse usando sus nombres de servicio (postgres, redis, minio, etc).

**Para detener todo:**
```bash
docker-compose down
```

**Para reiniciar desde cero:**
```bash
docker-compose down -v  # Borra volúmenes
docker-compose up -d --build  # Rebuild y levantar
```
