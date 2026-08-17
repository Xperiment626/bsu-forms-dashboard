import { readFile } from 'fs/promises';
import path from 'path';

import { resolvePlaceholder } from '@/data/mock/storage';
import { apiError, handle } from '@/server/http';
import { verifyDownloadToken } from '@/server/signing';

export const dynamic = 'force-dynamic';

/**
 * Stands in for blob storage itself.
 *
 * Note what is NOT here: any session check. The token IS the authorization — it was
 * minted by /api/attachments/[id]/signed-url only after that route verified the
 * caller could see the attachment. That is the same property a SAS URL has, and it
 * is why this route can be replaced by an Azure storage URL without changing the UI.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  return handle(async () => {
    const { token } = await params;
    const verification = verifyDownloadToken(decodeURIComponent(token));

    if (!verification.ok) {
      if (verification.reason === 'expired') {
        return apiError(410, 'This download link has expired. Request the file again.');
      }
      return apiError(403, 'This download link is not valid.');
    }

    const placeholder = resolvePlaceholder(verification.blobKey);
    if (!placeholder) return apiError(404, 'That file could not be found.');

    const filePath = path.join(
      process.cwd(),
      'public',
      'mock-files',
      `sample.${placeholder.extension}`,
    );

    let bytes: Buffer;
    try {
      bytes = await readFile(filePath);
    } catch {
      return apiError(
        404,
        'Placeholder file is missing. Run `npm run mock:files` to regenerate it.',
      );
    }

    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': placeholder.contentType,
        'Content-Disposition': `attachment; filename="${placeholder.filename}"`,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'private, no-store',
      },
    });
  });
}
