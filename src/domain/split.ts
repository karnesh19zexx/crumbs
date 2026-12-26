/** Pure split logic: divide an amount in paise across members. */

export type Share = { memberId: string; amountPaise: number };

export function assertPositiveAmount(amountPaise: number): void {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('Amount must be a positive integer number of paise.');
  }
}

/**
 * Split equally. Leftover paise go one each to the first members in the
 * fixed member order. ₹100 among 3 -> 33.34, 33.33, 33.33.
 */
export function splitEqual(amountPaise: number, memberIds: string[]): Share[] {
  assertPositiveAmount(amountPaise);
  if (memberIds.length === 0) throw new Error('Pick at least one member.');
  const n = memberIds.length;
  const base = Math.floor(amountPaise / n);
  const remainder = amountPaise - base * n;
  return memberIds.map((memberId, i) => ({
    memberId,
    amountPaise: base + (i < remainder ? 1 : 0),
  }));
}

export type RatioEntry = { memberId: string; weight: number };

/**
 * Split by ratio. Each member gets floor(amount * weight / total). Leftover
 * paise go one each to members with a non-zero weight, in member order.
 */
export function splitByRatio(amountPaise: number, entries: RatioEntry[]): Share[] {
  assertPositiveAmount(amountPaise);
  if (entries.length === 0) throw new Error('Pick at least one member.');
  if (entries.some((e) => !Number.isFinite(e.weight) || e.weight < 0)) {
    throw new Error('Ratios must be zero or positive numbers.');
  }
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
  if (totalWeight <= 0) throw new Error('At least one ratio must be above zero.');

  const shares = entries.map((e) => ({
    memberId: e.memberId,
    amountPaise: Math.floor((amountPaise * e.weight) / totalWeight),
  }));
  let remainder = amountPaise - shares.reduce((sum, s) => sum + s.amountPaise, 0);
  const eligible = entries.map((e, i) => (e.weight > 0 ? i : -1)).filter((i) => i >= 0);
  for (let k = 0; remainder > 0 && k < eligible.length; k++, remainder--) {
    shares[eligible[k]].amountPaise += 1;
  }
  // Guard against floating point under-allocation: spread anything left over.
  for (let k = 0; remainder > 0; k = (k + 1) % eligible.length, remainder--) {
    shares[eligible[k]].amountPaise += 1;
  }
  return shares;
}

/** Exact split: each share is chosen by the user and the sum must match. */
export function validateExactShares(amountPaise: number, shares: Share[]): Share[] {
  assertPositiveAmount(amountPaise);
  if (shares.length === 0) throw new Error('Pick at least one member.');
  for (const s of shares) {
    if (!Number.isInteger(s.amountPaise) || s.amountPaise < 0) {
      throw new Error('Every share must be zero or more.');
    }
  }
  const ids = new Set(shares.map((s) => s.memberId));
  if (ids.size !== shares.length) throw new Error('Each member can appear only once.');
  const total = shares.reduce((sum, s) => sum + s.amountPaise, 0);
  if (total !== amountPaise) {
    throw new Error('Shares must add up to the expense amount.');
  }
  return shares.map((s) => ({ memberId: s.memberId, amountPaise: s.amountPaise }));
}
