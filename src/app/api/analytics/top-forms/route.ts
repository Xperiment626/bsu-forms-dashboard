import { formsRepository } from '@/data';
import { handle, intParam, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handle(async () => {
    const session = await requireSession();
    const limit = intParam(new URL(request.url).searchParams.get('limit'), 10, {
      min: 1,
      max: 50,
    });
    const forms = await formsRepository.getTopForms(session.allowedDepartmentIds, limit);
    return json({ forms });
  });
}
