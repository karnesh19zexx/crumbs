import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { reviewLeaveRequest } from '@/server/groups';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { reviewLeaveRequestSchema } from '@/server/validation';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(reviewLeaveRequestSchema, await readJson(req));
    const result = await reviewLeaveRequest(user, id, input.status);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
