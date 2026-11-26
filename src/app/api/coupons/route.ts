import { NextResponse } from 'next/server';
import { createCouponSchema, getDiscounts, toCouponDto } from '@/modules/discounts';
import { handle, parseBody } from '@/shared/http';
import { requireAdmin } from '../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const r = await getDiscounts().listCoupons.execute();
    if (!r.ok) throw r.error;
    return NextResponse.json(r.value.map(toCouponDto));
  });
}

export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, createCouponSchema);
    const r = await getDiscounts().createCoupon.execute(body);
    if (!r.ok) throw r.error;
    return NextResponse.json(toCouponDto(r.value), { status: 201 });
  });
}
