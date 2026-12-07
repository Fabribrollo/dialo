import { z } from 'zod';

export const createAgentTokenSchema = z.strictObject({
  nombre: z.string().trim().min(1).max(40),
  permiso: z.enum(['leer', 'enviar']).default('leer'),
  privados: z.boolean().default(false),
  dias: z.union([z.literal(7), z.literal(30), z.literal(90), z.null()]).default(30),
});

export const agentTokenParamsSchema = z.strictObject({
  id: z.coerce.number().int().positive().max(2_147_483_647),
});
