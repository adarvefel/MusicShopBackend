import { NextResponse } from 'next/server';
import { createOrderSchema, getOrders, toOrderDto } from '@/modules/orders';
import { handle, parseOptionalBody } from '@/shared/http';
import { requireUser } from '../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    const r = await getOrders().listUserOrders.execute(user.id);
    if (!r.ok) throw r.error;
    return NextResponse.json(r.value.map(toOrderDto));
  });
}

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    const body = await parseOptionalBody(req, createOrderSchema);
    const r = await getOrders().createOrder.execute({ userId: user.id, shippingAddress: body.shippingAddress });
    if (!r.ok) throw r.error;
    return NextResponse.json(toOrderDto(r.value), { status: 201 });
  });
}
