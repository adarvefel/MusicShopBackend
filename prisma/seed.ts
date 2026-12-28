import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const categories = [
  { name: 'Guitarras', slug: 'guitarras' },
  { name: 'Teclados', slug: 'teclados' },
  { name: 'Bateria', slug: 'bateria' },
  { name: 'Accesorios', slug: 'accesorios' },
];

type Seed = { name: string; description: string; price: number; stock: number; category: string; discountPercent?: number };

const products: Seed[] = [
  { name: 'Fender Player Stratocaster', description: 'Guitarra electrica con pastillas single-coil Alnico 5, mastil de arce y cuerpo de aliso.', price: 3399900, stock: 8, category: 'guitarras', discountPercent: 15 },
  { name: 'Gibson Les Paul Standard 50s', description: 'Guitarra electrica con humbuckers BurstBucker, tapa de arce y caja de caoba.', price: 9995900, stock: 3, category: 'guitarras' },
  { name: 'Yamaha FG800 Acustica', description: 'Guitarra acustica con tapa de abeto macizo y aros de nato. Sonido calido y definido.', price: 915900, stock: 15, category: 'guitarras' },
  { name: 'Ibanez GRX70QA Electrica', description: 'Guitarra electrica estilo superstrat con tapa de arce acolchado, ideal para rock y metal.', price: 1119900, stock: 10, category: 'guitarras', discountPercent: 10 },
  { name: 'Yamaha P-45 Piano Digital', description: 'Piano digital de 88 teclas con accion de martillo graduada y 10 voces.', price: 2195900, stock: 12, category: 'teclados' },
  { name: 'Korg Kronos 88 Workstation', description: 'Workstation de 88 teclas con nueve motores de sonido, secuenciador y pantalla tactil.', price: 15995900, stock: 2, category: 'teclados' },
  { name: 'Roland FP-30X', description: 'Piano de escenario portatil con motor SuperNATURAL y conectividad Bluetooth.', price: 2795900, stock: 6, category: 'teclados', discountPercent: 20 },
  { name: 'Pearl Export EXX Bateria 5 piezas', description: 'Kit de bateria acustica de 5 piezas con herrajes incluidos, fabricado en choupo y caoba.', price: 3595900, stock: 4, category: 'bateria' },
  { name: 'Roland TD-1DMK Bateria Electronica', description: 'Kit electronico compacto con parches de malla y modulo con 15 kits de sonido.', price: 2995900, stock: 5, category: 'bateria' },
  { name: 'Zildjian A Custom Pack de Platillos', description: 'Set de platillos: hi-hats 14", crash 16" y ride 20" con acabado brillante.', price: 3195900, stock: 7, category: 'bateria' },
  { name: "Cuerdas D'Addario EXL110 (juego)", description: 'Juego de cuerdas de niquel para guitarra electrica, calibre 10-46.', price: 31900, stock: 120, category: 'accesorios' },
  { name: 'Afinador Boss TU-3 de Pedal', description: 'Afinador cromatico de pedal con pantalla de alta visibilidad y bypass buffer.', price: 435900, stock: 25, category: 'accesorios' },
  { name: 'Puas Dunlop Tortex (pack de 12)', description: 'Pack de 12 puas Tortex de 0.88 mm, agarre firme y gran durabilidad.', price: 21900, stock: 200, category: 'accesorios', discountPercent: 25 },
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

async function main() {
  const catIds = new Map<string, string>();
  for (const c of categories) {
    const row = await prisma.category.upsert({ where: { slug: c.slug }, update: { name: c.name }, create: c });
    catIds.set(c.slug, row.id);
  }

  const now = new Date();
  const inThirtyDays = new Date(now.getTime() + 30 * 86_400_000);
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
        discountStartsAt: p.discountPercent ? new Date(now.getTime() - 86_400_000) : null,
        discountEndsAt: p.discountPercent ? inThirtyDays : null,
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
  }

  const coupons = [
    { code: 'WELCOME10', type: 'PERCENT', value: 10, minSubtotal: null, maxUses: null, expiresAt: null },
    { code: 'SAVE50', type: 'FIXED', value: 200000, minSubtotal: 1200000, maxUses: 100, expiresAt: inThirtyDays },
    { code: 'EXPIRED20', type: 'PERCENT', value: 20, minSubtotal: null, maxUses: null, expiresAt: new Date('2025-01-01') },
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: {}, create: { ...c, active: true } });
  }

  const users = [
    { name: 'Demo User', email: 'demo@musicshop.com', password: 'Demo1234!', role: 'CUSTOMER' },
    { name: 'Admin', email: 'admin@musicshop.com', password: 'Admin1234!', role: 'ADMIN' },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { role: u.role },
      create: { name: u.name, email: u.email, role: u.role, passwordHash: await bcrypt.hash(u.password, 10) },
    });
  }

  console.log(`Seeded ${categories.length} categories, ${products.length} products, ${coupons.length} coupons, ${users.length} users`);
  console.log('  customer: demo@musicshop.com / Demo1234!   admin: admin@musicshop.com / Admin1234!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
