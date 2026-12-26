import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { addMember } from '@/server/groups';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { memberCreateSchema } from '@/server/validation';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(memberCreateSchema, await readJson(req));
    const member = await addMember(user, id, input);
    return NextResponse.json(
      { member: { id: member.id, name: member.name, upiId: member.upiId, active: member.active } },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
