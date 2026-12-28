// Especificacion OpenAPI servida en /api/openapi.json (Swagger UI en /api/docs).
// Al cambiar un endpoint, actualiza tambien este archivo: spec.test.ts compara rutas y metodos.

type Schema = Record<string, unknown>;

const str: Schema = { type: 'string' };
const num: Schema = { type: 'number' };
const int: Schema = { type: 'integer' };
const bool: Schema = { type: 'boolean' };
const date: Schema = { type: 'string', format: 'date-time' };
const nullable = (s: Schema): Schema => ({ ...s, type: [s.type, 'null'] });
const list = (items: Schema): Schema => ({ type: 'array', items });
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
/** Objeto; todas las propiedades son obligatorias salvo las listadas en `optional`. */
const obj = (properties: Record<string, Schema>, optional: string[] = []): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
});
const oneOf = (...values: string[]): Schema => ({ type: 'string', enum: values });
const len = (minLength: number, maxLength: number): Schema => ({ type: 'string', minLength, maxLength });

const status = oneOf('PENDING', 'PAID', 'SHIPPED', 'CANCELLED');
const couponType = oneOf('PERCENT', 'FIXED');
const quantity = (minimum: number): Schema => ({ type: 'integer', minimum, maximum: 1000 });

const productInput: Record<string, Schema> = {
  name: len(1, 200),
  description: len(0, 5000),
  price: { type: 'number', minimum: 0 },
  stock: { type: 'integer', minimum: 0 },
  categoryId: str,
  discountPercent: { type: 'integer', minimum: 0, maximum: 100, default: 0 },
  discountStartsAt: nullable(date),
  discountEndsAt: nullable(date),
};
const categoryInput: Record<string, Schema> = {
  name: len(1, 100),
  slug: len(1, 100),
  icon: { type: 'string', description: "'' | vinyl | guitar | drum | keyboard | headphones | mic | amp | URL http(s)" },
  color: { type: 'string', pattern: '^(#[0-9a-fA-F]{6})?$' },
};
const couponInput: Record<string, Schema> = {
  code: len(2, 50),
  type: couponType,
  value: { type: 'number', exclusiveMinimum: 0, description: 'Con PERCENT, maximo 100' },
  minSubtotal: nullable(num),
  maxUses: nullable({ type: 'integer', minimum: 1 }),
  expiresAt: nullable(date),
  active: { type: 'boolean', default: true },
};

const schemas: Record<string, Schema> = {
  Error: obj({ error: obj({ code: str, message: str }) }),
  User: obj({ id: str, name: str, email: str, role: oneOf('CUSTOMER', 'ADMIN') }),
  Session: obj({ user: ref('User'), accessToken: str, refreshToken: str }),
  Tokens: obj({ accessToken: str, refreshToken: str }),
  Category: obj({ id: str, name: str, slug: str, icon: str, color: str, photoUrl: str }),
  Image: obj({ id: str, url: str, storageKey: str, position: int }),
  Product: obj({
    id: str, name: str, description: str, price: num, finalPrice: num, discountPercent: int,
    discountStartsAt: nullable(date), discountEndsAt: nullable(date), stock: int,
    images: list(ref('Image')), imageUrl: str, category: ref('Category'), createdAt: date, updatedAt: date,
  }),
  ProductPage: obj({ items: list(ref('Product')), total: int, page: int, pageSize: int }),
  PublicCoupon: obj({ code: str, type: couponType, value: num, minSubtotal: num }, ['minSubtotal']),
  Coupon: obj({
    id: str, code: str, type: couponType, value: num, minSubtotal: nullable(num), maxUses: nullable(int),
    usedCount: int, expiresAt: nullable(date), active: bool,
  }),
  Cart: obj(
    {
      id: str,
      items: list(obj({ productId: str, name: str, imageUrl: str, quantity: int, unitPrice: num, finalUnitPrice: num })),
      subtotal: num, discountTotal: num, couponCode: str, total: num,
    },
    ['couponCode'],
  ),
  Order: obj(
    {
      id: str, userId: str, status, subtotal: num, discountTotal: num, couponCode: str, total: num,
      shippingAddress: str, createdAt: date,
      items: list(obj({ productId: str, name: str, quantity: int, unitPrice: num, finalUnitPrice: num })),
    },
    ['couponCode', 'shippingAddress'],
  ),
};

type Access = 'public' | 'user' | 'admin';
interface Op {
  tag: string;
  summary: string;
  access?: Access;
  query?: [name: string, schema: Schema, required?: boolean][];
  body?: Schema;
  bodyOptional?: boolean;
  ok?: [status: number, schema?: Schema];
  errors?: number[];
}

const errorText: Record<number, string> = {
  400: 'Datos invalidos (VALIDATION_ERROR, COUPON_INVALID)',
  401: 'No autenticado (UNAUTHORIZED, INVALID_CREDENTIALS, INVALID_REFRESH)',
  403: 'Requiere rol ADMIN o firma valida (FORBIDDEN)',
  404: 'No encontrado (NOT_FOUND)',
  409: 'Conflicto (CONFLICT, INSUFFICIENT_STOCK)',
  500: 'Error interno (INTERNAL_ERROR)',
};
const json = (schema: Schema) => ({ 'application/json': { schema } });

function op(o: Op) {
  const access = o.access ?? 'public';
  const [code, schema] = o.ok ?? [200];
  const errors = new Set(o.errors);
  if (o.body || o.query) errors.add(400);
  if (access !== 'public') errors.add(401);
  if (access === 'admin') errors.add(403);
  return {
    tags: [o.tag],
    summary: access === 'admin' ? `[ADMIN] ${o.summary}` : o.summary,
    ...(access !== 'public' ? { security: [{ bearer: [] }] } : {}),
    ...(o.query
      ? { parameters: o.query.map(([name, s, required]) => ({ name, in: 'query', required: !!required, schema: s })) }
      : {}),
    ...(o.body ? { requestBody: { required: !o.bodyOptional, content: json(o.body) } } : {}),
    responses: {
      [code]: { description: 'OK', ...(schema ? { content: json(schema) } : {}) },
      ...Object.fromEntries(
        [...errors].map((e) => [e, { description: errorText[e], content: json(ref('Error')) }]),
      ),
    },
  };
}

/** Parametros de ruta ({id}) declarados a nivel de path. */
function withPathParams(paths: Record<string, Record<string, unknown>>) {
  return Object.fromEntries(
    Object.entries(paths).map(([path, ops]) => {
      const names = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const parameters = names.map((name) => ({ name, in: 'path', required: true, schema: str }));
      return [path, names.length ? { parameters, ...ops } : ops];
    }),
  );
}

const refreshBody = obj({ refreshToken: str }, ['refreshToken']);
const credentials = obj({ email: { type: 'string', format: 'email' }, password: str });

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Riffo Music API',
    version: '2.0.0',
    description: [
      'API REST de Riffo Music. Errores: `{ "error": { "code", "message" } }`.',
      'Para probar endpoints protegidos: ejecuta `POST /auth/login`, copia `accessToken` y pegalo en **Authorize**.',
      'El access token dura 15 min.',
    ].join('\n\n'),
  },
  servers: [{ url: '/api' }],
  tags: ['auth', 'catalog', 'discounts', 'cart', 'orders', 'media', 'notifications'].map((name) => ({ name })),
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }, schemas },
  paths: withPathParams({
    '/auth/register': {
      post: op({
        tag: 'auth', summary: 'Registrar cliente',
        body: obj({ name: len(1, 100), email: { type: 'string', format: 'email', maxLength: 200 }, password: len(8, 100) }),
        ok: [201, ref('Session')], errors: [409],
      }),
    },
    '/auth/login': { post: op({ tag: 'auth', summary: 'Iniciar sesion', body: credentials, ok: [200, ref('Session')], errors: [401] }) },
    '/auth/refresh': {
      post: op({ tag: 'auth', summary: 'Rotar refresh token (cookie o body)', body: refreshBody, bodyOptional: true, ok: [200, ref('Tokens')], errors: [401] }),
    },
    '/auth/logout': { post: op({ tag: 'auth', summary: 'Cerrar sesion (cookie o body)', body: refreshBody, bodyOptional: true, ok: [204] }) },
    '/auth/me': { get: op({ tag: 'auth', summary: 'Usuario actual', access: 'user', ok: [200, ref('User')] }) },

    '/products': {
      get: op({
        tag: 'catalog', summary: 'Listar y buscar productos',
        query: [
          ['search', str], ['category', { type: 'string', description: 'slug o id' }],
          ['minPrice', num], ['maxPrice', num], ['onSale', oneOf('true', 'false', '1', '0')],
          ['sort', oneOf('name', 'price_asc', 'price_desc', 'newest')],
          ['page', { type: 'integer', minimum: 1, default: 1 }],
          ['pageSize', { type: 'integer', minimum: 1, maximum: 50, default: 12 }],
        ],
        ok: [200, ref('ProductPage')],
      }),
      post: op({
        tag: 'catalog', summary: 'Crear producto', access: 'admin',
        body: obj(productInput, ['discountPercent', 'discountStartsAt', 'discountEndsAt']),
        ok: [201, ref('Product')], errors: [404],
      }),
    },
    '/products/{id}': {
      get: op({ tag: 'catalog', summary: 'Ver producto', ok: [200, ref('Product')], errors: [404] }),
      patch: op({ tag: 'catalog', summary: 'Editar producto', access: 'admin', body: obj(productInput, Object.keys(productInput)), ok: [200, ref('Product')], errors: [404] }),
      delete: op({ tag: 'catalog', summary: 'Borrar producto', access: 'admin', ok: [204], errors: [404, 409] }),
    },
    '/products/{id}/images': {
      post: op({
        tag: 'catalog', summary: 'Registrar imagen ya subida', access: 'admin',
        body: obj({ storageKey: len(1, 500), url: { type: 'string', format: 'uri', maxLength: 2000 }, alt: len(0, 300) }, ['alt']),
        ok: [201, ref('Image')], errors: [404],
      }),
    },
    '/products/{id}/images/{imageId}': {
      delete: op({ tag: 'catalog', summary: 'Quitar imagen', access: 'admin', ok: [204], errors: [404] }),
    },
    '/categories': {
      get: op({ tag: 'catalog', summary: 'Listar categorias', ok: [200, list(ref('Category'))] }),
      post: op({ tag: 'catalog', summary: 'Crear categoria', access: 'admin', body: obj(categoryInput, ['slug', 'icon', 'color']), ok: [201, ref('Category')], errors: [409] }),
    },
    '/categories/{id}': {
      patch: op({ tag: 'catalog', summary: 'Editar categoria', access: 'admin', body: obj(categoryInput, Object.keys(categoryInput)), ok: [200, ref('Category')], errors: [404, 409] }),
      delete: op({ tag: 'catalog', summary: 'Borrar categoria', access: 'admin', ok: [204], errors: [404, 409] }),
    },

    '/coupons/validate': {
      get: op({ tag: 'discounts', summary: 'Validar cupon', query: [['code', len(1, 50), true]], ok: [200, ref('PublicCoupon')], errors: [404] }),
    },
    '/coupons': {
      get: op({ tag: 'discounts', summary: 'Listar cupones', access: 'admin', ok: [200, list(ref('Coupon'))] }),
      post: op({ tag: 'discounts', summary: 'Crear cupon', access: 'admin', body: obj(couponInput, ['minSubtotal', 'maxUses', 'expiresAt', 'active']), ok: [201, ref('Coupon')], errors: [409] }),
    },
    '/coupons/{id}': {
      patch: op({ tag: 'discounts', summary: 'Editar cupon', access: 'admin', body: obj(couponInput, Object.keys(couponInput)), ok: [200, ref('Coupon')], errors: [404, 409] }),
      delete: op({ tag: 'discounts', summary: 'Borrar cupon', access: 'admin', ok: [204], errors: [404] }),
    },

    '/cart': {
      get: op({ tag: 'cart', summary: 'Ver carrito', access: 'user', ok: [200, ref('Cart')] }),
      delete: op({ tag: 'cart', summary: 'Vaciar carrito', access: 'user', ok: [200, ref('Cart')] }),
    },
    '/cart/items': {
      post: op({ tag: 'cart', summary: 'Anadir producto (suma si ya existe)', access: 'user', body: obj({ productId: str, quantity: quantity(1) }), ok: [200, ref('Cart')], errors: [404, 409] }),
    },
    '/cart/items/{productId}': {
      patch: op({ tag: 'cart', summary: 'Cambiar cantidad (0 elimina)', access: 'user', body: obj({ quantity: quantity(0) }), ok: [200, ref('Cart')], errors: [404, 409] }),
      delete: op({ tag: 'cart', summary: 'Quitar producto', access: 'user', ok: [200, ref('Cart')], errors: [404] }),
    },
    '/cart/coupon': {
      post: op({ tag: 'cart', summary: 'Aplicar cupon', access: 'user', body: obj({ code: len(1, 50) }), ok: [200, ref('Cart')], errors: [404] }),
      delete: op({ tag: 'cart', summary: 'Quitar cupon', access: 'user', ok: [200, ref('Cart')] }),
    },

    '/orders': {
      get: op({ tag: 'orders', summary: 'Mis pedidos', access: 'user', ok: [200, list(ref('Order'))] }),
      post: op({ tag: 'orders', summary: 'Crear pedido desde el carrito', access: 'user', body: obj({ shippingAddress: len(1, 500) }, ['shippingAddress']), bodyOptional: true, ok: [201, ref('Order')], errors: [409] }),
    },
    '/orders/{id}': { get: op({ tag: 'orders', summary: 'Ver pedido', access: 'user', ok: [200, ref('Order')], errors: [404] }) },
    '/orders/{id}/cancel': { post: op({ tag: 'orders', summary: 'Cancelar pedido PENDING', access: 'user', ok: [200, ref('Order')], errors: [404, 409] }) },
    '/admin/orders': { get: op({ tag: 'orders', summary: 'Todos los pedidos', access: 'admin', ok: [200, list(ref('Order'))] }) },
    '/admin/orders/{id}/status': {
      patch: op({ tag: 'orders', summary: 'Cambiar estado', access: 'admin', body: obj({ status }), ok: [200, ref('Order')], errors: [404, 409] }),
    },

    '/media/upload-url': {
      post: op({
        tag: 'media', summary: 'Pedir URL de subida firmada', access: 'admin',
        body: obj({ filename: len(1, 200), contentType: oneOf('image/jpeg', 'image/png', 'image/webp', 'image/avif') }),
        ok: [200, obj({ uploadUrl: str, storageKey: str, publicUrl: str, fields: { type: 'object', additionalProperties: str } }, ['fields'])],
      }),
    },
    '/media/local-upload/{key}': {
      put: {
        ...op({ tag: 'media', summary: 'Subida al almacenamiento local (solo desarrollo; usa la uploadUrl firmada)', query: [['exp', int, true], ['sig', str, true]], ok: [204], errors: [403] }),
        requestBody: { required: true, content: { 'image/*': { schema: { type: 'string', format: 'binary' } } } },
      },
    },

    '/notifications/email': {
      post: op({
        tag: 'notifications', summary: 'Enviar correo', access: 'admin',
        body: obj({ to: { type: 'string', format: 'email', maxLength: 254 }, subject: len(1, 150), message: len(1, 5000) }),
        ok: [202, obj({ sent: bool, provider: oneOf('brevo', 'console') })], errors: [500],
      }),
    },

    '/spotify/album-covers': {
      post: op({
        tag: 'spotify', summary: 'Arte de tapa oficial de álbumes (Spotify)',
        body: obj({ albums: list(obj({ title: len(1, 200), artist: len(1, 200) })) }),
        ok: [200, obj({ covers: list(obj({ title: str, artist: str, imageUrl: nullable(str), spotifyUrl: nullable(str) })) })],
      }),
    },
  }),
};
