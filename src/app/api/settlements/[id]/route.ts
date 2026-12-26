import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { reviewSettlement } from '@/server/settlements';
import { reviewSettlementSchema } from '@/server/validation';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(reviewSettlementSchema, await readJson(req));
    const result = await reviewSettlement(user, id, input.status);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
