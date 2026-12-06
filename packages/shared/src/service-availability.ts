import { z } from 'zod';
import { SERVICE_TYPES, type ServiceType } from './enums.js';
import { serviceTypeSchema } from './schemas.js';

/** Singular display names, shared by the staff console and orders-api's error messages. */
export const SERVICE_TITLES: Record<ServiceType, string> = {
  department_job: 'Department Job',
  poster: 'Poster',
  resume_portfolio: 'Resume & Portfolio',
  class_assignment: 'Class Assignment',
  personal_printing: 'Personal Printing',
};

export const SERVICE_AVAILABILITY_NOTE_MAX = 120;

/**
 * One service's stock status as orders-api returns it. A service with no stored row is in stock,
 * with a null note and null `updatedAt`.
 */
export const serviceAvailabilitySchema = z.object({
  serviceType: serviceTypeSchema,
  inStock: z.boolean(),
  note: z.string().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type ServiceAvailability = z.infer<typeof serviceAvailabilitySchema>;

/** `GET /api/service-availability` -- always one entry per service type. */
export const serviceAvailabilityListSchema = z.array(serviceAvailabilitySchema);

/** Body of `PUT /api/service-availability/:serviceType` (staff only). Blank note clears it. */
export const serviceAvailabilityUpdateInputSchema = z.object({
  inStock: z.boolean(),
  note: z
    .string()
    .trim()
    .max(SERVICE_AVAILABILITY_NOTE_MAX)
    .nullish()
    .transform((v) => (v ? v : null)),
});
export type ServiceAvailabilityUpdateInput = z.infer<typeof serviceAvailabilityUpdateInputSchema>;

export type ServiceAvailabilityMap = Record<ServiceType, ServiceAvailability>;

/** Keys a list by service type, treating any service missing from it as in stock. */
export function toAvailabilityMap(list: readonly ServiceAvailability[]): ServiceAvailabilityMap {
  const map = Object.fromEntries(
    SERVICE_TYPES.map((serviceType) => [
      serviceType,
      { serviceType, inStock: true, note: null, updatedAt: null },
    ]),
  ) as ServiceAvailabilityMap;
  for (const entry of list) map[entry.serviceType] = entry;
  return map;
}
