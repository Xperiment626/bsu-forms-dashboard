import { formsRepository } from '@/data';
import { handle, intParam, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handle(async () => {
    const session = await requireSession();
    const days = intParam(new URL(request.url).searchParams.get('days'), 90, {
      min: 7,
      max: 365,
    });
    const points = await formsRepository.getTimeseries(session.allowedDepartmentIds, days);
    return json({ days, points });
  });
}
