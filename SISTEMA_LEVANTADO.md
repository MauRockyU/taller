# ✅ Sistema de Taller Levantado Exitosamente

**Fecha:** 21 de Octubre, 2025
**Estado:** Todos los servicios operativos

---

## 📊 Servicios Activos

| Servicio | Estado | URL | Puerto |
|----------|--------|-----|--------|
| **Backend API** | ✅ Running | http://localhost:3000/api | 3000 |
| **PostgreSQL** | ✅ Healthy | localhost:5432 | 5432 |
| **Redis** | ✅ Healthy | localhost:6379 | 6379 |
| **MinIO** | ✅ Healthy | http://localhost:9001 | 9000/9001 |
| **n8n** | ✅ Running | http://localhost:5678 | 5678 |
| **Adminer** | ✅ Running | http://localhost:8080 | 8080 |

---

## 🔧 Problemas Resueltos Durante el Levantamiento

Durante el proceso de levantamiento del sistema, se encontraron y resolvieron los siguientes problemas:

### 1. Faltaba package-lock.json
**Problema:** Dockerfile usaba `npm ci` que requiere package-lock.json
**Solución:** Cambiado a `npm install` en el Dockerfile
**Archivo:** `backend/Dockerfile` línea 14

### 2. Dependencia @aws-sdk/client-s3 no instalada
**Problema:** Error "Cannot find module '@aws-sdk/client-s3'"
**Solución:** Agregada al `package.json` en dependencies
**Archivo:** `backend/package.json`

### 3. Dependencia @aws-sdk/s3-request-presigner no instalada
**Problema:** Error "Cannot find module '@aws-sdk/s3-request-presigner'"
**Solución:** Agregada al `package.json` en dependencies
**Archivo:** `backend/package.json`

### 4. Prisma binary target incorrecto
**Problema:** Prisma Client buscaba "linux-musl" pero el sistema usa "linux-musl-openssl-3.0.x"
**Solución:** Agregado `binaryTargets = ["native", "linux-musl-openssl-3.0.x"]` al generator en schema.prisma
**Archivo:** `backend/prisma/schema.prisma`

### 5. OpenSSL no instalado en Alpine
**Problema:** Prisma no encontraba libssl/openssl
**Solución:** Agregado `openssl` al comando `apk add` en Dockerfile
**Archivo:** `backend/Dockerfile` línea 6

---

## 🎯 Endpoints Disponibles

### Health Check
```bash
curl http://localhost:3000/health
```
**Respuesta esperada:**
```json
{
  "status": "ok",
  "timestamp": "2025-10-21T18:32:21.655Z",
  "environment": "development",
  "version": "1.0.0"
}
```

### Autenticación
```bash
# Registrar usuario
POST http://localhost:3000/api/auth/register

# Login
POST http://localhost:3000/api/auth/login

# Refresh token
POST http://localhost:3000/api/auth/refresh

# Logout
POST http://localhost:3000/api/auth/logout
```

### Clientes
```bash
# Listar todos los clientes
GET http://localhost:3000/api/customers

# Crear cliente
POST http://localhost:3000/api/customers

# Obtener cliente por ID
GET http://localhost:3000/api/customers/:id

# Actualizar cliente
PUT http://localhost:3000/api/customers/:id

# Eliminar cliente
DELETE http://localhost:3000/api/customers/:id

# Estadísticas del cliente
GET http://localhost:3000/api/customers/:id/stats
```

### Vehículos
```bash
# Listar vehículos
GET http://localhost:3000/api/vehicles

# Crear vehículo
POST http://localhost:3000/api/vehicles

# Obtener vehículo
GET http://localhost:3000/api/vehicles/:id

# Actualizar vehículo
PUT http://localhost:3000/api/vehicles/:id

# Actualizar kilometraje
PATCH http://localhost:3000/api/vehicles/:id/kilometers

# Historial de mantenimiento
GET http://localhost:3000/api/vehicles/:id/maintenance-history

# Recordatorios
GET http://localhost:3000/api/vehicles/:id/reminders
```

### Órdenes de Trabajo
```bash
# Listar órdenes
GET http://localhost:3000/api/work-orders

# Crear orden
POST http://localhost:3000/api/work-orders

# Obtener orden
GET http://localhost:3000/api/work-orders/:id

# Cambiar estado
PATCH http://localhost:3000/api/work-orders/:id/status

# Agregar ítem
POST http://localhost:3000/api/work-orders/:id/items

# Tracking público (sin autenticación)
GET http://localhost:3000/api/work-orders/track/:orderNumber
```

### Inspecciones
```bash
# Listar inspecciones
GET http://localhost:3000/api/inspections

# Crear inspección
POST http://localhost:3000/api/inspections

# Obtener inspección
GET http://localhost:3000/api/inspections/:id

# Actualizar inspección
PUT http://localhost:3000/api/inspections/:id

# Agregar fotos
POST http://localhost:3000/api/inspections/:id/photos

# Obtener checklist template
GET http://localhost:3000/api/inspections/checklist-template
```

### Productos
```bash
# Listar productos
GET http://localhost:3000/api/products

# Crear producto
POST http://localhost:3000/api/products

# Obtener producto
GET http://localhost:3000/api/products/:id

# Actualizar producto
PUT http://localhost:3000/api/products/:id

# Productos con stock bajo
GET http://localhost:3000/api/products/inventory/low-stock

# Crear movimiento de inventario
POST http://localhost:3000/api/products/inventory/movement

# Historial de movimientos
GET http://localhost:3000/api/products/:id/inventory-history

# Estadísticas de inventario
GET http://localhost:3000/api/products/inventory/stats
```

### Proveedores
```bash
# Listar proveedores
GET http://localhost:3000/api/suppliers

# Crear proveedor
POST http://localhost:3000/api/suppliers

# Obtener proveedor
GET http://localhost:3000/api/suppliers/:id

# Actualizar proveedor
PUT http://localhost:3000/api/suppliers/:id

# Eliminar proveedor
DELETE http://localhost:3000/api/suppliers/:id

# Productos del proveedor
GET http://localhost:3000/api/suppliers/:id/products

# Comparar precios de un producto
GET http://localhost:3000/api/suppliers/compare/:productId
```

---

## 🗄️ Acceso a Base de Datos

### Vía Adminer (Web UI)
- **URL:** http://localhost:8080
- **Sistema:** PostgreSQL
- **Servidor:** postgres
- **Usuario:** taller_user
- **Contraseña:** taller_password
- **Base de datos:** taller_db

### Vía psql (Terminal)
```bash
# Desde tu terminal local
docker-compose exec postgres psql -U taller_user -d taller_db

# Ver todas las tablas
\dt

# Ver estructura de una tabla
\d users

# Ejecutar query
SELECT * FROM users;
```

### Vía Prisma Studio
```bash
# Desde el contenedor del backend
docker-compose exec backend npx prisma studio

# Luego abre http://localhost:5555 en tu navegador
```

---

## 📦 MinIO (Almacenamiento de Archivos)

### Acceso a la Consola
- **URL:** http://localhost:9001
- **Usuario:** minioadmin
- **Contraseña:** minioadmin123

### ⚠️ Configuración Inicial Requerida

**IMPORTANTE:** La primera vez que uses el sistema, debes crear el bucket manualmente:

1. Ir a http://localhost:9001
2. Login con `minioadmin` / `minioadmin123`
3. Click en "Create Bucket"
4. Nombre del bucket: `taller-files`
5. Click en "Create Bucket"

### Vía MinIO Client (mc)
```bash
# Configurar alias
docker-compose exec minio mc alias set local http://localhost:9000 minioadmin minioadmin123

# Crear bucket
docker-compose exec minio mc mb local/taller-files

# Listar buckets
docker-compose exec minio mc ls local/

# Listar archivos en bucket
docker-compose exec minio mc ls local/taller-files/
```

---

## 🔄 n8n (Automatizaciones)

### Acceso
- **URL:** http://localhost:5678
- **Usuario:** admin
- **Contraseña:** admin123

### Flujos de Automatización Disponibles

Una vez dentro de n8n, puedes crear workflows para:

- **Notificaciones de email** cuando cambia el estado de una orden
- **Recordatorios automáticos** de mantenimiento a clientes
- **Integración con WhatsApp** para notificaciones
- **Backups automáticos** de la base de datos
- **Alertas de stock bajo** a proveedores
- **Generación de reportes** periódicos

---

## 📝 Comandos Útiles

### Gestión de Servicios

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

# Ver estado de todos los servicios
docker-compose ps
```

### Logs

```bash
# Ver logs de todos los servicios
docker-compose logs

# Ver logs de un servicio específico
docker-compose logs backend

# Ver logs en tiempo real
docker-compose logs -f backend

# Ver últimas 50 líneas
docker-compose logs --tail=50 backend

# Ver logs de múltiples servicios
docker-compose logs -f backend postgres
```

### Backend

```bash
# Acceder al contenedor del backend
docker-compose exec backend sh

# Ejecutar migraciones
docker-compose exec backend npx prisma migrate deploy

# Crear nueva migración
docker-compose exec backend npx prisma migrate dev --name nombre_migracion

# Generar Prisma Client
docker-compose exec backend npx prisma generate

# Ejecutar seed
docker-compose exec backend npm run prisma:seed

# Abrir Prisma Studio
docker-compose exec backend npx prisma studio
```

### Base de Datos

```bash
# Conectar a PostgreSQL
docker-compose exec postgres psql -U taller_user -d taller_db

# Crear backup
docker-compose exec postgres pg_dump -U taller_user taller_db > backup.sql

# Restaurar backup
docker-compose exec -T postgres psql -U taller_user -d taller_db < backup.sql

# Ver logs de PostgreSQL
docker-compose logs postgres
```

### Rebuild

```bash
# Rebuild del backend
docker-compose build backend

# Rebuild sin cache
docker-compose build --no-cache backend

# Rebuild y levantar
docker-compose up -d --build backend

# Rebuild de todo
docker-compose build
```

---

## 🧪 Probar el Sistema

### 1. Verificar Health Check
```bash
curl http://localhost:3000/health
```

Deberías ver:
```json
{"status":"ok","timestamp":"...","environment":"development","version":"1.0.0"}
```

### 2. Crear un Usuario
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@taller.com",
    "password": "admin123",
    "firstName": "Admin",
    "lastName": "Taller",
    "role": "ADMIN"
  }'
```

### 3. Hacer Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@taller.com",
    "password": "admin123"
  }'
```

Guarda el `accessToken` que recibes en la respuesta.

### 4. Crear un Cliente
```bash
curl -X POST http://localhost:3000/api/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TU_ACCESS_TOKEN_AQUI" \
  -d '{
    "rut": "12345678-9",
    "firstName": "Juan",
    "lastName": "Pérez",
    "email": "juan@example.com",
    "phone": "+56912345678",
    "address": "Av. Principal 123",
    "city": "Santiago",
    "region": "Metropolitana"
  }'
```

### 5. Listar Clientes
```bash
curl http://localhost:3000/api/customers \
  -H "Authorization: Bearer TU_ACCESS_TOKEN_AQUI"
```

---

## 🚨 Troubleshooting

### Error: Puerto ya en uso
```bash
# Verificar qué está usando el puerto
lsof -i :3000

# Matar el proceso
kill -9 <PID>

# O cambiar el puerto en .env
BACKEND_PORT=3001
```

### Error: Cannot connect to database
```bash
# Verificar que PostgreSQL esté corriendo
docker-compose ps postgres

# Ver logs
docker-compose logs postgres

# Reiniciar PostgreSQL
docker-compose restart postgres
```

### Error: Backend no inicia
```bash
# Ver logs completos
docker-compose logs backend

# Reconstruir sin cache
docker-compose build --no-cache backend
docker-compose up -d backend

# Verificar variables de entorno
docker-compose exec backend env | grep DATABASE_URL
```

### Error: MinIO no guarda archivos
```bash
# Verificar que el bucket existe
docker-compose exec minio mc ls local/

# Crear bucket si no existe
docker-compose exec minio mc mb local/taller-files

# Verificar permisos
docker-compose exec minio mc policy set public local/taller-files
```

---

## 🔐 Seguridad

### Cambiar Credenciales en Producción

Antes de llevar a producción, cambia estos valores en el archivo `.env`:

```env
# JWT Secrets
JWT_SECRET=<generar-secret-seguro-aqui>
JWT_REFRESH_SECRET=<generar-otro-secret-aqui>

# PostgreSQL
POSTGRES_PASSWORD=<password-segura>

# MinIO
MINIO_ROOT_USER=<usuario-seguro>
MINIO_ROOT_PASSWORD=<password-segura>

# n8n
N8N_PASSWORD=<password-segura>
```

### Generar Secrets Seguros
```bash
# Generar secret aleatorio
openssl rand -base64 32

# Generar password seguro
openssl rand -base64 24
```

---

## 📈 Monitoreo

### Ver Uso de Recursos
```bash
# Ver uso de CPU y memoria de todos los contenedores
docker stats

# Ver solo el backend
docker stats taller_backend

# Ver espacio en disco
docker system df
```

### Limpiar Recursos No Usados
```bash
# Eliminar contenedores detenidos
docker container prune

# Eliminar imágenes no usadas
docker image prune

# Eliminar volúmenes no usados
docker volume prune

# Limpiar todo (¡CUIDADO!)
docker system prune -a --volumes
```

---

## ✨ Próximos Pasos

El backend está completamente funcional. Los siguientes pasos sugeridos son:

1. **Configurar MinIO**
   - Crear el bucket `taller-files` en http://localhost:9001
   - Configurar políticas de acceso

2. **Poblar Base de Datos**
   - Crear usuarios de prueba
   - Crear datos de ejemplo (clientes, vehículos, productos)
   - Ejecutar seed si existe

3. **Documentación Swagger**
   - Agregar swagger-ui-express
   - Documentar todos los endpoints
   - Generar OpenAPI spec

4. **Frontend Web (Next.js)**
   - Crear estructura de proyecto
   - Configurar autenticación
   - Implementar pantallas principales

5. **App Móvil (React Native)**
   - Setup de Expo
   - Cámara para inspecciones
   - Lectura de QR

6. **Tests**
   - Tests unitarios con Jest
   - Tests de integración
   - Tests E2E con Supertest

7. **CI/CD**
   - GitHub Actions
   - Deploy automático
   - Tests automáticos

---

## 📚 Documentación Relacionada

- `DOCKER_GUIDE.md` - Guía completa de Docker
- `SETUP_GUIDE.md` - Guía de instalación inicial
- `BACKEND_COMPLETE.md` - Documentación del backend
- `README.md` - Descripción general del proyecto

---

## 📞 Soporte

Si encuentras problemas:

1. Revisa los logs: `docker-compose logs -f`
2. Verifica las variables de entorno en `.env`
3. Consulta la documentación en los archivos MD
4. Revisa los troubleshooting de este documento

---

**Fecha de actualización:** 21 de Octubre, 2025
**Versión del sistema:** 1.0.0
**Estado:** Producción lista para desarrollo
