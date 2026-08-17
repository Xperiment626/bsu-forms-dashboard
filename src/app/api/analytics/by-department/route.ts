import { formsRepository } from '@/data';
import { handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handle(async () => {
    const session = await requireSession();
    const departments = await formsRepository.getByDepartment(session.allowedDepartmentIds);
    return json({ departments });
  });
}
