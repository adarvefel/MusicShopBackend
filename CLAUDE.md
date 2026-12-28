# Riffo Music backend

API REST de Riffo Music (frontend Angular en http://localhost:4200). Next.js 15 (App Router, TypeScript) usado SOLO como servidor de route handlers bajo `/api` (sin UI). Monolito modular con Clean Architecture. Puerto 3000.

Contrato de API (fuente de verdad compartida): `docs/api-contract.md` (copia de `C:\Users\PC\musicShop\docs\api-contract.md`; si cambias uno, actualiza ambos). Modelo de datos: `docs/DATABASE.md`.

## Comandos
- `npm run dev` / `npm run build` / `npm start` (puerto 3000)
- `npm test` (vitest, tests unitarios de casos de uso con fakes, sin BD)
- `npx tsc --noEmit` (typecheck)
- `npm run db:migrate | db:deploy | db:seed | db:reset | db:generate`
- Setup: `cp .env.example .env && npm i && npm run db:migrate && npm run db:seed`
- Usuarios seed: `demo@musicshop.com / Demo1234!` (CUSTOMER), `admin@musicshop.com / Admin1234!` (ADMIN)

## Arquitectura
```
src/
  app/api/**/route.ts      # SOLO delegan: requireUser/requireAdmin -> parse zod -> caso de uso -> respuesta
  app/api/_lib/auth.ts     # requireUser, requireAdmin, cookie del refresh token
  middleware.ts            # CORS (http://localhost:4200, credenciales)
  shared/                  # errors (AppError+codigos), result (Result<T>), config, money, db/prisma, http helpers
  modules/<modulo>/
    domain/                # entidades, reglas puras, interfaces (puertos) de repositorio/servicios
    application/           # casos de uso (clases con execute()), devuelven Result<T>
    infrastructure/        # Prisma, bcrypt, JWT, gateways hacia otros modulos
    presentation/          # schemas zod + mapeo a DTO
    index.ts               # API publica + composition root (getX() construye los casos de uso)
```
Modulos: `catalog` (productos, categorias, imagenes, precio final), `users` (registro, login, refresh rotativo, logout, me, roles), `discounts` (cupones), `cart` (carrito persistido), `orders` (pedidos desde carrito, cancelacion, admin), `media` (puerto `ImageStorage`: Cloudinary firmado o almacenamiento local en disco), `notifications` (puerto `EmailSender`: Brevo o consola; `orders` lo usa via el puerto `OrderNotifier`).

## Reglas de capas (obligatorias)
1. Dependencias hacia adentro: `presentation/infrastructure -> application -> domain`. `domain` no importa Prisma, Next, zod ni nada de infraestructura. `application` solo conoce `domain` y `shared`.
2. Los casos de uso reciben puertos por constructor; las implementaciones se cablean solo en `modules/<m>/index.ts`.
3. Un modulo NUNCA importa archivos internos de otro: solo `@/modules/<otro>` (su `index.ts`). Para consumirlo desde `application`, define un puerto (ej. `ProductGateway`, `CouponGateway`, `CartGateway`) y su adaptador en `infrastructure/`.
4. Los route handlers no contienen logica de negocio ni acceden a Prisma.
5. Los errores de negocio son `AppError(code, message)`; los casos de uso devuelven `Result` y los handlers lanzan/convierten con `handle()` al formato `{ error: { code, message } }`.
6. Excepcion documentada: `orders/infrastructure/prisma-order-repository.ts` toca tablas de stock (Product), cupones (Coupon) y carrito (Cart) dentro de UNA transaccion Prisma porque crear/cancelar un pedido debe ser atomico. No replicar este patron en otros sitios.
7. Precios, descuentos, cupones, stock y totales se calculan SIEMPRE en servidor; nunca se confia en valores del cliente.

## Reglas de negocio clave
- `finalPrice` = `price` con `discountPercent` solo si `now` esta dentro de `discountStartsAt/EndsAt` (`catalog/domain/pricing.ts`).
- Cupon (PERCENT/FIXED) se aplica sobre el subtotal ya con descuentos de producto; valida activo, expiracion, `maxUses`, `minSubtotal` (`discounts/domain/coupon.ts`).
- Auth: access JWT 15 min (Bearer); refresh opaco 7 dias, hasheado (sha256) en BD, cookie httpOnly `refresh_token` (path `/api/auth`), rota en cada refresh; reusar uno viejo revoca la familia. Roles `CUSTOMER`/`ADMIN` (`requireAdmin` -> 403).
- Crear pedido: desde el carrito, descuenta stock (update condicional), consume cupon, congela precios, vacia carrito. Cancelar (solo PENDING por el usuario) repone stock y libera cupon.
- Imagenes: solo `url + storageKey` en BD. Para S3/Cloudinary crear otra implementacion de `ImageStorage` y cambiarla en `modules/media/index.ts`.

## BD
Prisma con SQLite o PostgreSQL elegido por `DATABASE_URL` (`file:` / `postgresql://`). Modelo UNICO en `prisma/schema.template.prisma`; `npm run db:sync` genera `prisma/schema.prisma` (sqlite, migraciones en `prisma/migrations`) y `prisma/postgres/schema.prisma` (migraciones en `prisma/postgres/migrations`). No editar los generados. Cambio de esquema = editar template + una migracion por motor (ver `docs/DATABASE.md`) + `npm run db:check`. Mantener el modelo portable (sin enums/Json/@db.*). `role/status/type` son String y los importes Float.

## Convenciones
- Tests unitarios junto al codigo (`*.test.ts`) con repos/puertos falsos; no usar BD real.
- No commitear `.env`. TypeScript fijado en ~5.9 (Next 15 no soporta TS 7).
- Anadir un endpoint: schema zod en `presentation`, caso de uso en `application`, cablearlo en `index.ts` del modulo, route handler delgado, actualizar el contrato.
