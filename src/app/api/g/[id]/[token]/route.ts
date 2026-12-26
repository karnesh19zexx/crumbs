import { NextResponse } from 'next/server';
import { errorResponse, tooMany } from '@/server/errors';
import { getGuestView } from '@/server/groups';
import { checkRateLimit, clientIp } from '@/server/ratelimit';

export async function GET(req: Request, ctx: { params: Promise<{ id: string; token: string }> }) {
  try {
    const { id, token } = await ctx.params;
    if (!(await checkRateLimit(`guest:${clientIp(req)}:${id}`, 120, 60_000))) throw tooMany();
    const view = await getGuestView(id, token);
    return NextResponse.json(view, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
