# Sistema de Gestión para Taller Mecánico Automotriz

Sistema integral para la gestión de talleres mecánicos pequeños, con gestión de órdenes de trabajo, inventario, facturación, CRM y más, ajustado a la normativa chilena.

## Características Principales

### Módulos del Sistema

- **Gestión de Órdenes de Trabajo (OT)**: Creación, seguimiento y cierre de órdenes de trabajo
- **Inspección de Vehículos**: App móvil con captura de fotos y checklist
- **Inventario de Repuestos**: Control de stock, alertas y movimientos
- **Gestión de Proveedores**: Comparación de precios y órdenes de compra
- **Facturación Electrónica**: Integración con SII Chile
- **CRM Clientes**: Historial, recordatorios de mantenimiento por km/fecha
- **Portal Cliente**: Seguimiento en tiempo real del estado del vehículo vía QR/Link
- **Trabajos a Terceros**: Gestión de subcontrataciones
- **Reportes Contables**: Ajustado a normativa contable chilena

## Stack Tecnológico

### Backend
- **Runtime**: Node.js 20 LTS
- **Framework**: Express.js + TypeScript
- **ORM**: Prisma
- **Base de datos**: PostgreSQL 16
- **Cache**: Redis 7
- **Storage**: MinIO (S3-compatible)
- **Automatizaciones**: n8n

### Frontend Web (Administración)
- **Framework**: Next.js 14
- **UI Library**: React 18
- **Estilos**: Tailwind CSS + shadcn/ui
- **State Management**: Zustand

### App Móvil (Inspecciones)
- **Framework**: React Native + Expo
- **Navegación**: React Navigation

## Arquitectura del Sistema

```
┌─────────────────┐    ┌──────────────┐    ┌────────────────┐
│   Web Admin     │    │  App Móvil   │    │ Portal Cliente │
│   (Next.js)     │    │ (React Nat.) │    │   (React)      │
└────────┬────────┘    └──────┬───────┘    └────────┬───────┘
         │                    │                     │
         └────────────────────┼─────────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   API REST        │
                    │   (Express)       │
                    └─────────┬─────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
    ┌────▼────┐         ┌────▼────┐         ┌────▼────┐
    │PostgreSQL│         │  Redis  │         │  MinIO  │
    └──────────┘         └─────────┘         └─────────┘
```

## Requisitos Previos

- Node.js >= 20.0.0
- npm >= 10.0.0
- Docker y Docker Compose (para desarrollo)
- Git

## Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone <repository-url>
cd taller
```

### 2. Configurar variables de entorno

```bash
# Copiar archivo de ejemplo
cp .env.example .env

# Editar el archivo .env con tus configuraciones
nano .env
```

### 3. Instalar dependencias

```bash
# Instalar dependencias del workspace principal
npm install

# Instalar dependencias de cada proyecto
cd backend && npm install
cd ../frontend && npm install
cd ../mobile && npm install
```

### 4. Levantar servicios con Docker

```bash
# Levantar todos los servicios (PostgreSQL, Redis, MinIO, n8n)
npm run docker:up

# Ver logs de los servicios
npm run docker:logs

# Detener servicios
npm run docker:down
```

### 5. Configurar base de datos

```bash
# Generar cliente Prisma
cd backend
npm run prisma:generate

# Ejecutar migraciones
npm run prisma:migrate

# Poblar base de datos con datos de ejemplo
npm run prisma:seed
```

### 6. Iniciar aplicaciones en desarrollo

```bash
# Opción 1: Iniciar backend y frontend juntos (desde raíz)
npm run dev

# Opción 2: Iniciar individualmente
npm run dev:backend   # Backend en http://localhost:3000
npm run dev:frontend  # Frontend en http://localhost:3001
npm run dev:mobile    # App móvil con Expo
```

## Servicios Disponibles

Una vez levantado el entorno, tendrás acceso a:

| Servicio | URL | Credenciales |
|----------|-----|--------------|
| API Backend | http://localhost:3000 | - |
| Frontend Web | http://localhost:3001 | admin@taller.com / admin123 |
| PostgreSQL | localhost:5432 | taller_user / taller_password |
| Redis | localhost:6379 | - |
| MinIO Console | http://localhost:9001 | minioadmin / minioadmin123 |
| n8n | http://localhost:5678 | admin / admin123 |
| Adminer (DB Admin) | http://localhost:8080 | - |
| Prisma Studio | http://localhost:5555 | `npm run db:studio` |

## Estructura del Proyecto

```
taller/
├── backend/                 # API REST (Node.js + Express + TypeScript)
│   ├── src/
│   │   ├── config/         # Configuraciones
│   │   ├── controllers/    # Controladores
│   │   ├── middlewares/    # Middlewares
│   │   ├── routes/         # Rutas de la API
│   │   ├── services/       # Lógica de negocio
│   │   ├── types/          # Tipos TypeScript
│   │   └── utils/          # Utilidades
│   ├── prisma/             # Schema y migraciones
│   │   └── schema.prisma   # Modelo de datos
│   └── tests/              # Tests
│
├── frontend/               # Aplicación web (Next.js)
│   ├── src/
│   │   ├── components/     # Componentes React
│   │   ├── pages/          # Páginas
│   │   ├── hooks/          # Custom hooks
│   │   ├── services/       # Servicios API
│   │   └── utils/          # Utilidades
│   └── public/             # Archivos estáticos
│
├── mobile/                 # App móvil (React Native)
│   └── src/
│       ├── components/     # Componentes
│       ├── screens/        # Pantallas
│       ├── navigation/     # Navegación
│       └── services/       # Servicios API
│
├── docs/                   # Documentación
├── scripts/                # Scripts útiles
├── docker-compose.yml      # Configuración Docker
└── package.json            # Workspace principal
```

## Modelo de Datos Principal

### Entidades Principales

- **User**: Usuarios del sistema (admin, mecánicos, recepcionistas)
- **Customer**: Clientes del taller
- **Vehicle**: Vehículos de los clientes
- **WorkOrder**: Órdenes de trabajo
- **WorkOrderItem**: Items de cada OT (servicios/repuestos)
- **Inspection**: Inspecciones de vehículos
- **Photo**: Fotografías de inspecciones
- **Product**: Repuestos y productos
- **Supplier**: Proveedores
- **PurchaseOrder**: Órdenes de compra
- **Invoice**: Facturas y boletas
- **Payment**: Pagos
- **Reminder**: Recordatorios de mantenimiento

Ver schema completo en: `backend/prisma/schema.prisma`

## API Endpoints

### Autenticación
```
POST   /api/auth/register    - Registrar usuario
POST   /api/auth/login       - Iniciar sesión
POST   /api/auth/refresh     - Refrescar token
POST   /api/auth/logout      - Cerrar sesión
```

### Usuarios
```
GET    /api/users            - Listar usuarios
GET    /api/users/:id        - Obtener usuario
PUT    /api/users/:id        - Actualizar usuario
DELETE /api/users/:id        - Eliminar usuario
```

### Clientes
```
GET    /api/customers        - Listar clientes
POST   /api/customers        - Crear cliente
GET    /api/customers/:id    - Obtener cliente
PUT    /api/customers/:id    - Actualizar cliente
DELETE /api/customers/:id    - Eliminar cliente
```

### Órdenes de Trabajo
```
GET    /api/work-orders           - Listar OT
POST   /api/work-orders           - Crear OT
GET    /api/work-orders/:id       - Obtener OT
PUT    /api/work-orders/:id       - Actualizar OT
GET    /api/work-orders/track/:code  - Tracking público (QR)
```

(Ver documentación completa de API en Swagger: `/api/docs`)

## Scripts Disponibles

### Desarrollo
```bash
npm run dev              # Iniciar backend + frontend
npm run dev:backend      # Solo backend
npm run dev:frontend     # Solo frontend
npm run dev:mobile       # Solo app móvil
```

### Base de Datos
```bash
npm run db:migrate       # Ejecutar migraciones
npm run db:studio        # Abrir Prisma Studio
npm run db:seed          # Poblar con datos de ejemplo
```

### Docker
```bash
npm run docker:up        # Levantar contenedores
npm run docker:down      # Detener contenedores
npm run docker:logs      # Ver logs
```

### Testing
```bash
npm test                 # Ejecutar tests
```

### Build
```bash
npm run build            # Build de todos los proyectos
```

## Deployment

### Desarrollo Local
Usar Docker Compose (ya configurado)

### Producción

#### Opción 1: VPS (Ubuntu)
```bash
# 1. Instalar Docker y Docker Compose
# 2. Clonar repositorio
# 3. Configurar .env de producción
# 4. Ejecutar:
docker-compose -f docker-compose.prod.yml up -d
```

#### Opción 2: Cloud (Railway, Render, Fly.io)
- Backend: Deploy automático desde GitHub
- Frontend: Deploy automático con Vercel/Netlify
- Base de datos: Usar servicio managed (Supabase, Neon)

## Seguridad

### Implementado
- JWT con tokens de acceso y refresh
- Bcrypt para hash de contraseñas
- Helmet.js para headers de seguridad
- Rate limiting
- CORS configurado
- Validación de inputs con Zod
- HTTPS obligatorio en producción

### Recomendaciones
- Cambiar JWT_SECRET en producción
- Configurar firewall
- Backups automáticos de base de datos
- Certificado SSL (Let's Encrypt)

## Integración SII (Chile)

Para facturación electrónica, configurar:
1. Obtener certificado digital SII
2. Configurar variables de entorno SII
3. Ambiente: certificación → producción

## Contribuir

1. Fork el proyecto
2. Crear branch (`git checkout -b feature/nueva-funcionalidad`)
3. Commit cambios (`git commit -m 'Agregar nueva funcionalidad'`)
4. Push al branch (`git push origin feature/nueva-funcionalidad`)
5. Crear Pull Request

## Licencia

MIT

## Soporte

Para soporte o consultas, contactar a [tu-email@ejemplo.com]

---

Desarrollado con ❤️ para talleres mecánicos chilenos
