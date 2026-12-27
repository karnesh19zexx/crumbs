import { and, eq } from 'drizzle-orm';
import { getDb, newId } from '@/db';
import { groups, members, settlements } from '@/db/schema';
import { formatInr } from '@/domain/money';
import type { SettlementStatus } from '@/lib/types';
import { AppError, badRequest, conflict, notFound } from './errors';
import { logActivity } from './groups';
import { verifyInviteToken } from './access';
import type { SessionUser } from './session';
import { requireOwnedGroup } from './groups';

export type GuestSettlementInput = {
  fromId: string;
  toId: string;
  amountPaise: number;
  idempotencyKey?: string;
};

async function groupForGuestToken(groupId: string, token: string) {
  const db = await getDb();
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group || group.deletedAt !== null || !verifyInviteToken(group.id, group.linkVersion, token)) {
    throw new AppError(410, 'This invite link is no longer valid. Ask the organiser for a new link.');
  }
  return group;
}

export async function createGuestSettlement(
  groupId: string,
  token: string,
  input: GuestSettlementInput,
): Promise<{ id: string; duplicate: boolean }> {
  const group = await groupForGuestToken(groupId, token);
  const fromId = input.fromId?.trim();
  const toId = input.toId?.trim();
  if (!fromId || !toId) throw badRequest('Pick who paid and who received.');
  if (fromId === toId) throw badRequest('A payment needs two different people.');
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw badRequest('Enter an amount above zero.');
  }
  const key = input.idempotencyKey?.trim() || newId();

  const db = await getDb();
  const [existing] = await db
    .select({ id: settlements.id })
    .from(settlements)
    .where(and(eq(settlements.groupId, group.id), eq(settlements.idempotencyKey, key)))
    .limit(1);
  if (existing) return { id: existing.id, duplicate: true };

  const memberRows = await db.select().from(members).where(eq(members.groupId, group.id));
  const from = memberRows.find((m) => m.id === fromId && m.active);
  const to = memberRows.find((m) => m.id === toId && m.active);
  if (!from || !to) throw badRequest('Both people must be active members of this group.');
  if (!to.upiId) {
    throw badRequest(`${to.name} has not added a UPI ID yet. Ask the organiser to add it, then try again.`);
  }

  const id = newId();
  try {
    await db.transaction(async (tx) => {
      await tx.insert(settlements).values({
        id,
        groupId: group.id,
        fromId,
        toId,
        amountPaise: input.amountPaise,
        status: 'pending',
        idempotencyKey: key,
        createdAt: new Date(),
      });
      await logActivity(tx, {
        groupId: group.id,
        actor: `Guest · ${from.name}`,
        action: 'settlement.claimed',
        detail: `${from.name} marked ${formatInr(input.amountPaise)} to ${to.name} as paid. Waiting for the organiser to confirm.`,
      });
    });
  } catch (error) {
    const [again] = await db
      .select({ id: settlements.id })
      .from(settlements)
      .where(and(eq(settlements.groupId, group.id), eq(settlements.idempotencyKey, key)))
      .limit(1);
    if (again) return { id: again.id, duplicate: true };
    throw error;
  }
  return { id, duplicate: false };
}

export async function reviewSettlement(
  user: SessionUser,
  settlementId: string,
  status: SettlementStatus,
): Promise<{ id: string }> {
  if (status !== 'confirmed' && status !== 'rejected') {
    throw badRequest('A payment can only be confirmed or rejected.');
  }
  const db = await getDb();
  const [row] = await db.select().from(settlements).where(eq(settlements.id, settlementId)).limit(1);
  if (!row) throw notFound('That payment request does not exist.');
  const group = await requireOwnedGroup(user, row.groupId);
  if (row.status !== 'pending') throw conflict('This payment request was already reviewed.');

  const memberRows = await db.select().from(members).where(eq(members.groupId, group.id));
  const fromName = memberRows.find((m) => m.id === row.fromId)?.name ?? 'Member';
  const toName = memberRows.find((m) => m.id === row.toId)?.name ?? 'Member';

  await db.transaction(async (tx) => {
    await tx.update(settlements).set({ status }).where(eq(settlements.id, row.id));
    await logActivity(tx, {
      groupId: group.id,
      actor: user.name,
      action: status === 'confirmed' ? 'settlement.confirmed' : 'settlement.rejected',
      detail:
        status === 'confirmed'
          ? `Confirmed ${fromName} paid ${toName} ${formatInr(row.amountPaise)}.`
          : `Rejected the ${formatInr(row.amountPaise)} payment claim from ${fromName} to ${toName}.`,
    });
  });
  return { id: row.id };
}
