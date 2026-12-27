import { z } from 'zod';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(60, 'Name is too long.'),
  email: z.string().trim().toLowerCase().max(120).refine((v) => EMAIL_RE.test(v), 'Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters for your password.').max(100),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().max(120).refine((v) => EMAIL_RE.test(v), 'Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(100),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Give your group a name.').max(60, 'Keep the group name under 60 characters.'),
});

export const memberCreateSchema = z.object({
  name: z.string().trim().min(2, 'Enter the member name.').max(40, 'Keep the name under 40 characters.'),
  upiId: z.string().trim().max(80).nullable().optional(),
});

export const memberUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Enter the member name.').max(40).optional(),
  upiId: z.string().trim().max(80).nullable().optional(),
  active: z.boolean().optional(),
});

export const splitSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('equal'), memberIds: z.array(z.string().min(1)).min(1, 'Pick at least one member.') }),
  z.object({
    mode: z.literal('exact'),
    shares: z
      .array(z.object({ memberId: z.string().min(1), amountPaise: z.number().int().min(0, 'Shares cannot be negative.') }))
      .min(1, 'Pick at least one member.'),
  }),
  z.object({
    mode: z.literal('ratio'),
    entries: z
      .array(z.object({ memberId: z.string().min(1), weight: z.number().finite().min(0).max(1_000_000) }))
      .min(1, 'Pick at least one member.'),
  }),
]);

export const expenseSchema = z.object({
  payerId: z.string().min(1, 'Pick who paid.'),
  amountPaise: z
    .number()
    .int()
    .positive('Enter an amount above zero.')
    .max(1_000_000_000_000, 'That amount is too large.'),
  note: z.string().trim().min(1, 'Add a short note for this expense.').max(80, 'Keep the note under 80 characters.'),
  split: splitSchema,
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const guestSettlementSchema = z.object({
  fromId: z.string().min(1, 'Pick who paid.'),
  toId: z.string().min(1, 'Pick who received the payment.'),
  amountPaise: z.number().int().positive('Enter an amount above zero.').max(1_000_000_000_000),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const reviewSettlementSchema = z.object({
  status: z.enum(['confirmed', 'rejected']),
});

export const deleteGroupSchema = z.object({
  confirmName: z.string().trim().min(1, 'Type the group name to confirm.').max(60, 'Type the group name to confirm.'),
});

export const leaveRequestSchema = z.object({
  memberId: z.string().min(1, 'Pick who is asking to leave.'),
});

export const reviewLeaveRequestSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});
