import { paiseToRupees } from './money';

/** Build a UPI deep link: upi://pay?pa=<upi_id>&pn=<name>&am=<rupees>&cu=INR&tn=<note> */

export type UpiPayRequest = {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note?: string;
};

export function sanitizeNote(note: string): string {
  return note
    .replace(/[^a-zA-Z0-9 .\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30);
}

export function buildUpiUri({ upiId, payeeName, amountPaise, note }: UpiPayRequest): string {
  const params = new URLSearchParams();
  params.set('pa', upiId);
  params.set('pn', payeeName);
  params.set('am', paiseToRupees(amountPaise));
  params.set('cu', 'INR');
  const tn = sanitizeNote(note ?? '');
  if (tn) params.set('tn', tn);
  return `upi://pay?${params.toString()}`;
}

/** Basic UPI ID shape check: handle@provider */
export function isValidUpiId(value: string): boolean {
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.]{1,40}$/.test(value.trim());
}
