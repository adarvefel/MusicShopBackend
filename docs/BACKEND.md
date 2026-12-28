# Backend Riffo Music: funcionalidades y arquitectura

API REST de la tienda de instrumentos Riffo Music. La consume el frontend Angular (`http://localhost:4200`).
Next.js 15 (solo route handlers bajo `/api`), TypeScript, Prisma, zod, JWT. Puerto 3000.

## Documentacion de la API (Swagger)

| URL | Contenido |
|---|---|
| `http://localhost:3000/api/docs` | Swagger UI (carga sus assets desde unpkg.com: necesita internet) |
| `http://localhost:3000/api/openapi.json` | Especificacion OpenAPI 3.1 |

Para probar endpoints protegidos: `POST /auth/login`, copiar `accessToken` y pegarlo en **Authorize**.
La especificacion se mantiene a mano en `src/shared/openapi/spec.ts`; un test falla si una ruta o metodo no esta documentado (no comprueba los esquemas).

## Funcionalidades

| Modulo | Que hace | Quien |
|---|---|---|
| users | Registro, login, refresh token rotativo, logout, perfil | Publico / usuario |
| catalog | Productos (busqueda, filtros, orden, paginacion), categorias, imagenes, precio final | Lectura publica; gestion ADMIN |
| discounts | Descuento por producto con ventana de fechas y cupones PERCENT/FIXED | Validar cupon: publico; gestion ADMIN |
| cart | Carrito persistido por usuario, con cupon | Usuario |
| orders | Pedido desde el carrito, historial, cancelacion, cambio de estado | Usuario / ADMIN |
| media | Subida firmada de imagenes (Cloudinary, o disco local en desarrollo) | ADMIN |
| notifications | Correos de pedido y envio manual (Brevo, o consola) | Automatico / ADMIN |

### Reglas de negocio principales
- Precios, descuentos, stock y totales se calculan siempre en servidor.
- El cupon se aplica sobre el subtotal que ya incluye los descuentos de producto.
- Crear un pedido es atomico: descuenta stock, consume el cupon, congela precios y vacia el carrito.
- El usuario solo cancela pedidos `PENDING`; cancelar repone stock y libera el cupon.
- Un producto con pedidos o una categoria con productos no se pueden borrar (409).
- Access token de 15 min; refresh de 7 dias, hasheado en BD y en cookie httpOnly. Reutilizar uno viejo revoca la familia.
- Un fallo al enviar un correo nunca rompe un pedido.

## Arquitectura

Monolito modular con Clean Architecture.

![Arquitectura del backend](arquitectura.svg)

```
src/
  app/api/**/route.ts   # delegan: autorizacion -> validacion zod -> caso de uso -> respuesta
  middleware.ts         # CORS
  shared/               # errores, Result, config, dinero, Prisma, helpers HTTP, openapi
  modules/<modulo>/
    domain/             # entidades, reglas puras, puertos
    application/        # casos de uso, devuelven Result<T>
    infrastructure/     # implementaciones de los puertos
    presentation/       # esquemas zod y DTOs
    index.ts            # API publica y composition root
```

Reglas: las dependencias apuntan hacia dentro; un modulo solo importa el `index.ts` de otro; los route handlers no tienen logica de negocio. Unica excepcion: el repositorio de pedidos toca stock, cupon y carrito en una sola transaccion.

Errores: `{ "error": { "code", "message" } }`.

## Datos

Base de datos principal: **PostgreSQL**. Prisma tambien admite SQLite (`file:`) como alternativa; se elige con `DATABASE_URL`. Modelo en `prisma/schema.template.prisma`. Detalle en [DATABASE.md](DATABASE.md).

### Historico de borrados (solo PostgreSQL)

Triggers `AFTER DELETE` en `Category`, `Product`, `ProductImage` y `Coupon` copian la fila completa (JSON) a `DeletedRecord`, incluidas las borradas en cascada. Usuarios, tokens y carrito quedan fuera.

| Columna | Contenido |
|---|---|
| tableName | Tabla de origen |
| recordId | Id de la fila borrada |
| data | Fila completa en JSON (texto) |
| deletedAt | Fecha del borrado (UTC) |

```sql
SELECT * FROM "DeletedRecord" ORDER BY "deletedAt" DESC;
-- campos de un producto borrado
SELECT data::json->>'name' AS nombre, data::json->>'price' AS precio
FROM "DeletedRecord" WHERE "tableName" = 'Product';
```

En SQLite la tabla existe pero queda vacia. No hay restauracion automatica ni purga del historico.

## Ejecutar y probar

```bash
cp .env.example .env && npm install
npm run db:deploy && npm run db:seed    # antes: crear la base PostgreSQL (ver DATABASE.md)
npm run dev
npm test && npx tsc --noEmit
```
