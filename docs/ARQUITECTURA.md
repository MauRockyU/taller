# Arquitectura del Sistema

## Visión General

El sistema está diseñado con una arquitectura de microservicios modular, utilizando tecnologías modernas y escalables.

## Diagrama de Arquitectura Técnica

```
┌──────────────────────────────────────────────────────────────────────┐
│                         CAPA DE PRESENTACIÓN                         │
├──────────────────┬───────────────────────┬───────────────────────────┤
│   Web Admin      │   App Móvil Mecánico  │   Portal Cliente         │
│   (Next.js)      │   (React Native)      │   (Next.js Public)       │
│                  │                       │                          │
│   Roles:         │   Funciones:          │   Funciones:             │
│   - Admin        │   - Captura fotos     │   - Ver estado OT        │
│   - Recepcionista│   - Inspección        │   - Aprobar presupuesto  │
│   - Mecánico     │   - Check-in vehículo │   - Ver historial        │
│   - Vendedor     │   - Actualizar estado │   - Recibir notificaciones│
└────────┬─────────┴──────────┬────────────┴────────────┬──────────────┘
         │                    │                         │
         └────────────────────┼─────────────────────────┘
                              │
                              │ HTTPS/TLS
                              │
┌─────────────────────────────▼──────────────────────────────────────┐
│                    CAPA DE API GATEWAY                             │
│                    (Express + TypeScript)                          │
├────────────────────────────────────────────────────────────────────┤
│  - Rate Limiting (100 req/15min global, 5 req/15min auth)          │
│  - Autenticación JWT (Access + Refresh Tokens)                     │
│  - Validación de entrada (Zod)                                     │
│  - Manejo de errores centralizado                                  │
│  - Logging (Winston)                                               │
│  - CORS configurado                                                │
│  - Helmet (Security headers)                                       │
│  - Compression                                                     │
└────────────────────┬───────────────────────────────────────────────┘
                     │
         ┌───────────┼───────────┬─────────────┐
         │           │           │             │
    ┌────▼────┐ ┌───▼────┐ ┌───▼─────┐ ┌────▼──────┐
    │ Módulo  │ │ Módulo │ │ Módulo  │ │  Módulo   │
    │ Taller  │ │Inventar│ │Finanzas │ │   CRM     │
    │         │ │   io   │ │         │ │           │
    │ -OT     │ │-Producto│ │-Factura │ │-Clientes  │
    │ -Inspec.│ │-Stock   │ │-Pago    │ │-Vehículos │
    │ -Estado │ │-Proveedor│ │-SII    │ │-Reminder  │
    │ -Tercero│ │-Compra  │ │-Reporte │ │-Historial │
    └────┬────┘ └───┬────┘ └───┬─────┘ └────┬──────┘
         │          │          │            │
         └──────────┼──────────┼────────────┘
                    │          │
         ┌──────────┼──────────┼────────────┬────────────┐
         │          │          │            │            │
    ┌────▼────┐┌───▼───┐  ┌───▼────┐  ┌───▼────┐  ┌───▼────┐
    │PostgreSQL││ Redis │  │ MinIO  │  │  n8n   │  │ Email  │
    │         ││       │  │  (S3)  │  │        │  │ SMTP   │
    │-Transac.││-Cache │  │        │  │-Automat│  │        │
    │-ACID    ││-Session│  │-Photos │  │-Cron   │  │-Notif. │
    │-Audit   ││-Queue │  │-PDF    │  │-Webhook│  │        │
    └─────────┘└───────┘  └────────┘  └────────┘  └────────┘
```

## Capa de Servicios (Backend)

### Estructura de Módulos

#### 1. Módulo de Taller
**Responsabilidades:**
- Gestión de órdenes de trabajo (CRUD)
- Inspecciones de vehículos
- Control de estados (máquina de estados)
- Trabajos subcontratados
- Generación de códigos QR para tracking

**Endpoints principales:**
```
POST   /api/work-orders
GET    /api/work-orders/:id
PUT    /api/work-orders/:id/status
GET    /api/work-orders/track/:code (público)
POST   /api/inspections
```

#### 2. Módulo de Inventario
**Responsabilidades:**
- Control de stock
- Alertas de stock mínimo
- Movimientos de inventario
- Gestión de proveedores
- Comparación de precios
- Órdenes de compra

**Endpoints principales:**
```
GET    /api/products
POST   /api/products
PUT    /api/products/:id/stock
GET    /api/suppliers
POST   /api/purchase-orders
```

#### 3. Módulo de Finanzas
**Responsabilidades:**
- Cotizaciones
- Facturación electrónica (integración SII)
- Registro de pagos
- Reportes contables
- Libro de compras/ventas

**Endpoints principales:**
```
POST   /api/quotes
POST   /api/invoices
POST   /api/payments
GET    /api/reports/sales
GET    /api/sii/validate
```

#### 4. Módulo CRM
**Responsabilidades:**
- Gestión de clientes
- Historial de vehículos
- Recordatorios automáticos
- Envío de emails/SMS
- Seguimiento post-servicio

**Endpoints principales:**
```
GET    /api/customers
POST   /api/customers
GET    /api/vehicles
POST   /api/reminders
```

## Base de Datos

### PostgreSQL - Modelo Relacional

**Ventajas elegidas:**
- Transacciones ACID para operaciones financieras
- Integridad referencial
- Soporte JSON para flexibilidad
- Auditoría y trazabilidad
- Cumplimiento normativa contable

**Optimizaciones:**
- Índices en campos de búsqueda frecuente
- Particionamiento de tablas grandes (fotos, logs)
- Uso de vistas materializadas para reportes

**Backup Strategy:**
```bash
# Backup diario automático
0 2 * * * pg_dump taller_db > backup_$(date +\%Y\%m\%d).sql

# Retención: 30 días local, 90 días en S3
```

### Redis - Cache y Sesiones

**Uso:**
- Cache de consultas frecuentes (productos, clientes)
- Sesiones de usuario
- Cola de emails/notificaciones
- Rate limiting

**Configuración:**
```
maxmemory-policy: allkeys-lru
maxmemory: 256mb
```

## Almacenamiento de Archivos

### MinIO (S3-Compatible)

**Organización de buckets:**
```
taller-files/
├── inspections/
│   ├── 2024/
│   │   ├── 01/
│   │   │   ├── OT-2024-0001/
│   │   │   │   ├── frontal.jpg
│   │   │   │   ├── lateral.jpg
│   │   │   │   └── ...
├── invoices/
│   └── 2024/
│       └── 01/
│           ├── factura-123.pdf
└── documents/
```

**Políticas de retención:**
- Inspecciones: 2 años
- Facturas: 6 años (legal Chile)
- Documentos: Indefinido

## Autenticación y Autorización

### JWT (JSON Web Tokens)

**Flujo de autenticación:**
```
1. Usuario hace login (email + password)
   ↓
2. Backend valida credenciales
   ↓
3. Genera Access Token (15 min) + Refresh Token (7 días)
   ↓
4. Cliente guarda tokens (localStorage para web, AsyncStorage para mobile)
   ↓
5. Cada request incluye: Authorization: Bearer {accessToken}
   ↓
6. Si Access Token expira, usar Refresh Token para obtener nuevo par
```

**Estructura del Access Token:**
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "role": "ADMIN|MECANICO|RECEPCIONISTA|VENDEDOR",
  "iat": 1234567890,
  "exp": 1234568790
}
```

### RBAC (Role-Based Access Control)

| Rol | Permisos |
|-----|----------|
| **ADMIN** | Acceso completo a todo el sistema |
| **RECEPCIONISTA** | Crear OT, clientes, cotizaciones, ver inventario |
| **MECANICO** | Ver OT asignadas, actualizar estado, crear inspecciones |
| **VENDEDOR** | Ver productos, crear órdenes de compra, gestionar proveedores |

**Ejemplo de middleware:**
```typescript
router.post('/products',
  authenticate,
  authorize('ADMIN', 'VENDEDOR'),
  createProduct
);
```

## Escalabilidad

### Horizontal Scaling

**Backend:**
- Stateless (sesiones en Redis)
- Load balancer (Nginx/Traefik)
- N instancias detrás del LB

**Base de datos:**
- Read replicas para consultas
- Master para escrituras
- PgBouncer para connection pooling

### Vertical Scaling

**Inicial (1-10 talleres):**
- 2 CPU, 4GB RAM
- PostgreSQL + Redis + Backend en mismo servidor

**Medio (10-50 talleres):**
- 4 CPU, 8GB RAM
- Separar DB en servidor dedicado

**Grande (50+ talleres):**
- Cluster de Kubernetes
- DB managed service
- CDN para assets estáticos

## Monitoreo y Observabilidad

### Logs
- **Winston** para logs de aplicación
- Niveles: error, warn, info, debug
- Rotación diaria
- Envío a servicio externo (opcional): Logtail, Datadog

### Métricas
- Tiempo de respuesta de endpoints
- Tasa de errores
- Uso de CPU/RAM
- Queries lentas de DB

### Alertas
- Error 500 > 1% requests
- DB connection pool > 80%
- Disco > 85%
- Stock bajo mínimo

## Deployment

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
on:
  push:
    branches: [main]

jobs:
  test:
    - Run unit tests
    - Run integration tests
    - Lint code

  build:
    - Build backend Docker image
    - Build frontend Docker image
    - Push to registry

  deploy:
    - SSH to VPS
    - Pull new images
    - Run migrations
    - Restart containers
    - Health check
    - Rollback si falla
```

### Estrategia de Deploy

**Blue-Green Deployment:**
1. Levantar nueva versión (green)
2. Ejecutar health checks
3. Si OK: redirigir tráfico a green
4. Mantener blue 24h para rollback rápido
5. Si todo bien: destruir blue

## Disaster Recovery

### Backup
- **Database**: Diario, 3am
- **Files**: Incremental diario, completo semanal
- **Configuración**: Versionado en Git

### Restore
```bash
# Restaurar DB
psql taller_db < backup_20240115.sql

# Restaurar archivos
aws s3 sync s3://backups/files/20240115 /var/lib/minio/data/
```

### RTO/RPO
- **RTO** (Recovery Time Objective): 4 horas
- **RPO** (Recovery Point Objective): 24 horas

---

## Próximos pasos de arquitectura

- [ ] Implementar cache distribuido (Redis Cluster)
- [ ] Event sourcing para auditoría completa
- [ ] CQRS para separar lecturas/escrituras
- [ ] GraphQL como alternativa a REST
- [ ] WebSockets para notificaciones en tiempo real
