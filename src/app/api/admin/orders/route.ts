import { NextResponse } from 'next/server';
import { getOrders, toOrderDto } from '@/modules/orders';
import { handle } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const r = await getOrders().listAllOrders.execute();
    if (!r.ok) throw r.error;
    return NextResponse.json(r.value.map(toOrderDto));
  });
}
