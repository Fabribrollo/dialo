import { z } from 'zod';
import { communityIdParamsSchema } from './communitiesValidation.js';

const MAX_ID = 2147483647;
const id = z.number().int().positive().max(MAX_ID);
export const DURACIONES = [15, 30, 45, 60, 90, 120, 180, 240];
export const RECORDATORIOS = [0, 5, 10, 15, 30, 60, 1440];
const baseRoles = z.array(z.enum(['MODERADOR', 'INTEGRANTE'])).max(2);

const audiencia = z.strictObject({
  todos: z.boolean(),
  roles: baseRoles.default([]),
  rolesPersonalizados: z.array(id).max(50).default([]),
}).refine((a) => a.todos || a.roles.length || a.rolesPersonalizados.length, { message: 'Elegí al menos un rol', path: ['roles'] });

const fields = {
  titulo: z.string().trim().min(1).max(80),
  descripcion: z.string().trim().max(500).nullable(),
  fechaInicio: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  duracionMinutos: z.number().int().refine((n) => DURACIONES.includes(n), 'Duracion invalida'),
  recordatorioMinutos: z.number().int().refine((n) => RECORDATORIOS.includes(n), 'Recordatorio invalido'),
  idCanal: id.nullable(),
  audiencia,
};

export const createMeetingSchema = z.strictObject({
  ...fields,
  descripcion: fields.descripcion.optional(),
  duracionMinutos: fields.duracionMinutos.default(60),
  recordatorioMinutos: fields.recordatorioMinutos.default(15),
  idCanal: fields.idCanal.optional(),
  audiencia: audiencia.default({ todos: true, roles: [], rolesPersonalizados: [] }),
});

export const updateMeetingSchema = z.strictObject(fields).partial()
  .refine((body) => Object.keys(body).length > 0, 'Mandá al menos un cambio');

export const meetingParamsSchema = communityIdParamsSchema.extend({
  idReunion: z.coerce.number().int().positive().max(MAX_ID),
});

export const attendanceSchema = z.strictObject({ asiste: z.boolean() });

export const meetingSettingsSchema = z.strictObject({
  roles: baseRoles,
  rolesPersonalizados: z.array(id).max(50),
});
