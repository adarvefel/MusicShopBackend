# Base de datos

Prisma con DOS motores intercambiables por `DATABASE_URL`: SQLite (`file:...`, desarrollo rapido, `prisma/dev.db` ignorada por git) o PostgreSQL (`postgresql://...`). Ver "Motores" abajo.

## Modelo

| Tabla | Campos clave | Notas |
|---|---|---|
| Category | id, name (unique), slug (unique) | |
| Product | id, name, description, price, stock, discountPercent (0-100), discountStartsAt?, discountEndsAt?, categoryId -> Category, createdAt, updatedAt (`@updatedAt`: se actualiza en cada cambio del producto) | `finalPrice` NO se guarda: se calcula en servidor segun la ventana de fechas. |
| ProductImage | id, productId -> Product (cascade), url, storageKey, alt?, position | Solo metadatos; el binario vive en el almacenamiento externo (puerto `ImageStorage`). |
| User | id, name, email (unique), passwordHash (bcrypt), role (`CUSTOMER`/`ADMIN`) | |
| RefreshToken | id, userId -> User (cascade), familyId, tokenHash (unique, sha256), expiresAt, revokedAt? | Rotativo; `familyId` agrupa la cadena. Reusar un token revocado revoca toda la familia. |
| Coupon | id, code (unique), type (`PERCENT`/`FIXED`), value, minSubtotal?, maxUses?, usedCount, expiresAt?, active | |
| Cart | id, userId -> User (unique, 1 carrito por usuario), couponCode? | Sin precios: se calculan al leer. |
| CartItem | id, cartId -> Cart (cascade), productId -> Product (cascade), quantity | unique(cartId, productId) |
| Order | id, userId -> User, status (`PENDING`/`PAID`/`SHIPPED`/`CANCELLED`), subtotal, discountTotal, couponCode?, total, shippingAddress?, createdAt | Congela totales y cupon. |
| OrderItem | id, orderId -> Order (cascade), productId -> Product, name, quantity, unitPrice, finalUnitPrice | Snapshots de nombre y precios al comprar. |
| DeletedRecord | id, tableName, recordId, data (JSON en texto), deletedAt | Historico de borrados de Category, Product, ProductImage y Coupon. Lo llenan triggers SOLO en PostgreSQL (migracion `deleted_record_history`); en SQLite queda vacia. |

Relaciones: Category 1-N Product; Product 1-N ProductImage; User 1-1 Cart 1-N CartItem N-1 Product; User 1-N Order 1-N OrderItem N-1 Product; User 1-N RefreshToken.
Indices: Product(categoryId), Product(name), ProductImage(productId, position), RefreshToken(userId), RefreshToken(familyId), Order(userId), Order(status), OrderItem(orderId), OrderItem(productId).

Notas de diseno:
- SQLite no tiene enums ni Decimal: `role`, `status`, `type` son `String` y los importes `Float` (se redondean a 2 decimales en servidor). En PostgreSQL conviene pasar a enums y `Decimal(10,2)`.
- Un producto con pedidos o una categoria con productos no se pueden borrar (409).

## Comandos

```bash
npm run db:migrate       # prisma migrate dev: aplica/crea migraciones (dev)  (usa --name para una nueva)
npm run db:deploy        # prisma migrate deploy: aplica migraciones existentes (CI/prod)
npm run db:seed          # datos semilla (idempotente)
npm run db:generate      # regenera el cliente Prisma
npm run db:reset         # BORRA la BD y reaplica migraciones + seed (solo desarrollo)
```

Primer arranque: `cp .env.example .env && npm install && npm run db:migrate && npm run db:seed`.

## Seed
- 4 categorias, 13 productos (guitarras, teclados, bateria, accesorios; 4 con descuento vigente 10-25% y 2 imagenes cada uno).
- Cupones: `WELCOME10` (10%), `SAVE50` (-50, subtotal >= 300, 100 usos, vence en 30 dias), `EXPIRED20` (expirado, para probar errores).
- Usuarios: `demo@musicshop.com / Demo1234!` (CUSTOMER), `admin@musicshop.com / Admin1234!` (ADMIN).

## Motores (SQLite / PostgreSQL)

Una sola fuente de verdad: `prisma/schema.template.prisma` (con `provider = "__PROVIDER__"`). `scripts/db-provider.mjs` genera a partir de ella un schema por motor, cada uno con su propia carpeta de migraciones (Prisma las coloca junto al schema; las migraciones SQL de cada motor NO son intercambiables):

| Motor | Schema (generado, versionado) | Migraciones |
|---|---|---|
| sqlite | `prisma/schema.prisma` | `prisma/migrations/` |
| postgresql | `prisma/postgres/schema.prisma` | `prisma/postgres/migrations/` |

(El schema sqlite se queda en `prisma/` para que `file:./dev.db` siga resolviendo a `prisma/dev.db`.) No edites los schemas generados: edita el template y ejecuta `npm run db:sync`.

Todos los scripts npm (`dev`, `build`, `start`, `test`, `postinstall`, `db:*`) leen `DATABASE_URL` (de `process.env` o de `.env`, sin imprimirla), eligen el motor, sincronizan los schemas y llaman a prisma con `--schema` correcto. El cliente Prisma solo se regenera cuando el cliente instalado no corresponde al schema activo (evita bloquear el engine con el servidor corriendo). `npm run db:provider` imprime el motor activo.

### Elegir motor
- SQLite: `DATABASE_URL="file:./dev.db"`.
- PostgreSQL: `DATABASE_URL="postgresql://musicshop:<password>@localhost:5432/musicshop?schema=public"`.

### Crear base y usuario en un PostgreSQL existente
Como superusuario (`psql -U postgres`):
```sql
CREATE USER musicshop WITH PASSWORD 'tu-password';
CREATE DATABASE musicshop OWNER musicshop;
```
(Alternativa: `docker compose up -d` con el `docker-compose.yml` opcional, que crea usuario/db `musicshop`; la contrasena sale de `POSTGRES_PASSWORD`.)

### Primer arranque en PostgreSQL
1. Crear usuario y base (arriba) y poner `DATABASE_URL` postgresql en `.env`.
2. `npm run db:provider` (debe decir `postgresql`).
3. `npm run db:deploy` (aplica `prisma/postgres/migrations`) y `npm run db:seed`.
4. `npm run dev` (reiniciar el servidor para que cargue el nuevo .env/cliente).

### Migracion de datos
No es automatica: SQLite y Postgres son bases independientes. Para conservar datos de SQLite hay que exportarlos y reimportarlos (p. ej. un script propio con dos clientes Prisma) o simplemente usar el seed. Volver a SQLite es cambiar `DATABASE_URL`; `prisma/dev.db` no se toca.

### Anadir una migracion para AMBOS motores
1. Edita `prisma/schema.template.prisma` (solo ahi) y ejecuta `npm run db:sync`.
2. Con `DATABASE_URL` sqlite: `npm run db:migrate -- --name <nombre>`.
3. Con `DATABASE_URL` postgresql (base de desarrollo): `npm run db:migrate -- --name <nombre>` (mismo nombre; los timestamps pueden diferir). Sin base disponible, se puede generar el SQL offline: `npx prisma migrate diff --from-schema-datamodel <schema postgres anterior> --to-schema-datamodel prisma/postgres/schema.prisma --script` y guardarlo en `prisma/postgres/migrations/<timestamp>_<nombre>/migration.sql`.
4. Actualiza seed y esta doc, y ejecuta `npm run db:check`.

`npm run db:check` verifica: ambos schemas son exactamente el render del template, cada `migration_lock.toml` tiene su provider, las dos carpetas de migraciones tienen los mismos nombres (ignorando timestamp) y `prisma validate` pasa en ambos. No requiere conexion.

### Compatibilidad entre motores
- El modelo usa solo tipos portables: String, Int, Float, Boolean, DateTime (`@default(now())`, `@updatedAt`), sin `@db.*`, Json ni enums (`role/status/type` son String con valores validados en servidor). En Postgres Float = `DOUBLE PRECISION`.
- Las transacciones interactivas (`$transaction(async tx => ...)`) funcionan en ambos; `src/shared/db/prisma.ts` no depende del motor. Diferencias a tener en cuenta: SQLite serializa escrituras (un solo escritor) mientras Postgres permite concurrencia real, y las comparaciones de texto son case-insensitive en SQLite para ASCII con `contains` pero case-sensitive en Postgres salvo `mode: 'insensitive'`.
- Riesgo: importes en `Float` (binario) pueden acumular errores de redondeo; se redondean a 2 decimales en servidor. Recomendable migrar a `Decimal @db.Decimal(10,2)` (solo viable limpiamente en Postgres, donde implicaria tipos distintos por motor).
