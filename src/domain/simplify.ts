/**
 * Simplify debts: match the largest debtor with the largest creditor and
 * repeat. Gives at most n - 1 payments for n members with a non-zero balance.
 */

export type Transfer = { fromId: string; toId: string; amountPaise: number };

export function simplifyDebts(
  memberIds: string[],
  balances: Record<string, number>,
): Transfer[] {
  const order = new Map(memberIds.map((id, i) => [id, i]));
  const debtors = memberIds
    .map((id) => ({ id, amount: -(balances[id] ?? 0) }))
    .filter((d) => d.amount > 0);
  const creditors = memberIds
    .map((id) => ({ id, amount: balances[id] ?? 0 }))
    .filter((c) => c.amount > 0);

  const byAmount = (a: { id: string; amount: number }, b: { id: string; amount: number }) =>
    b.amount - a.amount || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);

  const transfers: Transfer[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(byAmount);
    creditors.sort(byAmount);
    const debtor = debtors[0];
    const creditor = creditors[0];
    const amountPaise = Math.min(debtor.amount, creditor.amount);
    transfers.push({ fromId: debtor.id, toId: creditor.id, amountPaise });
    debtor.amount -= amountPaise;
    creditor.amount -= amountPaise;
    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }
  return transfers;
}
