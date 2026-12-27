import { NextResponse } from 'next/server';
import { errorResponse, tooMany } from '@/server/errors';
import { requestToLeave } from '@/server/groups';
import { checkRateLimit, clientIp } from '@/server/ratelimit';
import { parseWith, readJson } from '@/server/route-helpers';
import { leaveRequestSchema } from '@/server/validation';

export async function POST(req: Request, ctx: { params: Promise<{ id: string; token: string }> }) {
  try {
    const { id, token } = await ctx.params;
    if (!(await checkRateLimit(`leaver:${clientIp(req)}:${id}`, 10, 60_000))) throw tooMany();
    const input = parseWith(leaveRequestSchema, await readJson(req));
    const result = await requestToLeave(id, token, input.memberId);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
