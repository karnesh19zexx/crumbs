import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { endSession } from '@/server/session';

export async function POST() {
  try {
    await endSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
