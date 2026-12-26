import { NextResponse } from 'next/server';
import { errorResponse, tooMany } from '@/server/errors';
import { checkRateLimit, clientIp } from '@/server/ratelimit';
import { parseWith, readJson } from '@/server/route-helpers';
import { createGuestSettlement } from '@/server/settlements';
import { guestSettlementSchema } from '@/server/validation';

export async function POST(req: Request, ctx: { params: Promise<{ id: string; token: string }> }) {
  try {
    const { id, token } = await ctx.params;
    if (!(await checkRateLimit(`guestpay:${clientIp(req)}:${id}`, 20, 60_000))) throw tooMany();
    const input = parseWith(guestSettlementSchema, await readJson(req));
    const result = await createGuestSettlement(id, token, input);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
