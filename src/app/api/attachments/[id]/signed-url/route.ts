import { formsRepository, storageAdapter } from '@/data';
import { apiError, handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Short by design — a link that leaks should stop working quickly. */
const TTL_SECONDS = 300;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const { id } = await params;
    const session = await requireSession();

    // Authorization happens here, against the attachment's owning department.
    const attachment = await formsRepository.getAttachmentBlobKey(
      session.allowedDepartmentIds,
      id,
    );
    if (!attachment) return apiError(404, 'That attachment could not be found.');

    // Then we hand back a URL and step out of the way. The bytes never pass
    // through this route — in phase 2 they come straight from blob storage.
    const signed = await storageAdapter.getSignedUrl(attachment.blobKey, TTL_SECONDS);

    return json({
      url: signed.url,
      expiresAt: signed.expiresAt,
      filename: attachment.filename,
      contentType: attachment.contentType,
    });
  });
}
