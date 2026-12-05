import { redirect } from 'next/navigation';
import { summarizeTimeEntries, type TimeClockResponse } from '@crimson-copies/shared';
import { PageBand } from '../../components/PageBand';
import { TimeClock } from '../../components/TimeClock';
import { callOrdersApi } from '../../lib/internal-api';
import { getStaffSession } from '../../lib/session';

export const dynamic = 'force-dynamic';

export default async function TimeClockPage() {
  const session = await getStaffSession();
  if (!session) redirect('/login?next=/time-clock');

  const result = await callOrdersApi<TimeClockResponse>({
    method: 'GET',
    path: '/api/time-clock',
    role: session.role,
    userId: String(session.userId),
  });

  if (result.status !== 200) {
    return (
      <>
        <PageBand eyebrow="Your hours" title="Time Clock" />
        <p className="error">Couldn&apos;t load your hours right now. Refresh to try again.</p>
      </>
    );
  }

  const summary = summarizeTimeEntries(result.body.entries, new Date(result.body.now));

  return (
    <>
      <PageBand
        eyebrow="Your hours"
        title="Time Clock"
        lead={<p>Weeks run Saturday through Friday. Totals start fresh every Saturday.</p>}
      />
      <TimeClock summary={summary} serverNow={result.body.now} />
    </>
  );
}
