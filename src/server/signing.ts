import { createHmac, timingSafeEqual } from 'crypto';

/**
 * HMAC-signed, expiring download tokens.
 *
 * This exists so the POC's attachment flow has the same shape as production:
 * the API authorizes a request and hands back a URL that stops working on its own,
 * rather than exposing a permanent path to a file. In phase 2 the equivalent is an
 * Azure SAS token or an S3 presigned URL, and this module goes away.
 */

const SECRET =
  process.env.MOCK_SIGNING_SECRET ?? 'poc-only-development-secret-do-not-use-in-production';

interface TokenPayload {
  /** blob key */
  k: string;
  /** expiry, epoch ms */
  e: number;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromB64url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded + '='.repeat((4 - (padded.length % 4)) % 4), 'base64');
}

function sign(payload: string): string {
  return b64url(createHmac('sha256', SECRET).update(payload).digest());
}

export function createDownloadToken(
  blobKey: string,
  ttlSeconds: number,
): { token: string; expiresAt: string } {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  const payload: TokenPayload = { k: blobKey, e: expiresAt };
  const encoded = b64url(JSON.stringify(payload));
  return {
    token: `${encoded}.${sign(encoded)}`,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export type TokenVerification =
  | { ok: true; blobKey: string }
  | { ok: false; reason: 'malformed' | 'bad-signature' | 'expired' };

export function verifyDownloadToken(token: string): TokenVerification {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'malformed' };

  const [encoded, signature] = parts;
  const expected = sign(encoded);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: 'bad-signature' };
  }

  let payload: TokenPayload;
  try {
    payload = JSON.parse(fromB64url(encoded).toString('utf8')) as TokenPayload;
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  if (typeof payload.k !== 'string' || typeof payload.e !== 'number') {
    return { ok: false, reason: 'malformed' };
  }
  if (Date.now() > payload.e) return { ok: false, reason: 'expired' };

  return { ok: true, blobKey: payload.k };
}
