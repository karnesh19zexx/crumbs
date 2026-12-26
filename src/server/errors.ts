import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string) => new AppError(400, message);
export const unauthorized = (message = 'Please sign in to continue.') => new AppError(401, message);
export const forbidden = (message = 'You do not have access to this group.') => new AppError(403, message);
export const notFound = (message = 'We could not find that.') => new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);
export const tooMany = (message = 'Too many requests. Please wait a moment.') => new AppError(429, message);

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const message = issue?.message || 'Please check the form and try again.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
  console.error(error);
  return NextResponse.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
}
