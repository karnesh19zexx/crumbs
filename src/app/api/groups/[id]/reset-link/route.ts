import { NextResponse } from 'next/server';
import { errorResponse, tooMany } from '@/server/errors';
import { resetLink } from '@/server/groups';
import { checkRateLimit } from '@/server/ratelimit';
import { requireUser } from '@/server/route-helpers';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!(await checkRateLimit(`reset:${user.id}:${id}`, 10, 60_000))) throw tooMany();
    const result = await resetLink(user, id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
