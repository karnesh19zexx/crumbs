import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { updateMember } from '@/server/groups';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { memberUpdateSchema } from '@/server/validation';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(memberUpdateSchema, await readJson(req));
    const member = await updateMember(user, id, input);
    return NextResponse.json({
      member: { id: member.id, name: member.name, upiId: member.upiId, active: member.active },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const member = await updateMember(user, id, { active: false });
    return NextResponse.json({
      member: { id: member.id, name: member.name, upiId: member.upiId, active: member.active },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
