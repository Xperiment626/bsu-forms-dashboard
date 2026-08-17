import { handle, json } from '@/server/http';
import { requireSession } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handle(async () => {
    const session = await requireSession();
    return json({
      user: {
        id: session.userId,
        name: session.userName,
        email: session.userEmail,
      },
      organizationId: session.organizationId,
      scope: session.allowedDepartmentIds,
      dataMode: 'mock' as const,
    });
  });
}
