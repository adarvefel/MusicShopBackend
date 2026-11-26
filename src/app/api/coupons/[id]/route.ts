import { NextResponse } from 'next/server';
import { getDiscounts, toCouponDto, updateCouponSchema } from '@/modules/discounts';
import { handle, noContent, parseBody } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, updateCouponSchema);
    const r = await getDiscounts().updateCoupon.execute((await ctx.params).id, body);
    if (!r.ok) throw r.error;
    return NextResponse.json(toCouponDto(r.value));
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const r = await getDiscounts().deleteCoupon.execute((await ctx.params).id);
    if (!r.ok) throw r.error;
    return noContent();
  });
}
