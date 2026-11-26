import { NextResponse } from 'next/server';
import { getOrders, toOrderDto, updateStatusSchema } from '@/modules/orders';
import { handle, parseBody } from '@/shared/http';
import { requireAdmin } from '../../../../_lib/auth';

export const dynamic = 'force-dynamic';

export function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, updateStatusSchema);
    const r = await getOrders().updateOrderStatus.execute((await ctx.params).id, body.status);
    if (!r.ok) throw r.error;
    return NextResponse.json(toOrderDto(r.value));
  });
}
