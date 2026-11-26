# Base de datos

Prisma + SQLite en desarrollo (`prisma/dev.db`, ignorada por git). Esquema en `prisma/schema.prisma`, migraciones en `prisma/migrations/`.

## Modelo

| Tabla | Campos clave | Notas |
|---|---|---|
| Category | id, name (unique), slug (unique) | |
| Product | id, name, description, price, stock, discountPercent (0-100), discountStartsAt?, discountEndsAt?, categoryId -> Category, createdAt | `finalPrice` NO se guarda: se calcula en servidor segun la ventana de fechas. |
| ProductImage | id, productId -> Product (cascade), url, storageKey, alt?, position | Solo metadatos; el binario vive en el almacenamiento externo (puerto `ImageStorage`). |
| User | id, name, email (unique), passwordHash (bcrypt), role (`CUSTOMER`/`ADMIN`) | |
| RefreshToken | id, userId -> User (cascade), familyId, tokenHash (unique, sha256), expiresAt, revokedAt? | Rotativo; `familyId` agrupa la cadena. Reusar un token revocado revoca toda la familia. |
| Coupon | id, code (unique), type (`PERCENT`/`FIXED`), value, minSubtotal?, maxUses?, usedCount, expiresAt?, active | |
| Cart | id, userId -> User (unique, 1 carrito por usuario), couponCode? | Sin precios: se calculan al leer. |
| CartItem | id, cartId -> Cart (cascade), productId -> Product (cascade), quantity | unique(cartId, productId) |
| Order | id, userId -> User, status (`PENDING`/`PAID`/`SHIPPED`/`CANCELLED`), subtotal, discountTotal, couponCode?, total, shippingAddress?, createdAt | Congela totales y cupon. |
| OrderItem | id, orderId -> Order (cascade), productId -> Product, name, quantity, unitPrice, finalUnitPrice | Snapshots de nombre y precios al comprar. |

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

## Cambiar a PostgreSQL
1. En `schema.prisma`: `provider = "postgresql"`; `DATABASE_URL="postgresql://user:pass@localhost:5432/musicshop"`.
2. (Opcional) `Float` -> `Decimal @db.Decimal(10,2)` y `role/status/type` -> `enum`.
3. Borrar `prisma/migrations/` (son especificas de SQLite) y ejecutar `npx prisma migrate dev --name init`, luego `npm run db:seed`.
