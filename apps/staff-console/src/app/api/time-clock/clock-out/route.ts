import { NextResponse } from 'next/server';
import { callOrdersApi } from '../../../../lib/internal-api';
import { getStaffSession } from '../../../../lib/session';

/**
 * BFF for `POST /api/time-clock/clock-out`. Re-checks the staff session itself (this route is
 * reachable without the page) and sends only the session's own user id -- the browser never
 * names a user or a time; orders-api stamps the shift with the database clock.
 */
export async function POST(): Promise<NextResponse> {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const result = await callOrdersApi({
    method: 'POST',
    path: '/api/time-clock/clock-out',
    role: session.role,
    userId: String(session.userId),
  });
  return NextResponse.json(result.body ?? {}, { status: result.status });
}
