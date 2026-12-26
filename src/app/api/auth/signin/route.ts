import { NextResponse } from 'next/server';
import { signIn } from '@/server/auth';
import { errorResponse, tooMany } from '@/server/errors';
import { checkRateLimit, clientIp } from '@/server/ratelimit';
import { parseWith, readJson } from '@/server/route-helpers';
import { startSession } from '@/server/session';
import { signInSchema } from '@/server/validation';

export async function POST(req: Request) {
  try {
    if (!(await checkRateLimit(`signin:${clientIp(req)}`, 20, 5 * 60_000))) throw tooMany();
    const input = parseWith(signInSchema, await readJson(req));
    const user = await signIn(input);
    await startSession(user.id);
    return NextResponse.json({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
