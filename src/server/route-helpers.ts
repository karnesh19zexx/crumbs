import type { z } from 'zod';
import { badRequest, unauthorized } from './errors';
import { getCurrentUser, type SessionUser } from './session';

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw badRequest('Send a valid JSON body.');
  }
}

export function parseWith<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  return schema.parse(data);
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}
