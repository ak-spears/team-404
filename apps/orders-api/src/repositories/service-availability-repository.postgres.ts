import { eq, sql } from 'drizzle-orm';
import {
  toAvailabilityMap,
  SERVICE_TYPES,
  type ServiceAvailability,
  type ServiceType,
} from '@crimson-copies/shared';
import type { Db } from '../db/client.postgres.js';
import { serviceAvailability } from '../db/schema.postgres.js';

export interface ServiceAvailabilityRepository {
  /** Every service type, in SERVICE_TYPES order; services without a row are in stock. */
  list(): Promise<ServiceAvailability[]>;
  /** One service's status (in stock when it has no row). */
  get(serviceType: ServiceType): Promise<ServiceAvailability>;
  upsert(params: {
    serviceType: ServiceType;
    inStock: boolean;
    note: string | null;
    updatedBy: number | null;
  }): Promise<ServiceAvailability>;
}

type Row = typeof serviceAvailability.$inferSelect;

function toDto(row: Row): ServiceAvailability {
  return {
    serviceType: row.serviceType,
    inStock: row.inStock,
    note: row.note,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createServiceAvailabilityRepository(db: Db): ServiceAvailabilityRepository {
  return {
    async list() {
      const rows = await db.select().from(serviceAvailability);
      const map = toAvailabilityMap(rows.map(toDto));
      return SERVICE_TYPES.map((type) => map[type]);
    },

    async get(serviceType) {
      const [row] = await db
        .select()
        .from(serviceAvailability)
        .where(eq(serviceAvailability.serviceType, serviceType))
        .limit(1);
      return row ? toDto(row) : { serviceType, inStock: true, note: null, updatedAt: null };
    },

    async upsert({ serviceType, inStock, note, updatedBy }) {
      const [row] = await db
        .insert(serviceAvailability)
        .values({ serviceType, inStock, note, updatedBy, updatedAt: sql`now()` })
        .onConflictDoUpdate({
          target: serviceAvailability.serviceType,
          set: { inStock, note, updatedBy, updatedAt: sql`now()` },
        })
        .returning();
      return toDto(row!);
    },
  };
}
