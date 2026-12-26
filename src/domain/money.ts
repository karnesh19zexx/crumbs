/** Money helpers. All amounts in the app are integer paise. */

export function formatInr(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rest = abs % 100;
  const body = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(rupees);
  return rest === 0 ? `${sign}₹${body}` : `${sign}₹${body}.${String(rest).padStart(2, '0')}`;
}

/** Plain rupees with 2 decimals, for UPI links: 120050 -> "1200.50" */
export function paiseToRupees(paise: number): string {
  const abs = Math.abs(Math.round(paise));
  return `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * Parse a rupee input string into positive integer paise.
 * Returns null for bad input, zero or negative values.
 */
export function paiseFromInput(raw: string): number | null {
  const s = raw.trim().replace(/,/g, '').replace(/^₹\s*/, '');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const paise = parseInt(whole, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
  return paise > 0 ? paise : null;
}
