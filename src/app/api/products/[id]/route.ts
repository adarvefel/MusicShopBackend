import { NextResponse } from 'next/server';
import { getCatalog, toProductDto, updateProductSchema } from '@/modules/catalog';
import { handle, noContent, parseBody } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const r = await getCatalog().getProduct.execute((await ctx.params).id);
    if (!r.ok) throw r.error;
    return NextResponse.json(toProductDto(r.value));
  });
}

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, updateProductSchema);
    const r = await getCatalog().updateProduct.execute((await ctx.params).id, body);
    if (!r.ok) throw r.error;
    return NextResponse.json(toProductDto(r.value));
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const r = await getCatalog().deleteProduct.execute((await ctx.params).id);
    if (!r.ok) throw r.error;
    return noContent();
  });
}
