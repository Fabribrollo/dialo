import { z } from 'zod';

export const comparisonBody = z.strictObject({
  mensaje: z.string().trim().min(1).max(300),
  clave: z.string().max(200).optional(),
});
