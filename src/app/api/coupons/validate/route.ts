import { NextResponse } from 'next/server';
import { getDiscounts, toPublicCouponDto, validateCouponQuerySchema } from '@/modules/discounts';
import { handle } from '@/shared/http';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    const { code } = validateCouponQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    const r = await getDiscounts().validateCoupon.execute(code);
    if (!r.ok) throw r.error;
    return NextResponse.json(toPublicCouponDto(r.value));
  });
}
