import {
  serviceAvailabilityListSchema,
  toAvailabilityMap,
  type ServiceAvailabilityMap,
} from '@crimson-copies/shared';
import { callOrdersApi } from './internal-api';

/**
 * Server-only. Current stock per service. Callers' pages are `force-dynamic`, so this is read
 * fresh on every request. Fails open (everything in stock) so an orders-api hiccup can't blank
 * the catalog -- orders-api still refuses out-of-stock orders at creation time.
 */
export async function getServiceAvailability(): Promise<ServiceAvailabilityMap> {
  try {
    const result = await callOrdersApi({ method: 'GET', path: '/api/service-availability' });
    const parsed = serviceAvailabilityListSchema.safeParse(result.body);
    if (result.status === 200 && parsed.success) return toAvailabilityMap(parsed.data);
    console.error('service availability: unexpected response', { status: result.status });
  } catch (err) {
    console.error('service availability: request failed', err);
  }
  return toAvailabilityMap([]);
}
