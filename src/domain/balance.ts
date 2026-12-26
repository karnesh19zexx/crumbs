/**
 * Balance for each member:
 * paid for expenses - own shares + confirmed payments sent - confirmed payments received
 * Positive means the group owes them. All balances sum to zero.
 */

import type { Share } from './split';

export type SettlementStatus = 'pending' | 'confirmed' | 'rejected';

export type ExpenseForBalance = {
  payerId: string;
  amountPaise: number;
  shares: Share[];
};

export type SettlementForBalance = {
  fromId: string;
  toId: string;
  amountPaise: number;
  status: SettlementStatus;
};

export function computeBalances(
  memberIds: string[],
  expenses: ExpenseForBalance[],
  settlements: SettlementForBalance[],
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const id of memberIds) balances[id] = 0;

  for (const expense of expenses) {
    if (expense.payerId in balances) balances[expense.payerId] += expense.amountPaise;
    for (const share of expense.shares) {
      if (share.memberId in balances) balances[share.memberId] -= share.amountPaise;
    }
  }

  for (const settlement of settlements) {
    if (settlement.status !== 'confirmed') continue;
    if (settlement.fromId in balances) balances[settlement.fromId] += settlement.amountPaise;
    if (settlement.toId in balances) balances[settlement.toId] -= settlement.amountPaise;
  }

  return balances;
}
