import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/** Timestamps are stored as timestamptz and read back as Date objects. */
const ts = (name: string) => timestamp(name, { withTimezone: true });
/** Money is stored as bigint paise and read as a safe JS integer. */
const money = (name: string) => bigint(name, { mode: 'number' });

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  /** Null for Google-only accounts. */
  passwordHash: text('password_hash'),
  /** Google's stable account id (`sub`). Null for password-only accounts. */
  googleSub: text('google_sub').unique(),
  createdAt: ts('created_at').notNull(),
});

export const groups = pgTable(
  'groups',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id),
    name: text('name').notNull(),
    linkVersion: integer('link_version').notNull().default(1),
    /** Set when the organiser deletes the group. Deleted groups are hidden everywhere. */
    deletedAt: ts('deleted_at'),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('groups_owner').on(t.ownerId)],
);

export const members = pgTable(
  'members',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id),
    name: text('name').notNull(),
    upiId: text('upi_id'),
    userId: text('user_id'),
    active: boolean('active').notNull().default(true),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('members_group').on(t.groupId)],
);

/** Guests ask to leave a group; the organiser approves or rejects. */
export const leaveRequests = pgTable(
  'leave_requests',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id),
    status: text('status', { enum: ['pending', 'approved', 'rejected'] })
      .notNull()
      .default('pending'),
    createdAt: ts('created_at').notNull(),
    reviewedAt: ts('reviewed_at'),
  },
  (t) => [
    index('leave_requests_group').on(t.groupId),
    index('leave_requests_member').on(t.memberId),
    uniqueIndex('leave_requests_pending_member')
      .on(t.memberId)
      .where(sql`${t.status} = 'pending'`),
    check('leave_requests_status_valid', sql`${t.status} in ('pending', 'approved', 'rejected')`),
  ],
);

export const expenses = pgTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id),
    payerId: text('payer_id')
      .notNull()
      .references(() => members.id),
    amountPaise: money('amount_paise').notNull(),
    note: text('note').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    deletedAt: ts('deleted_at'),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('expenses_group_idem').on(t.groupId, t.idempotencyKey),
    index('expenses_group').on(t.groupId),
    check('expenses_amount_positive', sql`${t.amountPaise} > 0`),
  ],
);

export const shares = pgTable(
  'shares',
  {
    expenseId: text('expense_id')
      .notNull()
      .references(() => expenses.id),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id),
    amountPaise: money('amount_paise').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.expenseId, t.memberId] }),
    check('shares_amount_non_negative', sql`${t.amountPaise} >= 0`),
  ],
);

export const settlements = pgTable(
  'settlements',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id),
    fromId: text('from_id')
      .notNull()
      .references(() => members.id),
    toId: text('to_id')
      .notNull()
      .references(() => members.id),
    amountPaise: money('amount_paise').notNull(),
    status: text('status', { enum: ['pending', 'confirmed', 'rejected'] })
      .notNull()
      .default('pending'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('settlements_group_idem').on(t.groupId, t.idempotencyKey),
    index('settlements_group').on(t.groupId),
    check('settlements_amount_positive', sql`${t.amountPaise} > 0`),
    check('settlements_status_valid', sql`${t.status} in ('pending', 'confirmed', 'rejected')`),
  ],
);

export const activity = pgTable(
  'activity',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    detail: text('detail').notNull(),
    createdAt: ts('created_at').notNull(),
  },
  (t) => [index('activity_group').on(t.groupId)],
);

/** Fixed-window rate limit buckets, one row per key. */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  windowStart: ts('window_start').notNull(),
  count: integer('count').notNull(),
});
