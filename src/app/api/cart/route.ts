import { getCart } from '@/modules/cart';
import { handle, respond } from '@/shared/http';
import { requireUser } from '../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => respond(await getCart().getCart.execute((await requireUser(req)).id)));
}

export function DELETE(req: Request) {
  return handle(async () => respond(await getCart().clearCart.execute((await requireUser(req)).id)));
}
