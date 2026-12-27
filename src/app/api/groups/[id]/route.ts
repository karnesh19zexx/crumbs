import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { deleteGroup } from '@/server/groups';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { deleteGroupSchema } from '@/server/validation';

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(deleteGroupSchema, await readJson(req));
    const result = await deleteGroup(user, id, input.confirmName);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
