import { formsRepository } from '@/data';
import { apiError, handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const { id } = await params;
    const session = await requireSession();
    const result = await formsRepository.getForm(session.allowedDepartmentIds, id);
    if (!result) return apiError(404, 'That form could not be found.');
    return json(result);
  });
}
