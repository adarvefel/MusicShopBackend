import { NextResponse } from 'next/server';
import { getCatalog, registerImageSchema } from '@/modules/catalog';
import { handle, parseBody } from '@/shared/http';
import { requireAdmin } from '../../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, registerImageSchema);
    const r = await getCatalog().addProductImage.execute((await ctx.params).id, body);
    if (!r.ok) throw r.error;
    const { id, url, storageKey, position } = r.value;
    return NextResponse.json({ id, url, storageKey, position }, { status: 201 });
  });
}
