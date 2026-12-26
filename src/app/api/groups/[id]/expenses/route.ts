import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { createExpense } from '@/server/expenses';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { expenseSchema } from '@/server/validation';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(expenseSchema, await readJson(req));
    const result = await createExpense(user, id, input);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
