# Riffo Music backend

API REST (Next.js App Router, solo route handlers en `/api`) con Prisma + SQLite o PostgreSQL (se elige solo con `DATABASE_URL`). Monolito modular con Clean Architecture.

## Correr (puerto 3000)
```bash
cp .env.example .env        # en Windows: copy .env.example .env
npm install
npm run db:deploy           # aplica migraciones (antes: crear la base PostgreSQL, ver abajo)
npm run db:seed             # categorias, productos, cupones y usuarios de prueba
npm run dev                 # http://localhost:3000/api
```
Produccion local: `npm run build && npm start`.

Usuarios de prueba: `demo@musicshop.com / Demo1234!` (cliente), `admin@musicshop.com / Admin1234!` (admin).

## Base de datos: SQLite o PostgreSQL
- `DATABASE_URL="postgresql://musicshop:<pass>@localhost:5432/musicshop"` -> PostgreSQL (principal). `DATABASE_URL="file:./dev.db"` -> SQLite (alternativa).
- Primera vez en Postgres: crear usuario y base (`CREATE USER musicshop WITH PASSWORD '...'; CREATE DATABASE musicshop OWNER musicshop;`), cambiar `DATABASE_URL`, `npm run db:deploy && npm run db:seed`.
- `npm run db:provider` muestra el motor activo; `npm run db:check` valida que ambos schemas/migraciones coinciden. Detalles: `docs/DATABASE.md`. `docker-compose.yml` opcional con Postgres 17.

## Scripts
`npm test` (vitest) · `npx tsc --noEmit` · `npm run build` · `npm run db:migrate|db:deploy|db:seed|db:reset|db:generate|db:provider|db:sync|db:check`

## Documentacion
- Swagger UI: http://localhost:3000/api/docs (OpenAPI en `/api/openapi.json`)
- Funcionalidades y arquitectura: `docs/BACKEND.md`
- Contrato de API: `docs/api-contract.md`
- Base de datos: `docs/DATABASE.md`
- Arquitectura y reglas para agentes: `CLAUDE.md`

## Prueba rapida
```bash
curl "http://localhost:3000/api/products?onSale=true"
curl -X POST -H "Content-Type: application/json" -d '{"email":"demo@musicshop.com","password":"Demo1234!"}' http://localhost:3000/api/auth/login
```
CORS permitido para `http://localhost:4200` (con credenciales; el front debe usar `withCredentials`).
