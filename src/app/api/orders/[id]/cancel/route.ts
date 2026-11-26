import { NextResponse } from 'next/server';
import { getOrders, toOrderDto } from '@/modules/orders';
import { handle } from '@/shared/http';
import { requireUser } from '../../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser(req);
    const r = await getOrders().cancelOrder.execute(user.id, (await ctx.params).id);
    if (!r.ok) throw r.error;
    return NextResponse.json(toOrderDto(r.value));
  });
}
