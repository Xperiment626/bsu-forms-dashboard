import type { SignedUrl, StorageAdapter } from '../repository';
import { createDownloadToken } from '@/server/signing';

/**
 * Mock storage.
 *
 * Resolves a blob key to a short-lived signed URL pointing at /api/files/[token],
 * which serves a local placeholder file. The contract this preserves is the one that
 * matters later: the API mints a URL and steps out of the way — it never proxies bytes.
 *
 * Phase 2 replaces this with an adapter that calls
 * `generateBlobSASQueryParameters` (Azure) or `getSignedUrl` (S3) and returns the
 * storage account's own URL. Nothing above this class changes.
 */
export class MockStorageAdapter implements StorageAdapter {
  async getSignedUrl(blobKey: string, ttlSeconds: number): Promise<SignedUrl> {
    const { token, expiresAt } = createDownloadToken(blobKey, ttlSeconds);
    return { url: `/api/files/${encodeURIComponent(token)}`, expiresAt };
  }
}

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/** The placeholder file that stands in for any attachment of this type. */
export function resolvePlaceholder(blobKey: string): {
  filename: string;
  extension: string;
  contentType: string;
} | null {
  const filename = blobKey.split('/').pop();
  if (!filename) return null;
  const extension = filename.split('.').pop()?.toLowerCase();
  if (!extension) return null;
  const contentType = EXTENSION_CONTENT_TYPES[extension];
  if (!contentType) return null;
  return { filename, extension, contentType };
}
