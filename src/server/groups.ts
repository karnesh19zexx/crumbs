import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, newId, type Db } from '@/db';
import { activity, expenses, groups, members, settlements, shares, users } from '@/db/schema';
import { computeBalances } from '@/domain/balance';
import { simplifyDebts } from '@/domain/simplify';
import { isValidUpiId } from '@/domain/upi';
import type { GroupSummary, GroupView, SplitInput } from '@/lib/types';
import { inviteToken, verifyInviteToken } from './access';
import { AppError, badRequest, conflict, forbidden, notFound } from './errors';
import type { SessionUser } from './session';

export type DbLike = Pick<Db, 'insert' | 'select' | 'update' | 'delete'>;
type GroupRow = typeof groups.$inferSelect;
type MemberRow = typeof members.$inferSelect;

export async function logActivity(
  db: DbLike,
  entry: { groupId: string; actor: string; action: string; detail: string },
): Promise<void> {
  await db.insert(activity).values({ id: newId(), ...entry, createdAt: new Date() });
}

function cleanName(raw: string, label: string): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2) throw badRequest(`${label} must be at least 2 characters.`);
  if (name.length > 40) throw badRequest(`${label} must be under 40 characters.`);
  return name;
}

function cleanUpi(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const upi = raw.trim();
  if (!upi) return null;
  if (!isValidUpiId(upi)) throw badRequest('Enter a valid UPI ID, like name@okaxis.');
  return upi;
}

/* ------------------------------------------------------------------ */
/* Owner checks                                                        */
/* ------------------------------------------------------------------ */

export async function requireOwnedGroup(user: SessionUser, groupId: string): Promise<GroupRow> {
  const db = await getDb();
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) throw notFound('That group does not exist.');
  if (group.ownerId !== user.id) throw forbidden();
  return group;
}

/* ------------------------------------------------------------------ */
/* Groups                                                              */
/* ------------------------------------------------------------------ */

export async function createGroup(user: SessionUser, input: { name: string }): Promise<{ id: string }> {
  const name = cleanName(input.name, 'Group name');
  const db = await getDb();
  const id = newId();
  await db.transaction(async (tx) => {
    await tx.insert(groups).values({ id, ownerId: user.id, name, linkVersion: 1, createdAt: new Date() });
    await logActivity(tx, { groupId: id, actor: user.name, action: 'group.created', detail: `Created the group “${name}”.` });
  });
  return { id };
}

export async function listGroups(user: SessionUser): Promise<GroupSummary[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(groups)
    .where(eq(groups.ownerId, user.id))
    .orderBy(desc(groups.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((g) => g.id);
  const memberRows = await db
    .select()
    .from(members)
    .where(and(inArray(members.groupId, ids), eq(members.active, true)));
  const expenseRows = await db
    .select()
    .from(expenses)
    .where(and(inArray(expenses.groupId, ids), isNull(expenses.deletedAt)));

  return rows.map((g) => {
    const groupExpenses = expenseRows.filter((e) => e.groupId === g.id);
    return {
      id: g.id,
      name: g.name,
      memberCount: memberRows.filter((m) => m.groupId === g.id).length,
      expenseCount: groupExpenses.length,
      totalSpentPaise: groupExpenses.reduce((sum, e) => sum + e.amountPaise, 0),
      createdAt: g.createdAt.getTime(),
    };
  });
}

export async function resetLink(user: SessionUser, groupId: string): Promise<{ token: string }> {
  const group = await requireOwnedGroup(user, groupId);
  const db = await getDb();
  const next = group.linkVersion + 1;
  await db.transaction(async (tx) => {
    await tx.update(groups).set({ linkVersion: next }).where(eq(groups.id, group.id));
    await logActivity(tx, {
      groupId: group.id,
      actor: user.name,
      action: 'link.reset',
      detail: 'Reset the invite link. The old link stopped working.',
    });
  });
  return { token: inviteToken(group.id, next) };
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

async function buildView(group: GroupRow): Promise<GroupView> {
  const db = await getDb();
  const [memberRows, expenseRows, settlementRows, activityRows] = await Promise.all([
    db
      .select()
      .from(members)
      .where(eq(members.groupId, group.id))
      .orderBy(asc(members.createdAt), asc(members.id)),
    db
      .select()
      .from(expenses)
      .where(and(eq(expenses.groupId, group.id), isNull(expenses.deletedAt)))
      .orderBy(desc(expenses.createdAt)),
    db
      .select()
      .from(settlements)
      .where(eq(settlements.groupId, group.id))
      .orderBy(desc(settlements.createdAt)),
    db
      .select()
      .from(activity)
      .where(eq(activity.groupId, group.id))
      .orderBy(desc(activity.createdAt))
      .limit(40),
  ]);

  const shareRows =
    expenseRows.length > 0
      ? await db
          .select()
          .from(shares)
          .where(inArray(shares.expenseId, expenseRows.map((e) => e.id)))
      : [];

  const order = new Map(memberRows.map((m, i) => [m.id, i]));
  const shareMap = new Map<string, { memberId: string; amountPaise: number }[]>();
  for (const s of shareRows) {
    const list = shareMap.get(s.expenseId) ?? [];
    list.push({ memberId: s.memberId, amountPaise: s.amountPaise });
    shareMap.set(s.expenseId, list);
  }
  for (const list of shareMap.values()) {
    list.sort((a, b) => (order.get(a.memberId) ?? 0) - (order.get(b.memberId) ?? 0));
  }

  const expenseViews = expenseRows.map((e) => ({
    id: e.id,
    payerId: e.payerId,
    amountPaise: e.amountPaise,
    note: e.note,
    createdAt: e.createdAt.getTime(),
    shares: shareMap.get(e.id) ?? [],
  }));

  const allIds = memberRows.map((m) => m.id);
  const rawBalances = computeBalances(allIds, expenseViews, settlementRows);
  const activeIds = memberRows.filter((m) => m.active).map((m) => m.id);
  const transfers = simplifyDebts(activeIds, rawBalances);

  return {
    group: {
      id: group.id,
      name: group.name,
      linkVersion: group.linkVersion,
      createdAt: group.createdAt.getTime(),
      token: inviteToken(group.id, group.linkVersion),
    },
    members: memberRows.map((m) => ({ id: m.id, name: m.name, upiId: m.upiId, active: m.active })),
    expenses: expenseViews,
    settlements: settlementRows.map((s) => ({
      id: s.id,
      fromId: s.fromId,
      toId: s.toId,
      amountPaise: s.amountPaise,
      status: s.status,
      createdAt: s.createdAt.getTime(),
      idempotencyKey: s.idempotencyKey,
    })),
    transfers,
    balances: activeIds.map((id) => ({ memberId: id, balancePaise: rawBalances[id] ?? 0 })),
    activity: activityRows.map((a) => ({
      id: a.id,
      actor: a.actor,
      action: a.action,
      detail: a.detail,
      createdAt: a.createdAt.getTime(),
    })),
    totalSpentPaise: expenseViews.reduce((sum, e) => sum + e.amountPaise, 0),
  };
}

export async function getOwnerView(user: SessionUser, groupId: string): Promise<GroupView> {
  const group = await requireOwnedGroup(user, groupId);
  return buildView(group);
}

export async function getGuestView(groupId: string, token: string): Promise<GroupView> {
  const db = await getDb();
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group || !verifyInviteToken(group.id, group.linkVersion, token)) {
    throw new AppError(410, 'This invite link is no longer valid. Ask the organiser for a new link.');
  }
  return buildView(group);
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

export async function addMember(
  user: SessionUser,
  groupId: string,
  input: { name: string; upiId?: string | null },
): Promise<MemberRow> {
  const group = await requireOwnedGroup(user, groupId);
  const name = cleanName(input.name, 'Member name');
  const upiId = cleanUpi(input.upiId);
  const db = await getDb();
  const existing = await db
    .select()
    .from(members)
    .where(and(eq(members.groupId, group.id), eq(members.active, true)));
  if (existing.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    throw conflict(`“${name}” is already in this group.`);
  }
  const row: MemberRow = {
    id: newId(),
    groupId: group.id,
    name,
    upiId,
    userId: null,
    active: true,
    createdAt: new Date(),
  };
  await db.transaction(async (tx) => {
    await tx.insert(members).values(row);
    await logActivity(tx, {
      groupId: group.id,
      actor: user.name,
      action: 'member.added',
      detail: `Added ${name} to the group.`,
    });
  });
  return row;
}

export async function updateMember(
  user: SessionUser,
  memberId: string,
  input: { name?: string; upiId?: string | null; active?: boolean },
): Promise<MemberRow> {
  const db = await getDb();
  const [member] = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
  if (!member) throw notFound('That member does not exist.');
  const group = await requireOwnedGroup(user, member.groupId);

  const name = input.name !== undefined ? cleanName(input.name, 'Member name') : member.name;
  const upiId = input.upiId !== undefined ? cleanUpi(input.upiId) : member.upiId;
  let active = member.active;

  if (input.active === false && member.active) {
    const view = await buildView(group);
    const balance = view.balances.find((b) => b.memberId === member.id)?.balancePaise ?? 0;
    const pending = view.settlements.some(
      (s) => s.status === 'pending' && (s.fromId === member.id || s.toId === member.id),
    );
    if (balance !== 0 || pending) {
      throw conflict('Settle this member’s balance and pending payments before removing them.');
    }
    active = false;
  } else if (input.active === true) {
    active = true;
  }

  if (member.active && name.toLowerCase() !== member.name.toLowerCase()) {
    const clash = await db
      .select()
      .from(members)
      .where(and(eq(members.groupId, group.id), eq(members.active, true)));
    if (clash.some((m) => m.id !== member.id && m.name.toLowerCase() === name.toLowerCase())) {
      throw conflict(`“${name}” is already in this group.`);
    }
  }

  await db.transaction(async (tx) => {
    await tx.update(members).set({ name, upiId, active }).where(eq(members.id, member.id));
    let detail: string | null = null;
    if (!active && member.active) detail = `Removed ${member.name} from the group. Their past expenses stay on record.`;
    else if (active && !member.active) detail = `Added ${name} back to the group.`;
    else if (name !== member.name || upiId !== member.upiId) detail = `Updated member details for ${name}.`;
    if (detail) {
      await logActivity(tx, { groupId: group.id, actor: user.name, action: 'member.updated', detail });
    }
  });

  return { ...member, name, upiId, active };
}

/* ------------------------------------------------------------------ */
/* Helpers shared by expense and settlement services                   */
/* ------------------------------------------------------------------ */

export async function getUserName(userId: string): Promise<string> {
  const db = await getDb();
  const [row] = await db.select({ name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
  return row?.name ?? 'Organiser';
}

export async function resolveShares(
  input: SplitInput,
  memberRows: MemberRow[],
  amountPaise: number,
  activeOnly: boolean,
): Promise<{ memberId: string; amountPaise: number }[]> {
  const eligible = memberRows.filter((m) => (activeOnly ? m.active : true));
  const order = eligible.map((m) => m.id);
  const known = new Set(order);

  const { splitEqual, splitByRatio, validateExactShares } = await import('@/domain/split');
  try {
    if (input.mode === 'equal') {
      const picked = new Set(input.memberIds);
      if (picked.size !== input.memberIds.length) throw badRequest('Each member can appear only once.');
      if (picked.size === 0) throw badRequest('Pick at least one member to split with.');
      for (const id of picked) if (!known.has(id)) throw badRequest('One of the selected members is not in this group.');
      return splitEqual(
        amountPaise,
        order.filter((id) => picked.has(id)),
      );
    }
    if (input.mode === 'exact') {
      if (input.shares.length === 0) throw badRequest('Pick at least one member to split with.');
      for (const s of input.shares) if (!known.has(s.memberId)) throw badRequest('One of the selected members is not in this group.');
      return validateExactShares(amountPaise, input.shares);
    }
    if (input.mode === 'ratio') {
      if (input.entries.length === 0) throw badRequest('Pick at least one member to split with.');
      for (const e of input.entries) if (!known.has(e.memberId)) throw badRequest('One of the selected members is not in this group.');
      const wanted = new Map(input.entries.map((e) => [e.memberId, e.weight]));
      return splitByRatio(
        amountPaise,
        order.filter((id) => wanted.has(id)).map((memberId) => ({ memberId, weight: wanted.get(memberId) as number })),
      );
    }
    throw badRequest('Pick a split method.');
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw badRequest(error instanceof Error ? error.message : 'Could not split this amount.');
  }
}
