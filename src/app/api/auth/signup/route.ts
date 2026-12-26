import { NextResponse } from 'next/server';
import { signUp } from '@/server/auth';
import { errorResponse, tooMany } from '@/server/errors';
import { checkRateLimit, clientIp } from '@/server/ratelimit';
import { parseWith, readJson } from '@/server/route-helpers';
import { startSession } from '@/server/session';
import { signUpSchema } from '@/server/validation';

export async function POST(req: Request) {
  try {
    if (!(await checkRateLimit(`signup:${clientIp(req)}`, 10, 10 * 60_000))) throw tooMany();
    const input = parseWith(signUpSchema, await readJson(req));
    const user = await signUp(input);
    await startSession(user.id);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
