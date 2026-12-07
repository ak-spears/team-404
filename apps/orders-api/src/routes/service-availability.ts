import type { FastifyInstance } from 'fastify';
import {
  serviceAvailabilityUpdateInputSchema,
  serviceTypeSchema,
  type ServiceAvailability,
} from '@crimson-copies/shared';
import type { Config } from '../config.js';
import { createRequireInternalKey } from '../plugins/internal-auth.js';
import type { ServiceAvailabilityRepository } from '../repositories/service-availability-repository.postgres.js';

export interface ServiceAvailabilityRoutesOptions {
  repository: ServiceAvailabilityRepository;
  config: Config;
}

export function registerServiceAvailabilityRoutes(
  app: FastifyInstance,
  options: ServiceAvailabilityRoutesOptions,
): void {
  const requireInternalKey = createRequireInternalKey(options.config.INTERNAL_API_KEY);
  const { repository } = options;

  // Any caller holding the internal key, with or without a user: the storefront's public
  // catalog shows stock to signed-out visitors too.
  app.get('/api/service-availability', { preHandler: requireInternalKey }, async (_request, reply) => {
    const body: ServiceAvailability[] = await repository.list();
    return reply.code(200).send(body);
  });

  // staff-console BFF only. The editor is always the user the BFF put in X-User-Id.
  app.put<{ Params: { serviceType: string } }>(
    '/api/service-availability/:serviceType',
    { preHandler: requireInternalKey },
    async (request, reply) => {
      const { role, id } = request.internalUser;
      if (role !== 'staff' && role !== 'admin') {
        return reply.code(403).send({ error: 'forbidden' });
      }

      const serviceType = serviceTypeSchema.safeParse(request.params.serviceType);
      if (!serviceType.success) {
        return reply.code(404).send({ error: 'unknown_service_type' });
      }

      const parsed = serviceAvailabilityUpdateInputSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'validation_failed', issues: parsed.error.issues });
      }

      const userId = Number(id);
      const updated = await repository.upsert({
        serviceType: serviceType.data,
        inStock: parsed.data.inStock,
        note: parsed.data.note,
        updatedBy: Number.isInteger(userId) && userId > 0 ? userId : null,
      });
      console.log('service availability updated', {
        serviceType: updated.serviceType,
        inStock: updated.inStock,
        userId: id,
      });
      return reply.code(200).send(updated);
    },
  );
}
