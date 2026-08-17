import { formsRepository } from '@/data';
import { handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

/**
 * Global search deliberately ignores the browse tree: the hierarchy is for
 * orientation, search is how anyone actually finds a specific thing.
 */
export async function GET(request: Request) {
  return handle(async () => {
    const session = await requireSession();
    const q = new URL(request.url).searchParams.get('q') ?? '';
    const results = await formsRepository.search(session.allowedDepartmentIds, q);
    return json(results);
  });
}
