import { prisma } from '../prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { requireChannelPermission } from './channelsService.js';
import { sendChannelMessage } from './channelMessagesService.js';
import { requireConversationParticipant } from './conversationsService.js';
import { sendMessage } from './messagesService.js';
import { notifyMany } from './notificationsService.js';

export const MAXIMO_PENDIENTES = 20;
const MINUTO_MS = 60 * 1000;
const ANIO_MS = 365 * 24 * 60 * MINUTO_MS;
const LOTE = 100;

const pendiente = { fechaEnvio: null, fechaCancelacion: null };

const recordatorioSelect = {
  id: true, texto: true, fechaAviso: true, fechaCreacion: true,
  canal: { select: { id: true, nombre: true } },
  conversacion: { select: { id: true, idUsuarioA: true, usuarioA: { select: { nombreVisible: true } }, usuarioB: { select: { nombreVisible: true } } } },
};

function toRecordatorio(r, idUsuario) {
  const destino = r.canal
    ? { tipo: 'canal', id: r.canal.id, nombre: r.canal.nombre }
    : r.conversacion
      ? { tipo: 'privado', id: r.conversacion.id, nombre: (r.conversacion.idUsuarioA === idUsuario ? r.conversacion.usuarioB : r.conversacion.usuarioA).nombreVisible }
      : { tipo: 'yo' };
  return { id: r.id, texto: r.texto, cuando: r.fechaAviso, destino, fechaCreacion: r.fechaCreacion };
}

export async function createReminder(idUsuario, { texto, cuando, idCanal, idConversacion }, agente) {
  const fechaAviso = new Date(cuando);
  const ahora = Date.now();
  if (Number.isNaN(fechaAviso.getTime())) throw new AppError(400, 'VALIDATION_ERROR', 'La fecha no es válida');
  if (fechaAviso.getTime() < ahora + MINUTO_MS || fechaAviso.getTime() > ahora + ANIO_MS) {
    throw new AppError(400, 'INVALID_REMINDER_DATE', 'El recordatorio tiene que ser entre 1 minuto y 1 año a partir de ahora');
  }
  if (idCanal && idConversacion) throw new AppError(400, 'VALIDATION_ERROR', 'Elegí un canal o un chat, no los dos');
  if ((idCanal || idConversacion) && !agente.puedeEnviar) throw new AppError(403, 'AGENT_CANNOT_SEND', 'Este agente no tiene permiso para enviar mensajes');
  if (idConversacion && !agente.incluyePrivados) throw new AppError(403, 'AGENT_NO_PRIVATE', 'Este agente no tiene acceso a los chats privados');
  if (idCanal) await requireChannelPermission(idCanal, idUsuario, 'ESCRIBIR');
  if (idConversacion) await requireConversationParticipant(idConversacion, idUsuario);
  const pendientes = await prisma.recordatorio.count({ where: { idUsuario, ...pendiente } });
  if (pendientes >= MAXIMO_PENDIENTES) throw new AppError(409, 'REMINDER_LIMIT', `Podés tener hasta ${MAXIMO_PENDIENTES} recordatorios pendientes`);
  const creado = await prisma.recordatorio.create({
    data: { idUsuario, idTokenAgente: agente.id, texto, fechaAviso, idCanal, idConversacion },
    select: recordatorioSelect,
  });
  return toRecordatorio(creado, idUsuario);
}

export async function listReminders(idUsuario) {
  const items = await prisma.recordatorio.findMany({
    where: { idUsuario, ...pendiente },
    orderBy: [{ fechaAviso: 'asc' }, { id: 'asc' }],
    select: recordatorioSelect,
  });
  return items.map((r) => toRecordatorio(r, idUsuario));
}

export async function cancelReminder(idUsuario, id) {
  const { count } = await prisma.recordatorio.updateMany({ where: { id, idUsuario, ...pendiente }, data: { fechaCancelacion: new Date() } });
  if (!count) throw new AppError(404, 'REMINDER_NOT_FOUND', 'El recordatorio no existe o ya se envió');
}

async function entregar(r) {
  if (r.idCanal) return sendChannelMessage(r.idUsuario, { idCanal: r.idCanal, contenido: r.texto }, undefined, { viaAgente: true });
  if (r.idConversacion) return sendMessage(r.idUsuario, { idConversacion: r.idConversacion, contenido: r.texto }, { viaAgente: true });
  return notifyMany([r.idUsuario], 'recordatorio', r.id, `recordatorio:${r.id}`);
}

export async function revisarRecordatorios(now = new Date()) {
  const vencidos = await prisma.recordatorio.findMany({
    where: { ...pendiente, fechaAviso: { lte: now } },
    orderBy: { fechaAviso: 'asc' },
    take: LOTE,
    select: { id: true, idUsuario: true, texto: true, idCanal: true, idConversacion: true },
  });
  for (const r of vencidos) {
    const { count } = await prisma.recordatorio.updateMany({ where: { id: r.id, ...pendiente }, data: { fechaEnvio: now } });
    if (!count) continue;
    try {
      await entregar(r);
    } catch (error) {
      if (!(error instanceof AppError)) console.error(error);
      await notifyMany([r.idUsuario], 'recordatorio', r.id, `recordatorio:${r.id}`).catch(() => {});
    }
  }
}

export function iniciarRecordatorios(intervaloMs = 30 * 1000) {
  return setInterval(() => revisarRecordatorios().catch((error) => console.error(error)), intervaloMs).unref();
}
