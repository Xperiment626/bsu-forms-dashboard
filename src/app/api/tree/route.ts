import { formsRepository } from '@/data';
import type { TreeGrouping } from '@/data/types';
import { handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handle(async () => {
    const session = await requireSession();
    const groupBy = new URL(request.url).searchParams.get('groupBy');
    const grouping: TreeGrouping = groupBy === 'path' ? 'path' : 'department';

    const tree = await formsRepository.getTree(session.allowedDepartmentIds, grouping);
    return json({ tree, grouping });
  });
}
