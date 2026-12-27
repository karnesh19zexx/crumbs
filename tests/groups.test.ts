import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';
import type { SessionUser } from '@/server/session';

type TestDb = ReturnType<typeof drizzle<typeof schema>>;

let client: PGlite;
let testDb: TestDb;

// Services read the database through getDb(). Point it at an in-memory Postgres for tests.
vi.mock('@/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db')>();
  return { ...actual, getDb: async () => testDb };
});

import {
  addMember,
  createGroup,
  deleteGroup,
  getGuestView,
  getOwnerView,
  listGroups,
  requestToLeave,
  resetLink,
  reviewLeaveRequest,
} from '@/server/groups';
import { createExpense } from '@/server/expenses';
import { createGuestSettlement } from '@/server/settlements';

const owner: SessionUser = { id: 'u-owner', email: 'owner@example.com', name: 'Owner' };
const other: SessionUser = { id: 'u-other', email: 'other@example.com', name: 'Other' };

async function seedUsers() {
  const now = new Date();
  await testDb.insert(schema.users).values([
    { id: owner.id, email: owner.email, name: owner.name, passwordHash: 'x', googleSub: null, createdAt: now },
    { id: other.id, email: other.email, name: other.name, passwordHash: 'x', googleSub: null, createdAt: now },
  ]);
}

/** Group owned by `owner` with two members: Amy (zero balance) and Ben (zero balance). */
async function seedGroup(name = 'Hostel 204') {
  const { id } = await createGroup(owner, { name });
  const amy = await addMember(owner, id, { name: 'Amy', upiId: 'amy@okaxis' });
  const ben = await addMember(owner, id, { name: 'Ben', upiId: 'ben@okaxis' });
  const view = await getOwnerView(owner, id);
  return { id, token: view.group.token, amy, ben };
}

beforeAll(async () => {
  client = new PGlite();
  testDb = drizzle(client, { schema });
  const dir = path.resolve(import.meta.dirname, '../drizzle');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(path.join(dir, file), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) {
      const trimmed = statement.trim();
      if (trimmed) await client.exec(trimmed);
    }
  }
}, 60_000);

afterAll(async () => {
  await client?.close();
});

beforeEach(async () => {
  await client.exec(
    'TRUNCATE activity, shares, settlements, expenses, leave_requests, members, groups, users, rate_limits CASCADE',
  );
  await seedUsers();
});

describe('deleteGroup', () => {
  it('lets only the organiser delete: another user gets 403', async () => {
    const { id, token } = await seedGroup();

    await expect(deleteGroup(other, id, 'Hostel 204')).rejects.toMatchObject({ status: 403 });

    // The group is still visible and its link still works.
    expect(await listGroups(owner)).toHaveLength(1);
    expect((await getGuestView(id, token)).group.id).toBe(id);
  });

  it('requires the exact group name typed in confirmation', async () => {
    const { id } = await seedGroup();
    const [group] = await testDb.select().from(schema.groups).where(eq(schema.groups.id, id));

    await expect(deleteGroup(owner, id, 'wrong name')).rejects.toMatchObject({ status: 400 });
    await expect(deleteGroup(owner, id, '')).rejects.toMatchObject({ status: 400 });

    const [after] = await testDb.select().from(schema.groups).where(eq(schema.groups.id, id));
    expect(after.deletedAt).toBeNull();
    expect(after.id).toBe(group.id);
  });

  it('soft deletes: hidden everywhere and the share link no longer works', async () => {
    const { id, token, amy } = await seedGroup();
    await createExpense(owner, id, {
      payerId: amy.id,
      amountPaise: 10000,
      note: 'Pizza',
      split: { mode: 'equal', memberIds: [amy.id] },
    });

    await deleteGroup(owner, id, 'Hostel 204');

    // Row is kept with deleted_at set (soft delete, not a hard delete).
    const [row] = await testDb.select().from(schema.groups).where(eq(schema.groups.id, id));
    expect(row).toBeDefined();
    expect(row.deletedAt).not.toBeNull();
    expect((await testDb.select().from(schema.expenses)).length).toBe(1);

    // Hidden from the dashboard, the group page and every write path.
    expect(await listGroups(owner)).toEqual([]);
    await expect(getOwnerView(owner, id)).rejects.toMatchObject({ status: 404 });
    await expect(resetLink(owner, id)).rejects.toMatchObject({ status: 404 });
    await expect(addMember(owner, id, { name: 'Cara' })).rejects.toMatchObject({ status: 404 });

    // The old share link stops working for viewing, paying and leaving.
    await expect(getGuestView(id, token)).rejects.toMatchObject({ status: 410 });
    await expect(
      createGuestSettlement(id, token, { fromId: amy.id, toId: amy.id, amountPaise: 100 }),
    ).rejects.toMatchObject({ status: 410 });
    await expect(requestToLeave(id, token, amy.id)).rejects.toMatchObject({ status: 410 });
  });
});

describe('leave requests', () => {
  it('allows a zero-balance member with no pending payments to ask to leave', async () => {
    const { id, token, amy } = await seedGroup();

    const { id: requestId } = await requestToLeave(id, token, amy.id);

    const view = await getOwnerView(owner, id);
    expect(view.leaveRequests).toHaveLength(1);
    expect(view.leaveRequests[0]).toMatchObject({ id: requestId, memberId: amy.id, status: 'pending' });

    // A second request while one is pending is refused.
    await expect(requestToLeave(id, token, amy.id)).rejects.toMatchObject({ status: 409 });

    // Asking with a bad token does not work.
    await expect(requestToLeave(id, 'bad-token', amy.id)).rejects.toMatchObject({ status: 410 });
  });

  it('refuses a member with a non-zero balance', async () => {
    const { id, token, amy } = await seedGroup();
    await createExpense(owner, id, {
      payerId: amy.id,
      amountPaise: 10000,
      note: 'Pizza',
      split: { mode: 'equal', memberIds: [amy.id, (await getOwnerView(owner, id)).members.find((m) => m.name === 'Ben')!.id] },
    });

    await expect(requestToLeave(id, token, amy.id)).rejects.toMatchObject({ status: 409 });
    const view = await getOwnerView(owner, id);
    expect(view.leaveRequests).toHaveLength(0);
  });

  it('refuses a member with a pending payment even when the balance is zero', async () => {
    const { id, token, amy, ben } = await seedGroup();
    // Two equal expenses in opposite directions cancel out, so both balances are zero.
    await createExpense(owner, id, {
      payerId: amy.id,
      amountPaise: 5000,
      note: 'Tea',
      split: { mode: 'equal', memberIds: [ben.id] },
    });
    await createExpense(owner, id, {
      payerId: ben.id,
      amountPaise: 5000,
      note: 'Snacks',
      split: { mode: 'equal', memberIds: [amy.id] },
    });
    const before = await getOwnerView(owner, id);
    expect(before.balances.every((b) => b.balancePaise === 0)).toBe(true);

    await createGuestSettlement(id, token, { fromId: ben.id, toId: amy.id, amountPaise: 5000 });

    await expect(requestToLeave(id, token, ben.id)).rejects.toMatchObject({ status: 409 });
  });

  it('approval deactivates the member and keeps their history', async () => {
    const { id, token, amy, ben } = await seedGroup();
    await createExpense(owner, id, {
      payerId: ben.id,
      amountPaise: 5000,
      note: 'Tea',
      split: { mode: 'equal', memberIds: [ben.id] },
    });
    const { id: requestId } = await requestToLeave(id, token, amy.id);

    // Another signed-in user cannot approve it.
    await expect(reviewLeaveRequest(other, requestId, 'approved')).rejects.toMatchObject({ status: 403 });

    await reviewLeaveRequest(owner, requestId, 'approved');

    const view = await getOwnerView(owner, id);
    expect(view.members.find((m) => m.id === amy.id)?.active).toBe(false);
    expect(view.leaveRequests[0].status).toBe('approved');
    // Expenses and activity history are still there.
    expect(view.expenses).toHaveLength(1);
    expect(view.activity.some((a) => a.action === 'member.left')).toBe(true);

    // The same request cannot be reviewed again.
    await expect(reviewLeaveRequest(owner, requestId, 'rejected')).rejects.toMatchObject({ status: 409 });
  });

  it('rejection keeps the member active', async () => {
    const { id, token, amy } = await seedGroup();
    const { id: requestId } = await requestToLeave(id, token, amy.id);

    await reviewLeaveRequest(owner, requestId, 'rejected');

    const view = await getOwnerView(owner, id);
    expect(view.members.find((m) => m.id === amy.id)?.active).toBe(true);
    expect(view.leaveRequests[0].status).toBe('rejected');
  });
});
