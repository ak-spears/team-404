import { redirect } from 'next/navigation';
import type { ServiceAvailability } from '@crimson-copies/shared';
import { AvailabilityTable } from '../../components/AvailabilityTable';
import { PageBand } from '../../components/PageBand';
import { callOrdersApi } from '../../lib/internal-api';
import { getStaffSession } from '../../lib/session';

// Always read fresh, so a toggle shows on the next load (and after router.refresh()).
export const dynamic = 'force-dynamic';

export default async function AvailabilityPage() {
  const session = await getStaffSession();
  if (!session) redirect('/login?next=/availability');

  const result = await callOrdersApi<ServiceAvailability[]>({
    method: 'GET',
    path: '/api/service-availability',
    role: session.role,
    userId: String(session.userId),
  });

  return (
    <>
      <PageBand
        eyebrow="Storefront"
        title="Service Availability"
        lead={
          <p>
            Mark a service out of stock to stop new orders for it. Customers see the note on the
            catalog and order form.
          </p>
        }
      />
      {result.status === 200 && Array.isArray(result.body) ? (
        <AvailabilityTable items={result.body} />
      ) : (
        <p className="error">Couldn&apos;t load service availability. Refresh to try again.</p>
      )}
    </>
  );
}
