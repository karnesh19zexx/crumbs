import { createHmac, timingSafeEqual } from 'node:crypto';
import { requireSecret } from './session';

/** Invite token = HMAC(INVITE_SECRET, group_id + link_version). */
export function inviteToken(groupId: string, linkVersion: number): string {
  const secret = requireSecret('INVITE_SECRET', 'crumbs-dev-invite-secret');
  return createHmac('sha256', secret).update(`${groupId}:${linkVersion}`).digest('base64url');
}

export function verifyInviteToken(groupId: string, linkVersion: number, token: string): boolean {
  const trimmed = token.trim();
  const expected = Buffer.from(inviteToken(groupId, linkVersion));
  const actual = Buffer.from(trimmed);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
