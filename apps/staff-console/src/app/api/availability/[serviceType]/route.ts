import { NextResponse } from 'next/server';
import { callOrdersApi } from '../../../../lib/internal-api';
import { getStaffSession } from '../../../../lib/session';

/**
 * BFF for `PUT /api/service-availability/:serviceType`. Re-checks the staff session itself and
 * sends the session's own user id as the editor; orders-api validates the body and service type.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ serviceType: string }> },
): Promise<NextResponse> {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { serviceType } = await params;
  const body: unknown = await request.json().catch(() => undefined);
  const result = await callOrdersApi({
    method: 'PUT',
    path: `/api/service-availability/${encodeURIComponent(serviceType)}`,
    role: session.role,
    userId: String(session.userId),
    body: body ?? {},
  });
  return NextResponse.json(result.body ?? {}, { status: result.status });
}
