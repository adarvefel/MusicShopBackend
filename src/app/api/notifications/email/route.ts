import { NextResponse } from 'next/server';
import { getNotifications, sendEmailSchema } from '@/modules/notifications';
import { handle, parseBody } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

/** ADMIN: envia un correo con la plantilla de Riffo Music. */
export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, sendEmailSchema);
    const r = await getNotifications().sendCustomEmail.execute(body);
    if (!r.ok) throw r.error;
    return NextResponse.json({ sent: true, provider: r.value.provider }, { status: 202 });
  });
}
