import { formsRepository } from '@/data';
import type { SubmissionStatus } from '@/data/types';
import { apiError, handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

const STATUSES: SubmissionStatus[] = ['new', 'read', 'archived'];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const { id } = await params;
    const session = await requireSession();
    const detail = await formsRepository.getSubmission(session.allowedDepartmentIds, id);
    if (!detail) return apiError(404, 'That submission could not be found.');
    return json(detail);
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const { id } = await params;
    const session = await requireSession();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError(400, 'Request body must be valid JSON.');
    }

    const status = (body as { status?: unknown })?.status;
    if (typeof status !== 'string' || !STATUSES.includes(status as SubmissionStatus)) {
      return apiError(400, `status must be one of: ${STATUSES.join(', ')}.`);
    }

    await formsRepository.updateSubmissionStatus(
      session.allowedDepartmentIds,
      id,
      status as SubmissionStatus,
    );

    return json({ id, status });
  });
}
