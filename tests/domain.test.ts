import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { splitEqual, splitByRatio, validateExactShares } from '@/domain/split';
import { computeBalances } from '@/domain/balance';
import { simplifyDebts } from '@/domain/simplify';
import { buildUpiUri, isValidUpiId } from '@/domain/upi';
import { formatInr, paiseFromInput, paiseToRupees } from '@/domain/money';

const memberIds = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`);

describe('splitEqual', () => {
  it('gives leftover paise one each in member order', () => {
    const shares = splitEqual(10000, ['a', 'b', 'c']);
    expect(shares).toEqual([
      { memberId: 'a', amountPaise: 3334 },
      { memberId: 'b', amountPaise: 3333 },
      { memberId: 'c', amountPaise: 3333 },
    ]);
  });

  it('always sums to the amount for any member count and amount', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2_000_000 }),
        fc.integer({ min: 1, max: 12 }),
        (amount, n) => {
          const shares = splitEqual(amount, memberIds(n));
          expect(shares.reduce((s, x) => s + x.amountPaise, 0)).toBe(amount);
          const values = shares.map((s) => s.amountPaise);
          expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });

  it('rejects zero or negative amounts', () => {
    expect(() => splitEqual(0, ['a'])).toThrow();
    expect(() => splitEqual(-5, ['a'])).toThrow();
  });
});

describe('splitByRatio', () => {
  it('splits by weight and keeps paise exact', () => {
    const shares = splitByRatio(10000, [
      { memberId: 'a', weight: 2 },
      { memberId: 'b', weight: 1 },
      { memberId: 'c', weight: 1 },
    ]);
    expect(shares.reduce((s, x) => s + x.amountPaise, 0)).toBe(10000);
    expect(shares[0].amountPaise).toBe(5000);
    expect(shares[1].amountPaise).toBe(2500);
    expect(shares[2].amountPaise).toBe(2500);
  });

  it('sums to the amount for any weights, including zeros', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2_000_000 }),
        fc.array(fc.integer({ min: 1, max: 51 }), { minLength: 1, maxLength: 10 }),
        (amount: number, shiftedWeights: number[]) => {
          let weights: number[] = shiftedWeights.map((w) => w - 1);
          if (weights.every((w) => w === 0)) {
            weights = [1, ...weights.slice(1)];
          }
          const ids = memberIds(weights.length);
          const shares = splitByRatio(
            amount,
            ids.map((memberId, i) => ({ memberId, weight: weights[i] })),
          );
          expect(shares.reduce((s, x) => s + x.amountPaise, 0)).toBe(amount);
          shares.forEach((s, i) => {
            if (weights[i] === 0) expect(s.amountPaise).toBe(0);
            expect(s.amountPaise).toBeGreaterThanOrEqual(0);
          });
        },
      ),
    );
  });

  it('rejects all-zero weights', () => {
    expect(() => splitByRatio(500, [{ memberId: 'a', weight: 0 }])).toThrow();
  });
});

describe('validateExactShares', () => {
  it('accepts shares that sum to the amount, including zero shares', () => {
    const shares = validateExactShares(1000, [
      { memberId: 'a', amountPaise: 1000 },
      { memberId: 'b', amountPaise: 0 },
    ]);
    expect(shares).toHaveLength(2);
  });
  it('rejects shares that do not sum to the amount', () => {
    expect(() =>
      validateExactShares(1000, [
        { memberId: 'a', amountPaise: 600 },
        { memberId: 'b', amountPaise: 300 },
      ]),
    ).toThrow();
  });
});

describe('computeBalances', () => {
  it('matches the hand-worked example', () => {
    const balances = computeBalances(
      ['a', 'b'],
      [
        {
          payerId: 'a',
          amountPaise: 10000,
          shares: [
            { memberId: 'a', amountPaise: 5000 },
            { memberId: 'b', amountPaise: 5000 },
          ],
        },
      ],
      [],
    );
    expect(balances).toEqual({ a: 5000, b: -5000 });
  });

  it('ignores pending and rejected settlements', () => {
    const expenses = [
      {
        payerId: 'a',
        amountPaise: 10000,
        shares: [
          { memberId: 'a', amountPaise: 5000 },
          { memberId: 'b', amountPaise: 5000 },
        ],
      },
    ];
    const pending = computeBalances(['a', 'b'], expenses, [
      { fromId: 'b', toId: 'a', amountPaise: 5000, status: 'pending' },
    ]);
    const rejected = computeBalances(['a', 'b'], expenses, [
      { fromId: 'b', toId: 'a', amountPaise: 5000, status: 'rejected' },
    ]);
    const confirmed = computeBalances(['a', 'b'], expenses, [
      { fromId: 'b', toId: 'a', amountPaise: 5000, status: 'confirmed' },
    ]);
    expect(pending).toEqual({ a: 5000, b: -5000 });
    expect(rejected).toEqual({ a: 5000, b: -5000 });
    expect(confirmed).toEqual({ a: 0, b: 0 });
  });

  it('balances always sum to zero', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }),
        fc.array(fc.integer({ min: 1, max: 500_000 }), { minLength: 1, maxLength: 8 }),
        fc.array(fc.integer({ min: 0, max: 997 }), { minLength: 8, maxLength: 8 }),
        (n, amounts, picks) => {
          const ids = memberIds(n);
          const expenses = amounts.map((amount, i) => {
            const subset = ids.filter((_, j) => (j + picks[i]) % 2 === 0 || j === 0);
            return {
              payerId: ids[(picks[i] + i) % n],
              amountPaise: amount,
              shares: splitEqual(amount, subset),
            };
          });
          const balances = computeBalances(ids, expenses, []);
          expect(Object.values(balances).reduce((a, b) => a + b, 0)).toBe(0);
        },
      ),
    );
  });
});

describe('simplifyDebts', () => {
  it('clears every balance with at most n - 1 payments', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.array(fc.integer({ min: 0, max: 200_000 }), { minLength: 1, maxLength: 10 }),
        (n, raw) => {
          const ids = memberIds(n);
          // Build a zero-sum balance vector from random transfers.
          const balances: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
          raw.forEach((amount, i) => {
            const from = ids[i % n];
            const to = ids[(i + 1) % n];
            if (from === to) return;
            balances[from] -= amount;
            balances[to] += amount;
          });
          const transfers = simplifyDebts(ids, balances);
          const after = { ...balances };
          for (const t of transfers) {
            expect(t.amountPaise).toBeGreaterThan(0);
            after[t.fromId] += t.amountPaise;
            after[t.toId] -= t.amountPaise;
          }
          expect(Object.values(after).every((v) => v === 0)).toBe(true);
          const nonZero = Object.values(balances).filter((v) => v !== 0).length;
          expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
        },
      ),
    );
  });

  it('pairs the largest debtor with the largest creditor', () => {
    const transfers = simplifyDebts(['a', 'b', 'c'], { a: -5000, b: 3000, c: 2000 });
    expect(transfers[0]).toEqual({ fromId: 'a', toId: 'b', amountPaise: 3000 });
    expect(transfers[1]).toEqual({ fromId: 'a', toId: 'c', amountPaise: 2000 });
  });

  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts(['a', 'b'], { a: 0, b: 0 })).toEqual([]);
  });
});

describe('upi', () => {
  it('builds a properly encoded UPI link', () => {
    const uri = buildUpiUri({
      upiId: 'ravi@okaxis',
      payeeName: 'Ravi Kumar',
      amountPaise: 123450,
      note: 'Goa trip #1',
    });
    expect(uri.startsWith('upi://pay?')).toBe(true);
    const params = new URLSearchParams(uri.split('?')[1]);
    expect(params.get('pa')).toBe('ravi@okaxis');
    expect(params.get('pn')).toBe('Ravi Kumar');
    expect(params.get('am')).toBe('1234.50');
    expect(params.get('cu')).toBe('INR');
    expect(params.get('tn')).toBe('Goa trip 1');
  });
  it('validates UPI IDs', () => {
    expect(isValidUpiId('ravi@okaxis')).toBe(true);
    expect(isValidUpiId('not-a-upi')).toBe(false);
    expect(isValidUpiId('a b@ok')).toBe(false);
  });
});

describe('money', () => {
  it('formats and parses rupees', () => {
    expect(formatInr(10000)).toBe('₹100');
    expect(formatInr(3334)).toBe('₹33.34');
    expect(formatInr(125000)).toBe('₹1,250');
    expect(paiseToRupees(120050)).toBe('1200.50');
    expect(paiseFromInput('1,200.5')).toBe(120050);
    expect(paiseFromInput('0')).toBeNull();
    expect(paiseFromInput('12.345')).toBeNull();
    expect(paiseFromInput('abc')).toBeNull();
  });
});
