/**
 * Semilla adicional: mas categorias, productos, clientes y pedidos de los ultimos 90 dias
 * (para que el panel de metricas del admin tenga datos). Es idempotente: se puede ejecutar varias veces.
 *   npm run db:seed:extra
 * Requiere haber corrido antes `npm run db:seed` (usa sus categorias y cupones).
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DAY = 86_400_000;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Generador pseudoaleatorio con semilla fija: los datos son los mismos en cada ejecucion. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261219);
const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)];

const categories = [
  { name: 'Bajos', slug: 'bajos' },
  { name: 'Audio y estudio', slug: 'audio-estudio' },
  { name: 'Vientos', slug: 'vientos' },
  { name: 'Cuerdas y orquesta', slug: 'cuerdas-orquesta' },
];

type Seed = { name: string; description: string; price: number; stock: number; category: string; discountPercent?: number };

const products: Seed[] = [
  // Guitarras
  { name: 'Squier Classic Vibe Telecaster', description: 'Telecaster de estilo años 60 con pastillas Fender-designed y mastil en C.', price: 2099900, stock: 9, category: 'guitarras' },
  { name: 'Epiphone SG Standard', description: 'Guitarra electrica de doble corte con humbuckers ProBucker y caja de caoba.', price: 2599900, stock: 6, category: 'guitarras', discountPercent: 10 },
  { name: 'Taylor GS Mini Acustica', description: 'Acustica de cuerpo compacto con tapa de picea solida, ideal para viajar.', price: 4799900, stock: 4, category: 'guitarras' },
  { name: 'Cordoba C5 Guitarra Clasica', description: 'Guitarra clasica de tapa de cedro macizo, cuerdas de nylon y sonido calido.', price: 1399900, stock: 11, category: 'guitarras' },
  { name: 'Yamaha Pacifica 112V', description: 'Guitarra electrica versatil con configuracion HSS y puente tremolo.', price: 1549900, stock: 13, category: 'guitarras', discountPercent: 15 },
  // Bajos
  { name: 'Fender Player Precision Bass', description: 'Bajo electrico clasico con pastilla split-coil y mastil de arce.', price: 3799900, stock: 5, category: 'bajos' },
  { name: 'Ibanez GSR200 Bajo', description: 'Bajo de 4 cuerdas con electronica activa de 3 bandas y cuerpo ligero.', price: 1699900, stock: 8, category: 'bajos' },
  { name: 'Yamaha TRBX304 Bajo', description: 'Bajo de 4 cuerdas con pastillas dobles y gran rango tonal.', price: 2049900, stock: 7, category: 'bajos', discountPercent: 12 },
  { name: 'Amplificador Fender Rumble 40', description: 'Combo de 40 W para bajo con ecualizador de 4 bandas y salida de auriculares.', price: 1299900, stock: 10, category: 'bajos' },
  // Teclados
  { name: 'Casio CT-S300', description: 'Teclado portatil de 61 teclas con 400 tonos y 77 ritmos.', price: 619900, stock: 16, category: 'teclados' },
  { name: 'Yamaha PSR-E373', description: 'Teclado de 61 teclas sensibles al tacto con 622 voces y funciones de aprendizaje.', price: 1099900, stock: 12, category: 'teclados' },
  { name: 'Korg microKEY 37 Controlador', description: 'Controlador MIDI USB de 37 teclas compactas, ideal para produccion en casa.', price: 559900, stock: 14, category: 'teclados' },
  { name: 'Roland Juno-DS61', description: 'Sintetizador de 61 teclas con sonidos listos para tarima y pantalla clara.', price: 4299900, stock: 3, category: 'teclados' },
  // Bateria
  { name: 'Tama Imperialstar 5 piezas', description: 'Kit de bateria con cascos de alamo, herrajes y platillos Meinl incluidos.', price: 4499900, stock: 4, category: 'bateria' },
  { name: 'Alesis Nitro Mesh Kit', description: 'Bateria electronica con parches de malla, 40 kits y 385 sonidos.', price: 2349900, stock: 7, category: 'bateria', discountPercent: 8 },
  { name: 'Baquetas Vic Firth 5A (par)', description: 'Baquetas de nogal americano con punta de madera, el estandar para todo estilo.', price: 45900, stock: 150, category: 'bateria' },
  // Accesorios
  { name: 'Capo Kyser Quick-Change', description: 'Cejilla de cambio rapido para guitarra acustica y electrica.', price: 79900, stock: 60, category: 'accesorios' },
  { name: 'Correa Levy\'s de cuero 2"', description: 'Correa de cuero con extremos reforzados y largo ajustable.', price: 129900, stock: 35, category: 'accesorios' },
  { name: 'Cable Planet Waves Instrumento 3 m', description: 'Cable para instrumento con conectores chapados en oro y malla de baja friccion.', price: 69900, stock: 80, category: 'accesorios' },
  { name: 'Soporte de guitarra Hercules GS414B', description: 'Soporte plegable con sistema de cierre automatico para guitarras y bajos.', price: 219900, stock: 22, category: 'accesorios' },
  { name: 'Estuche rigido Gator para guitarra electrica', description: 'Estuche de espuma de alta densidad con cierres metalicos y compartimiento de accesorios.', price: 389900, stock: 14, category: 'accesorios' },
  { name: 'Pedal Boss DS-1 Distorsion', description: 'El pedal de distorsion de culto, ideal para rock, punk y metal.', price: 359900, stock: 18, category: 'accesorios' },
  // Audio y estudio
  { name: 'Interfaz Focusrite Scarlett Solo', description: 'Interfaz USB de 2 entradas con preamplificador de alta calidad y 24 bits.', price: 699900, stock: 20, category: 'audio-estudio' },
  { name: 'Microfono Shure SM58', description: 'Microfono dinamico de voz, el estandar de los escenarios.', price: 459900, stock: 25, category: 'audio-estudio' },
  { name: 'Microfono AKG P120 Condensador', description: 'Microfono de condensador de diafragma grande, para voces e instrumentos acusticos.', price: 489900, stock: 15, category: 'audio-estudio' },
  { name: 'Audifonos Audio-Technica ATH-M40x', description: 'Audifonos de estudio cerrados con respuesta precisa y almohadillas comodas.', price: 429900, stock: 28, category: 'audio-estudio', discountPercent: 10 },
  { name: 'Monitores de estudio KRK Rokit 5 (par)', description: 'Par de monitores activos de 5" con ecualizacion ajustable.', price: 1899900, stock: 6, category: 'audio-estudio' },
  { name: 'Mezcladora Behringer Xenyx Q802USB', description: 'Consola de 8 canales con interfaz USB y efectos incorporados.', price: 649900, stock: 9, category: 'audio-estudio' },
  { name: 'Parlante activo Yamaha DBR10', description: 'Parlante autoamplificado de 700 W para eventos y ensayos.', price: 2999900, stock: 5, category: 'audio-estudio' },
  // Vientos
  { name: 'Flauta Yamaha YFL-222', description: 'Flauta traversa para estudiantes con cuerpo de plata alemana.', price: 2299900, stock: 6, category: 'vientos' },
  { name: 'Saxofon alto Yamaha YAS-280', description: 'Saxofon alto para principiantes con respuesta uniforme y llaves comodas.', price: 6999900, stock: 3, category: 'vientos' },
  { name: 'Armonica Hohner Special 20', description: 'Armonica diatonica de 10 orificios, afinacion en Do.', price: 119900, stock: 40, category: 'vientos' },
  { name: 'Ocarina de ceramica 12 agujeros', description: 'Ocarina afinada en Do con cordon y funda.', price: 89900, stock: 30, category: 'vientos' },
  // Cuerdas y orquesta
  { name: 'Violin Stentor Student 4/4', description: 'Violin completo con arco, estuche y resina, listo para empezar.', price: 799900, stock: 10, category: 'cuerdas-orquesta' },
  { name: 'Ukelele Kala KA-15S Soprano', description: 'Ukelele de caoba con sonido dulce y clavijas de buena afinacion.', price: 359900, stock: 18, category: 'cuerdas-orquesta' },
  { name: 'Cuatro venezolano artesanal', description: 'Cuatro de cedro con cuerdas de nylon, sonido brillante y ligero.', price: 289900, stock: 12, category: 'cuerdas-orquesta' },
];

const customers = [
  { name: 'Camila Rojas', email: 'camila.rojas@seed.test', address: 'Cra 15 #93-40, Bogotá' },
  { name: 'Andrés Gómez', email: 'andres.gomez@seed.test', address: 'Calle 10 #43A-30, Medellín' },
  { name: 'Valentina Torres', email: 'valentina.torres@seed.test', address: 'Av. 6N #28-10, Cali' },
  { name: 'Santiago Herrera', email: 'santiago.herrera@seed.test', address: 'Cra 54 #68-196, Barranquilla' },
  { name: 'Laura Mejía', email: 'laura.mejia@seed.test', address: 'Calle 35 #27-30, Bucaramanga' },
  { name: 'Juan Pablo Ortiz', email: 'juan.ortiz@seed.test', address: 'Cra 7 #12-50, Pereira' },
  { name: 'Mariana Castro', email: 'mariana.castro@seed.test', address: 'Calle 5 #8-20, Cartagena' },
  { name: 'Felipe Vargas', email: 'felipe.vargas@seed.test', address: 'Av. Caracas #45-12, Bogotá' },
];

async function seedCatalog() {
  const catIds = new Map<string, string>();
  for (const c of [...categories, { name: 'Guitarras', slug: 'guitarras' }, { name: 'Teclados', slug: 'teclados' }, { name: 'Bateria', slug: 'bateria' }, { name: 'Accesorios', slug: 'accesorios' }]) {
    const row = await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
    catIds.set(c.slug, row.id);
  }

  const now = Date.now();
  let created = 0;
  for (const p of products) {
    if (await prisma.product.findFirst({ where: { name: p.name } })) continue;
    const key = `seed/${p.category}-${slug(p.name)}`;
    await prisma.product.create({
      data: {
        name: p.name,
        description: p.description,
        price: p.price,
        stock: p.stock,
        discountPercent: p.discountPercent ?? 0,
        discountStartsAt: p.discountPercent ? new Date(now - DAY) : null,
        discountEndsAt: p.discountPercent ? new Date(now + 30 * DAY) : null,
        categoryId: catIds.get(p.category)!,
        images: {
          create: [0, 1].map((position) => ({
            position,
            storageKey: `${key}-${position}`,
            url: `https://picsum.photos/seed/${slug(p.name)}-${position}/600/400`,
            alt: p.name,
          })),
        },
      },
    });
    created++;
  }
  return created;
}

async function seedCustomers() {
  const hash = await bcrypt.hash('Demo1234!', 10);
  const rows = [];
  for (const c of customers) {
    rows.push(
      await prisma.user.upsert({
        where: { email: c.email },
        update: {},
        create: { name: c.name, email: c.email, role: 'CUSTOMER', passwordHash: hash },
      }),
    );
  }
  return rows;
}

/** Estados con pesos: mayoria pagados/enviados, algunos pendientes y cancelados. */
const STATUS_WEIGHTS: [string, number][] = [['SHIPPED', 40], ['PAID', 25], ['PENDING', 15], ['CANCELLED', 20]];
function pickStatus(ageDays: number): string {
  // Los pedidos muy recientes tienden a estar pendientes o pagados; los viejos, ya enviados.
  const weights = STATUS_WEIGHTS.map(([s, w]): [string, number] => [s, s === 'SHIPPED' && ageDays < 3 ? 2 : s === 'PENDING' && ageDays > 20 ? 1 : w]);
  const total = weights.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [s, w] of weights) if ((r -= w) < 0) return s;
  return 'PAID';
}

async function seedOrders(users: { id: string; email: string }[]) {
  const existing = await prisma.order.count({ where: { userId: { in: users.map((u) => u.id) } } });
  if (existing > 0) return 0; // ya sembrados

  const catalog = await prisma.product.findMany();
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const welcome = await prisma.coupon.findUnique({ where: { code: 'WELCOME10' } });
  const stockLeft = new Map(catalog.map((p) => [p.id, p.stock]));
  const now = Date.now();
  let count = 0;

  for (let i = 0; i < 60; i++) {
    const ageDays = Math.floor(rand() * 90);
    const user = pick(users);
    const lines = 1 + Math.floor(rand() * 3);
    const chosen = new Set<string>();
    while (chosen.size < lines) chosen.add(pick(catalog).id);

    const status = pickStatus(ageDays);
    const items = [...chosen].map((id) => {
      const p = byId.get(id)!;
      const unitPrice = p.price;
      const finalUnitPrice = Math.round(p.price * (1 - p.discountPercent / 100));
      const quantity = p.price < 150000 ? 1 + Math.floor(rand() * 4) : 1 + Math.floor(rand() * 2);
      return { productId: id, name: p.name, quantity, unitPrice, finalUnitPrice };
    });

    const listSubtotal = items.reduce((n, i) => n + i.unitPrice * i.quantity, 0);
    const subtotal = items.reduce((n, i) => n + i.finalUnitPrice * i.quantity, 0);
    const useCoupon = welcome && rand() < 0.25;
    const couponDiscount = useCoupon ? Math.round(subtotal * 0.1) : 0;
    const total = subtotal - couponDiscount;
    const discountTotal = listSubtotal - total;

    // Los pedidos no cancelados descuentan stock (nunca por debajo de 0).
    if (status !== 'CANCELLED') {
      for (const it of items) stockLeft.set(it.productId, Math.max(0, (stockLeft.get(it.productId) ?? 0) - it.quantity));
    }

    const createdAt = new Date(now - ageDays * DAY - Math.floor(rand() * DAY));
    const customer = customers.find((c) => c.email === user.email);
    await prisma.order.create({
      data: {
        userId: user.id,
        status,
        subtotal: listSubtotal,
        discountTotal,
        couponCode: useCoupon ? 'WELCOME10' : null,
        total,
        shippingAddress: customer?.address ?? null,
        createdAt,
        items: { create: items },
      },
    });
    if (useCoupon && status !== 'CANCELLED') await prisma.coupon.update({ where: { code: 'WELCOME10' }, data: { usedCount: { increment: 1 } } });
    count++;
  }

  for (const [id, stock] of stockLeft) {
    if (stock !== byId.get(id)!.stock) await prisma.product.update({ where: { id }, data: { stock } });
  }
  return count;
}

async function main() {
  const newProducts = await seedCatalog();
  const users = await seedCustomers();
  const orders = await seedOrders(users);
  console.log(`Seed extra: ${newProducts} productos nuevos, ${users.length} clientes, ${orders} pedidos nuevos.`);
  console.log('  Clientes de prueba: <nombre>@seed.test / Demo1234!  (ej. camila.rojas@seed.test)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
