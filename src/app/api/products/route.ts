import { NextResponse } from 'next/server';
import { createProductSchema, getCatalog, listProductsSchema, toPageDto, toProductDto } from '@/modules/catalog';
import { handle, parseBody } from '@/shared/http';
import { requireAdmin } from '../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    const query = listProductsSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    const r = await getCatalog().listProducts.execute(query);
    if (!r.ok) throw r.error;
    return NextResponse.json(toPageDto(r.value));
  });
}

export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, createProductSchema);
    const r = await getCatalog().createProduct.execute(body);
    if (!r.ok) throw r.error;
    return NextResponse.json(toProductDto(r.value), { status: 201 });
  });
}
