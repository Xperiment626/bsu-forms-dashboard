import { formsRepository } from '@/data';
import type { FormFilter, FormStatus } from '@/data/types';
import { handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handle(async () => {
    const session = await requireSession();
    const params = new URL(request.url).searchParams;

    const statusParam = params.get('status');
    const filter: FormFilter = {
      departmentId: params.get('departmentId') ?? undefined,
      siteId: params.get('siteId') ?? undefined,
      pathPrefix: params.get('pathPrefix') ?? undefined,
      q: params.get('q') ?? undefined,
      status:
        statusParam === 'active' || statusParam === 'archived'
          ? (statusParam as FormStatus)
          : undefined,
    };

    const forms = await formsRepository.listForms(session.allowedDepartmentIds, filter);
    return json({ forms });
  });
}
