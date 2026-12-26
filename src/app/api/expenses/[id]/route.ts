import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/errors';
import { deleteExpense, updateExpense } from '@/server/expenses';
import { parseWith, readJson, requireUser } from '@/server/route-helpers';
import { expenseSchema } from '@/server/validation';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const input = parseWith(expenseSchema, await readJson(req));
    const result = await updateExpense(user, id, input);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const result = await deleteExpense(user, id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
