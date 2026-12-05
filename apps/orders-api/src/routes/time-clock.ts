import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { TimeClockResponse } from '@crimson-copies/shared';
import type { Config } from '../config.js';
import { createRequireInternalKey } from '../plugins/internal-auth.js';
import type { TimeEntriesRepository } from '../repositories/time-entries-repository.postgres.js';

export interface TimeClockRoutesOptions {
  repository: TimeEntriesRepository;
  config: Config;
}

/**
 * Staff-only. The staff member is always the one the staff-console BFF put in X-User-Id after
 * verifying their session -- there is no way to name a different user, so each person only ever
 * reads or changes their own shifts.
 */
function staffUserId(request: FastifyRequest, reply: FastifyReply): number | undefined {
  const { role, id } = request.internalUser;
  const userId = Number(id);
  if (role !== 'staff' || !Number.isInteger(userId) || userId <= 0) {
    void reply.code(403).send({ error: 'forbidden' });
    return undefined;
  }
  return userId;
}

export function registerTimeClockRoutes(app: FastifyInstance, options: TimeClockRoutesOptions): void {
  const requireInternalKey = createRequireInternalKey(options.config.INTERNAL_API_KEY);
  const { repository } = options;

  app.get('/api/time-clock', { preHandler: requireInternalKey }, async (request, reply) => {
    const userId = staffUserId(request, reply);
    if (userId === undefined) return reply;
    const { now, entries } = await repository.listRecent(userId);
    const body: TimeClockResponse = { now: now.toISOString(), entries };
    return reply.code(200).send(body);
  });

  app.post('/api/time-clock/clock-in', { preHandler: requireInternalKey }, async (request, reply) => {
    const userId = staffUserId(request, reply);
    if (userId === undefined) return reply;
    const result = await repository.clockIn(userId);
    if (!result.ok) {
      return reply
        .code(409)
        .send({ error: result.error, message: 'You are already clocked in. Clock out first.' });
    }
    console.log('clocked in', { userId, entryId: result.entry.id });
    return reply.code(201).send(result.entry);
  });

  app.post('/api/time-clock/clock-out', { preHandler: requireInternalKey }, async (request, reply) => {
    const userId = staffUserId(request, reply);
    if (userId === undefined) return reply;
    const result = await repository.clockOut(userId);
    if (!result.ok) {
      return reply
        .code(409)
        .send({ error: result.error, message: 'You are not clocked in, so there is nothing to clock out of.' });
    }
    console.log('clocked out', { userId, entryId: result.entry.id });
    return reply.code(200).send(result.entry);
  });
}
