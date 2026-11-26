# musicShop backend

API REST (Next.js App Router, solo route handlers en `/api`) con Prisma + SQLite. Monolito modular con Clean Architecture.

## Correr (puerto 3000)
```bash
cp .env.example .env        # en Windows: copy .env.example .env
npm install
npm run db:migrate          # crea prisma/dev.db y aplica migraciones
npm run db:seed             # categorias, productos, cupones y usuarios de prueba
npm run dev                 # http://localhost:3000/api
```
Produccion local: `npm run build && npm start`.

Usuarios de prueba: `demo@musicshop.com / Demo1234!` (cliente), `admin@musicshop.com / Admin1234!` (admin).

## Scripts
`npm test` (vitest) · `npx tsc --noEmit` · `npm run build` · `npm run db:migrate|db:deploy|db:seed|db:reset|db:generate`

## Documentacion
- Contrato de API: `docs/api-contract.md`
- Base de datos: `docs/DATABASE.md`
- Arquitectura y reglas para agentes: `CLAUDE.md`

## Prueba rapida
```bash
curl "http://localhost:3000/api/products?onSale=true"
curl -X POST -H "Content-Type: application/json" -d '{"email":"demo@musicshop.com","password":"Demo1234!"}' http://localhost:3000/api/auth/login
```
CORS permitido para `http://localhost:4200` (con credenciales; el front debe usar `withCredentials`).
