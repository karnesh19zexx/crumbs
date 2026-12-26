import { and, eq, isNull } from 'drizzle-orm';
import { getDb, newId } from '@/db';
import { expenses, members, shares } from '@/db/schema';
import { formatInr } from '@/domain/money';
import type { SplitInput } from '@/lib/types';
import { badRequest, notFound } from './errors';
import { logActivity, requireOwnedGroup, resolveShares } from './groups';
import type { SessionUser } from './session';

export type ExpenseInput = {
  payerId: string;
  amountPaise: number;
  note: string;
  split: SplitInput;
  idempotencyKey?: string;
  createdAt?: number;
};

function cleanExpenseInput(input: ExpenseInput): { payerId: string; amountPaise: number; note: string } {
  const note = input.note.trim().replace(/\s+/g, ' ');
  if (note.length < 1) throw badRequest('Add a short note for this expense.');
  if (note.length > 80) throw badRequest('Keep the note under 80 characters.');
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw badRequest('Enter an amount above zero.');
  }
  if (input.amountPaise > 1_000_000_000_000) throw badRequest('That amount is too large.');
  if (!input.payerId) throw badRequest('Pick who paid.');
  return { payerId: input.payerId, amountPaise: input.amountPaise, note };
}

async function findByIdempotencyKey(groupId: string, key: string): Promise<{ id: string } | null> {
  const db = await getDb();
  const [row] = await db
    .select({ id: expenses.id })
    .from(expenses)
    .where(and(eq(expenses.groupId, groupId), eq(expenses.idempotencyKey, key)))
    .limit(1);
  return row ?? null;
}

function isUniqueError(error: unknown): boolean {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = e?.code ?? e?.cause?.code;
  return code === '23505' || /duplicate key value|unique constraint/i.test(`${e?.message ?? ''} ${e?.cause?.message ?? ''}`);
}

export async function createExpense(
  user: SessionUser,
  groupId: string,
  input: ExpenseInput,
): Promise<{ id: string; duplicate: boolean }> {
  const group = await requireOwnedGroup(user, groupId);
  const clean = cleanExpenseInput(input);
  const key = input.idempotencyKey?.trim() || newId();

  const existing = await findByIdempotencyKey(group.id, key);
  if (existing) return { id: existing.id, duplicate: true };

  const db = await getDb();
  const memberRows = await db.select().from(members).where(eq(members.groupId, group.id));
  const payer = memberRows.find((m) => m.id === clean.payerId);
  if (!payer || !payer.active) throw badRequest('Pick a payer from the active members.');

  const shareRows = await resolveShares(input.split, memberRows, clean.amountPaise, true);
  const id = newId();
  const createdAt = new Date(input.createdAt ?? Date.now());

  try {
    await db.transaction(async (tx) => {
      await tx.insert(expenses).values({
        id,
        groupId: group.id,
        payerId: clean.payerId,
        amountPaise: clean.amountPaise,
        note: clean.note,
        idempotencyKey: key,
        deletedAt: null,
        createdAt,
      });
      await tx.insert(shares).values(shareRows.map((s) => ({ expenseId: id, ...s })));
      await logActivity(tx, {
        groupId: group.id,
        actor: user.name,
        action: 'expense.added',
        detail: `Added “${clean.note}” · ${formatInr(clean.amountPaise)} paid by ${payer.name}, split ${shareRows.length === 1 ? 'for 1 person' : `between ${shareRows.length} people`}.`,
      });
    });
  } catch (error) {
    if (isUniqueError(error)) {
      const again = await findByIdempotencyKey(group.id, key);
      if (again) return { id: again.id, duplicate: true };
    }
    throw error;
  }
  return { id, duplicate: false };
}

export async function updateExpense(
  user: SessionUser,
  expenseId: string,
  input: ExpenseInput,
): Promise<{ id: string }> {
  const db = await getDb();
  const [expense] = await db.select().from(expenses).where(eq(expenses.id, expenseId)).limit(1);
  if (!expense || expense.deletedAt !== null) throw notFound('That expense does not exist.');
  const group = await requireOwnedGroup(user, expense.groupId);
  const clean = cleanExpenseInput(input);

  const memberRows = await db.select().from(members).where(eq(members.groupId, group.id));
  const payer = memberRows.find((m) => m.id === clean.payerId);
  if (!payer) throw badRequest('Pick a payer from this group.');
  const shareRows = await resolveShares(input.split, memberRows, clean.amountPaise, false);

  await db.transaction(async (tx) => {
    await tx
      .update(expenses)
      .set({ payerId: clean.payerId, amountPaise: clean.amountPaise, note: clean.note })
      .where(eq(expenses.id, expense.id));
    await tx.delete(shares).where(eq(shares.expenseId, expense.id));
    await tx.insert(shares).values(shareRows.map((s) => ({ expenseId: expense.id, ...s })));
    await logActivity(tx, {
      groupId: group.id,
      actor: user.name,
      action: 'expense.updated',
      detail: `Edited “${clean.note}” · now ${formatInr(clean.amountPaise)}, paid by ${payer.name}.`,
    });
  });
  return { id: expense.id };
}

export async function deleteExpense(user: SessionUser, expenseId: string): Promise<{ id: string }> {
  const db = await getDb();
  const [expense] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
    .limit(1);
  if (!expense) throw notFound('That expense does not exist.');
  const group = await requireOwnedGroup(user, expense.groupId);

  await db.transaction(async (tx) => {
    await tx.update(expenses).set({ deletedAt: new Date() }).where(eq(expenses.id, expense.id));
    await logActivity(tx, {
      groupId: group.id,
      actor: user.name,
      action: 'expense.deleted',
      detail: `Deleted “${expense.note}” · ${formatInr(expense.amountPaise)}. Balances were recalculated.`,
    });
  });
  return { id: expense.id };
}
