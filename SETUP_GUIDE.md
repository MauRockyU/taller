# 🚀 Guía de Instalación y Configuración

## Prerrequisitos

Antes de comenzar, asegúrate de tener instalado:

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **Docker** y **Docker Compose**
- **Git**

## 📦 Paso 1: Instalación

```bash
# 1. Clonar el repositorio (si aplica)
# git clone <repository-url>
cd taller

# 2. Copiar archivo de variables de entorno
cp .env.example .env

# 3. Editar .env con tus configuraciones
nano .env  # o usa tu editor preferido

# 4. Instalar dependencias del backend
cd backend
npm install
cd ..
```

## ⚙️ Paso 2: Configurar Variables de Entorno

Edita el archivo `.env` y configura:

```env
# Base de datos
DATABASE_URL=postgresql://taller_user:taller_password@localhost:5432/taller_db

# JWT (cambiar en producción)
JWT_SECRET=tu-secret-key-super-seguro-aqui
JWT_REFRESH_SECRET=tu-refresh-secret-key-aqui

# Email (configurar con tu cuenta)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=tu-email@gmail.com
SMTP_PASSWORD=tu-contraseña-de-aplicación
EMAIL_FROM=noreply@taller.com

# MinIO
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin123
MINIO_BUCKET_NAME=taller-files
```

## 🐳 Paso 3: Levantar Servicios Docker

```bash
# Levantar PostgreSQL, Redis, MinIO, n8n
docker-compose up -d

# Verificar que los servicios estén corriendo
docker-compose ps

# Ver logs si hay problemas
docker-compose logs -f
```

## 🗄️ Paso 4: Configurar Base de Datos

```bash
cd backend

# 1. Generar cliente de Prisma
npm run prisma:generate

# 2. Ejecutar migraciones (crear tablas)
npm run prisma:migrate

# 3. Poblar con datos de prueba
npm run prisma:seed

# 4. Abrir Prisma Studio (opcional - explorar BD)
npm run db:studio
```

## ▶️ Paso 5: Iniciar el Backend

```bash
# Desde la carpeta backend
npm run dev

# El servidor debería iniciar en http://localhost:3000
```

Deberías ver algo como:
```
🚀 Servidor corriendo en puerto 3000
📝 Entorno: development
🔗 API disponible en: http://localhost:3000/api
💚 Health check: http://localhost:3000/health
```

## 🧪 Paso 6: Probar la API

### Opción 1: Health Check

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

### Opción 2: Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@taller.com",
    "password": "admin123"
  }'
```

Respuesta esperada:
```json
{
  "status": "success",
  "data": {
    "user": {...},
    "accessToken": "eyJhbGciOiJIUzI1...",
    "refreshToken": "eyJhbGciOiJIUzI1..."
  }
}
```

**Guardar el `accessToken` para usarlo en las siguientes requests**

### Opción 3: Crear Cliente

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

## 🔍 Servicios Disponibles

Una vez todo configurado, tendrás acceso a:

| Servicio | URL | Credenciales |
|----------|-----|--------------|
| **API Backend** | http://localhost:3000/api | - |
| **Health Check** | http://localhost:3000/health | - |
| **PostgreSQL** | localhost:5432 | taller_user / taller_password |
| **Redis** | localhost:6379 | - |
| **MinIO Console** | http://localhost:9001 | minioadmin / minioadmin123 |
| **n8n** | http://localhost:5678 | admin / admin123 |
| **Adminer (DB)** | http://localhost:8080 | - |
| **Prisma Studio** | http://localhost:5555 | `npm run db:studio` |

## 📋 Usuarios de Prueba

Después de ejecutar `npm run prisma:seed`:

```
Admin:
  Email: admin@taller.com
  Password: admin123
  Role: ADMIN

Mecánico:
  Email: mecanico@taller.com
  Password: mecanico123
  Role: MECANICO
```

## 📚 Endpoints Principales

### Autenticación
```
POST   /api/auth/register    - Registrar usuario
POST   /api/auth/login       - Login
POST   /api/auth/refresh     - Refresh token
POST   /api/auth/logout      - Logout
```

### Clientes
```
GET    /api/customers           - Listar clientes
POST   /api/customers           - Crear cliente
GET    /api/customers/:id       - Obtener cliente
PUT    /api/customers/:id       - Actualizar cliente
DELETE /api/customers/:id       - Eliminar cliente
GET    /api/customers/:id/stats - Estadísticas
```

### Vehículos
```
GET    /api/vehicles                - Listar vehículos
POST   /api/vehicles                - Crear vehículo
GET    /api/vehicles/:id            - Obtener vehículo
PUT    /api/vehicles/:id            - Actualizar vehículo
PATCH  /api/vehicles/:id/kilometers - Actualizar km
```

### Órdenes de Trabajo
```
GET    /api/work-orders                   - Listar órdenes
POST   /api/work-orders                   - Crear orden
GET    /api/work-orders/:id               - Obtener orden
PATCH  /api/work-orders/:id/status        - Cambiar estado
GET    /api/work-orders/track/:orderNumber - Tracking público
```

### Inspecciones
```
GET    /api/inspections              - Listar inspecciones
POST   /api/inspections              - Crear inspección
POST   /api/inspections/:id/photos   - Upload fotos
GET    /api/inspections/checklist-template - Template
```

### Productos
```
GET    /api/products                    - Listar productos
POST   /api/products                    - Crear producto
GET    /api/products/inventory/low-stock - Stock bajo
POST   /api/products/inventory/movement  - Movimiento de stock
```

### Proveedores
```
GET    /api/suppliers                 - Listar proveedores
POST   /api/suppliers                 - Crear proveedor
GET    /api/suppliers/compare/:productId - Comparar precios
```

## 🛠️ Comandos Útiles

### Docker
```bash
# Levantar servicios
npm run docker:up

# Detener servicios
npm run docker:down

# Ver logs
npm run docker:logs

# Reiniciar servicios
docker-compose restart
```

### Base de Datos
```bash
cd backend

# Generar cliente Prisma
npm run prisma:generate

# Crear migración
npm run prisma:migrate

# Abrir Prisma Studio
npm run db:studio

# Resetear BD (¡cuidado!)
npm run prisma:reset
```

### Desarrollo
```bash
# Backend en modo desarrollo (hot reload)
npm run dev:backend

# Build de producción
npm run build

# Iniciar en producción
npm run start
```

## 🐛 Solución de Problemas

### Error: "Port 3000 already in use"
```bash
# Cambiar puerto en .env
PORT=3001
```

### Error: "Cannot connect to database"
```bash
# Verificar que PostgreSQL esté corriendo
docker-compose ps

# Revisar logs de PostgreSQL
docker-compose logs postgres

# Verificar DATABASE_URL en .env
```

### Error: "MinIO connection failed"
```bash
# Verificar que MinIO esté corriendo
docker-compose ps

# Crear bucket manualmente
# 1. Ir a http://localhost:9001
# 2. Login con minioadmin/minioadmin123
# 3. Crear bucket 'taller-files'
```

### Error: "Email not sending"
```bash
# Si usas Gmail:
# 1. Habilitar verificación en 2 pasos
# 2. Crear contraseña de aplicación
# 3. Usar esa contraseña en SMTP_PASSWORD
```

## 📊 Verificar Instalación

Ejecuta este script para verificar que todo funciona:

```bash
#!/bin/bash

echo "🔍 Verificando instalación..."

# 1. Health check
echo "1. Health check..."
curl -s http://localhost:3000/health | grep "ok" && echo "✅ Backend OK" || echo "❌ Backend no responde"

# 2. Database
echo "2. Database..."
docker-compose ps postgres | grep "Up" && echo "✅ PostgreSQL OK" || echo "❌ PostgreSQL no está corriendo"

# 3. Redis
echo "3. Redis..."
docker-compose ps redis | grep "Up" && echo "✅ Redis OK" || echo "❌ Redis no está corriendo"

# 4. MinIO
echo "4. MinIO..."
curl -s http://localhost:9001 >/dev/null && echo "✅ MinIO OK" || echo "❌ MinIO no está corriendo"

# 5. Login
echo "5. Probando login..."
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@taller.com","password":"admin123"}' \
  | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)

if [ -n "$TOKEN" ]; then
  echo "✅ Login exitoso"
  echo "Token: ${TOKEN:0:50}..."
else
  echo "❌ Login falló"
fi

echo ""
echo "🎉 Verificación completa!"
```

Guarda este script como `verify.sh`, dale permisos con `chmod +x verify.sh` y ejecútalo con `./verify.sh`

## 📖 Próximos Pasos

Una vez que tengas todo funcionando:

1. **Explorar la API** con Postman o Insomnia
2. **Revisar la documentación** en `BACKEND_COMPLETE.md`
3. **Empezar con el Frontend** (Next.js)
4. **Crear la App Móvil** (React Native)
5. **Configurar Swagger** para documentación interactiva
6. **Agregar tests** unitarios

## 🆘 Soporte

Si encuentras problemas:

1. Revisa los logs: `docker-compose logs -f`
2. Revisa el archivo `.env`
3. Verifica que todos los servicios estén corriendo
4. Consulta `BACKEND_COMPLETE.md` para más detalles

---

**¡Feliz desarrollo! 🚀**
