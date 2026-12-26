import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { createGroup, listGroups } from '@/server/groups';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { createGroupSchema } from '@/server/validation';

export async function GET() {
  try {
    const user = await requireUser();
    const groups = await listGroups(user);
    return NextResponse.json({ groups });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const input = parseWith(createGroupSchema, await readJson(req));
    const group = await createGroup(user, input);
    return NextResponse.json(group, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
