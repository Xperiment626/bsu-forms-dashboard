import { formsRepository } from '@/data';
import type { SubmissionFilter, SubmissionStatus } from '@/data/types';
import { handle, intParam, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

const STATUSES: SubmissionStatus[] = ['new', 'read', 'archived'];

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const { id } = await params;
    const session = await requireSession();
    const search = new URL(request.url).searchParams;
    const statusParam = search.get('status');

    const filter: SubmissionFilter = {
      from: search.get('from') ?? undefined,
      to: search.get('to') ?? undefined,
      q: search.get('q') ?? undefined,
      status: STATUSES.includes(statusParam as SubmissionStatus)
        ? (statusParam as SubmissionStatus)
        : undefined,
      limit: intParam(search.get('limit'), 25, { min: 1, max: 200 }),
      offset: intParam(search.get('offset'), 0, { min: 0 }),
    };

    const page = await formsRepository.listSubmissions(
      session.allowedDepartmentIds,
      id,
      filter,
    );
    return json(page);
  });
}
