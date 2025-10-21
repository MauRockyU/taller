# Plan de Ciberseguridad

## Principios de Seguridad

El sistema implementa seguridad en profundidad (Defense in Depth) con múltiples capas:

```
┌─────────────────────────────────────────┐
│         Perímetro (Firewall)            │
│  ┌───────────────────────────────────┐  │
│  │    Red (TLS/HTTPS, VPN)           │  │
│  │  ┌─────────────────────────────┐  │  │
│  │  │  Aplicación (Auth, RBAC)    │  │  │
│  │  │  ┌───────────────────────┐  │  │  │
│  │  │  │  Datos (Encrypt at    │  │  │  │
│  │  │  │  rest, backups)       │  │  │  │
│  │  │  └───────────────────────┘  │  │  │
│  │  └─────────────────────────────┘  │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

## 1. Autenticación

### Implementaciones

#### Contraseñas
```typescript
// Hash con bcrypt (work factor 10)
const hashedPassword = await bcrypt.hash(password, 10);

// Requisitos de contraseña
- Mínimo 8 caracteres
- Al menos 1 mayúscula
- Al menos 1 número
- Al menos 1 carácter especial
```

#### JWT Tokens
```typescript
// Access Token
- Duración: 15 minutos
- Almacenado: localStorage (web), AsyncStorage (mobile)
- Algoritmo: HS256
- Secret: Variable de entorno (rotado cada 90 días)

// Refresh Token
- Duración: 7 días
- Almacenado: httpOnly cookie (web), Keychain (mobile)
- Invalidado en logout
- Rotado en cada refresh
```

#### 2FA (Opcional - Recomendado para Admin)
```typescript
// TOTP (Time-based One-Time Password)
import speakeasy from 'speakeasy';

// Generar secret
const secret = speakeasy.generateSecret({
  name: 'Taller Mecánico',
  issuer: 'TallerApp'
});

// Validar código
const verified = speakeasy.totp.verify({
  secret: user.twoFactorSecret,
  encoding: 'base32',
  token: req.body.token,
  window: 2
});
```

### Protección contra ataques

#### Fuerza Bruta
```typescript
// Rate limiting en login
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // 5 intentos
  message: 'Demasiados intentos, intente en 15 minutos'
});

// Bloqueo de cuenta después de 10 intentos fallidos
if (user.failedLoginAttempts >= 10) {
  user.isLocked = true;
  user.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 min
}
```

#### Session Fixation
```typescript
// Regenerar ID de sesión después de login
req.session.regenerate(() => {
  req.session.userId = user.id;
});
```

## 2. Autorización

### RBAC (Role-Based Access Control)

```typescript
// Middleware de autorización
export const authorize = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError('No autenticado', 401);
    }

    if (!roles.includes(req.user.role)) {
      // Log de intento de acceso no autorizado
      logger.warn(`Usuario ${req.user.email} intentó acceder sin permisos`, {
        role: req.user.role,
        requiredRoles: roles,
        endpoint: req.path
      });

      throw new AppError('No autorizado', 403);
    }

    next();
  };
};
```

### Matriz de permisos

| Recurso | ADMIN | RECEPCIONISTA | MECANICO | VENDEDOR |
|---------|-------|---------------|----------|----------|
| Usuarios | CRUD | R | R | R |
| Clientes | CRUD | CRUD | R | R |
| Vehículos | CRUD | CRUD | R | R |
| OT | CRUD | CRU | RU (solo asignadas) | R |
| Inspecciones | CRUD | R | CRUD | R |
| Productos | CRUD | R | R | CRUD |
| Proveedores | CRUD | R | - | CRUD |
| Facturas | CRUD | CRUD | R | R |
| Pagos | CRUD | CRUD | - | R |
| Reportes | R | R (limitado) | - | R (limitado) |

## 3. Validación de Entrada

### Zod Schemas
```typescript
// Validación estricta de todos los inputs
const createCustomerSchema = z.object({
  rut: z.string().regex(/^\d{7,8}-[\dkK]$/, 'RUT inválido'),
  email: z.string().email('Email inválido'),
  phone: z.string().regex(/^\+56\d{9}$/, 'Teléfono inválido'),
  firstName: z.string().min(2).max(50),
  lastName: z.string().min(2).max(50),
  // XSS protection
  notes: z.string().max(1000).optional().transform(sanitizeHtml)
});
```

### Sanitización
```typescript
import sanitizeHtml from 'sanitize-html';
import validator from 'validator';

// Escapar HTML
const sanitized = sanitizeHtml(input, {
  allowedTags: [],
  allowedAttributes: {}
});

// SQL Injection - Prevención con Prisma (parametrized queries)
// Prisma automáticamente previene SQL injection
const user = await prisma.user.findUnique({
  where: { email: userInput.email } // Safe
});

// NoSQL Injection - Validación de tipos
const id = z.string().uuid().parse(req.params.id);
```

## 4. Comunicación Segura

### TLS/HTTPS

**Desarrollo:**
```bash
# Generar certificado auto-firmado
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365
```

**Producción:**
```bash
# Let's Encrypt (gratuito)
certbot --nginx -d taller.ejemplo.cl
```

**Configuración Nginx:**
```nginx
server {
    listen 443 ssl http2;
    server_name taller.ejemplo.cl;

    # Certificados
    ssl_certificate /etc/letsencrypt/live/taller.ejemplo.cl/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/taller.ejemplo.cl/privkey.pem;

    # Protocolos y cifrados
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384';
    ssl_prefer_server_ciphers on;

    # HSTS
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Redirigir HTTP a HTTPS
server {
    listen 80;
    server_name taller.ejemplo.cl;
    return 301 https://$server_name$request_uri;
}
```

### Headers de seguridad (Helmet.js)

```typescript
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.taller.cl"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  referrerPolicy: { policy: 'same-origin' }
}));
```

## 5. Protección de Datos

### Encriptación en Reposo

**Base de Datos:**
```bash
# PostgreSQL - Transparent Data Encryption
# Encriptar tablespace
CREATE TABLESPACE encrypted_data
  LOCATION '/var/lib/postgresql/encrypted'
  ENCRYPTION = ON;
```

**Datos sensibles en aplicación:**
```typescript
import crypto from 'crypto';

// Encriptar datos sensibles (ej: RUT, datos bancarios)
const algorithm = 'aes-256-gcm';
const key = crypto.scryptSync(process.env.ENCRYPTION_KEY, 'salt', 32);

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

function decrypt(encryptedText: string): string {
  const [ivHex, authTagHex, encrypted] = encryptedText.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
```

### Backups Seguros

```bash
#!/bin/bash
# Backup encriptado con GPG

# Backup de DB
pg_dump taller_db | gzip | gpg --symmetric --cipher-algo AES256 > backup_$(date +%Y%m%d).sql.gz.gpg

# Subir a S3 con encriptación
aws s3 cp backup_$(date +%Y%m%d).sql.gz.gpg s3://backups/ --sse AES256

# Restaurar
aws s3 cp s3://backups/backup_20240115.sql.gz.gpg .
gpg --decrypt backup_20240115.sql.gz.gpg | gunzip | psql taller_db
```

## 6. Auditoría y Logging

### Logs de Seguridad

```typescript
// Logger configurado para eventos de seguridad
logger.info('Login exitoso', {
  userId: user.id,
  email: user.email,
  ip: req.ip,
  userAgent: req.get('user-agent')
});

logger.warn('Intento de login fallido', {
  email: req.body.email,
  ip: req.ip,
  reason: 'Contraseña incorrecta'
});

logger.error('Intento de acceso no autorizado', {
  userId: req.user.id,
  endpoint: req.path,
  method: req.method,
  requiredRole: 'ADMIN',
  userRole: req.user.role
});
```

### Auditoría de Cambios

```typescript
// Modelo de auditoría
model AuditLog {
  id          String   @id @default(uuid())
  userId      String
  action      String   // CREATE, UPDATE, DELETE
  entity      String   // Customer, WorkOrder, etc
  entityId    String
  changes     Json     // Cambios realizados
  ip          String
  userAgent   String
  createdAt   DateTime @default(now())

  user        User     @relation(fields: [userId], references: [id])
}

// Middleware de auditoría
async function auditLog(
  userId: string,
  action: string,
  entity: string,
  entityId: string,
  changes: any,
  req: Request
) {
  await prisma.auditLog.create({
    data: {
      userId,
      action,
      entity,
      entityId,
      changes,
      ip: req.ip,
      userAgent: req.get('user-agent')
    }
  });
}
```

## 7. Seguridad en Uploads

### Validación de archivos

```typescript
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    // Whitelist de tipos MIME
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Tipo de archivo no permitido'));
    }

    // Verificar extensión
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.pdf'];

    if (!allowedExts.includes(ext)) {
      return cb(new Error('Extensión no permitida'));
    }

    cb(null, true);
  }
});

// Escaneo de virus (opcional, con ClamAV)
import NodeClam from 'clamscan';

const clamscan = await new NodeClam().init({
  clamdscan: {
    host: 'localhost',
    port: 3310
  }
});

const { isInfected, viruses } = await clamscan.isInfected(filePath);
if (isInfected) {
  logger.error('Virus detectado', { file: filePath, viruses });
  throw new Error('Archivo infectado');
}
```

## 8. Protección DDoS y Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL);

// Rate limit global
const globalLimiter = rateLimit({
  store: new RedisStore({
    client: redis,
    prefix: 'rl:global:'
  }),
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // 100 requests por IP
  message: 'Demasiadas solicitudes'
});

// Rate limit por endpoint crítico
const criticalLimiter = rateLimit({
  store: new RedisStore({
    client: redis,
    prefix: 'rl:critical:'
  }),
  windowMs: 60 * 1000, // 1 minuto
  max: 10,
  message: 'Límite excedido para esta operación'
});

app.use('/api/', globalLimiter);
app.post('/api/auth/login', criticalLimiter, loginHandler);
app.post('/api/invoices', criticalLimiter, createInvoiceHandler);
```

## 9. Cumplimiento Legal (Chile)

### Ley 19.628 - Protección de Datos Personales

```typescript
// Consentimiento explícito
model Customer {
  // ... campos
  dataConsentGiven     Boolean   @default(false)
  dataConsentDate      DateTime?
  marketingConsent     Boolean   @default(false)
}

// Derecho de acceso, rectificación y cancelación
router.get('/api/customers/:id/data-export', authenticate, async (req, res) => {
  // Exportar todos los datos del cliente
  const customerData = await prisma.customer.findUnique({
    where: { id: req.params.id },
    include: {
      vehicles: true,
      workOrders: true,
      invoices: true,
      quotes: true
    }
  });

  res.json(customerData);
});

router.delete('/api/customers/:id/gdpr-delete', authenticate, authorize('ADMIN'), async (req, res) => {
  // Eliminar o anonimizar datos del cliente
  await prisma.customer.update({
    where: { id: req.params.id },
    data: {
      firstName: 'ELIMINADO',
      lastName: 'ELIMINADO',
      email: `deleted_${Date.now()}@example.com`,
      phone: 'ELIMINADO',
      address: null,
      isActive: false
    }
  });
});
```

### SII - Facturación Electrónica

```typescript
// Almacenamiento seguro de certificado digital
const cert = fs.readFileSync(process.env.SII_CERT_PATH);
const certPassword = decrypt(process.env.SII_CERT_PASSWORD_ENCRYPTED);

// Firma digital de documentos
import forge from 'node-forge';

function signXML(xml: string): string {
  const p12 = forge.pkcs12.pkcs12FromAsn1(
    forge.asn1.fromDer(cert.toString('binary')),
    certPassword
  );

  const privateKey = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[0].key;

  // Firmar XML según especificación SII
  // ...

  return signedXML;
}
```

## 10. Monitoreo de Seguridad

### Detección de Anomalías

```typescript
// Detectar patrones sospechosos
const suspiciousActivity = await prisma.auditLog.findMany({
  where: {
    userId: user.id,
    createdAt: {
      gte: new Date(Date.now() - 60 * 60 * 1000) // última hora
    },
    action: 'FAILED_LOGIN'
  }
});

if (suspiciousActivity.length > 5) {
  // Notificar al admin
  await sendAlert({
    type: 'SUSPICIOUS_ACTIVITY',
    userId: user.id,
    details: `${suspiciousActivity.length} intentos fallidos de login`
  });

  // Bloquear cuenta temporalmente
  await prisma.user.update({
    where: { id: user.id },
    data: {
      isLocked: true,
      lockedUntil: new Date(Date.now() + 30 * 60 * 1000)
    }
  });
}
```

### Alertas de Seguridad

```typescript
// Integración con servicio de notificaciones
async function sendSecurityAlert(alert: SecurityAlert) {
  // Email al admin
  await sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: `[SEGURIDAD] ${alert.type}`,
    body: alert.details
  });

  // Slack/Discord webhook
  await axios.post(process.env.SLACK_WEBHOOK, {
    text: `🚨 Alerta de seguridad: ${alert.type}\n${alert.details}`
  });

  // Log
  logger.error('Security Alert', alert);
}
```

## Checklist de Seguridad

### Desarrollo
- [ ] No commitear secretos en Git (usar .env)
- [ ] Validar todos los inputs con Zod
- [ ] Sanitizar salidas HTML
- [ ] Usar Prisma para queries (no raw SQL)
- [ ] Implementar rate limiting en endpoints críticos
- [ ] Logging de eventos de seguridad

### Antes de Producción
- [ ] Cambiar todos los secretos y passwords por defecto
- [ ] Configurar HTTPS con certificado válido
- [ ] Habilitar HSTS
- [ ] Configurar CORS correctamente
- [ ] Configurar CSP headers
- [ ] Configurar firewall (solo puertos 80, 443, 22)
- [ ] Deshabilitar índices de directorio
- [ ] Configurar backups automáticos encriptados
- [ ] Configurar monitoreo y alertas
- [ ] Realizar prueba de penetración básica

### Mantenimiento Continuo
- [ ] Actualizar dependencias (npm audit)
- [ ] Revisar logs de seguridad semanalmente
- [ ] Rotar secretos (JWT, DB passwords) cada 90 días
- [ ] Pruebas de restore de backups mensuales
- [ ] Revisión de permisos de usuarios trimestralmente

---

## Contacto de Seguridad

Para reportar vulnerabilidades: security@taller.ejemplo.cl

**Recompensas por bugs:** Se agradece responsable disclosure.
