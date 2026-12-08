import { prisma } from '../prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { MEETING_PERMISSION } from '../utils/permissionCatalog.js';
import { communityPermissions, requireCommunityPermission } from './communityPermissionsService.js';
import { notifyMany } from './notificationsService.js';
import { moderateMeetingText } from './communityModerationService.js';
import { emitToCommunity } from '../sockets/emitter.js';
import { env } from '../config/env.js';
import { sendMeetingEmails } from '../utils/mailer.js';

export const MEETING_EVENTS = { CHANGED: 'community:meetings-changed', SETTINGS: 'community:meetings-settings' };
const ADMINS = ['ADMIN', 'PROPIETARIO'];
const MAX_LIST = 50;
// Una reunion en curso sigue en la lista hasta que termina; 8 h cubre la duracion maxima.
const MAX_DURATION_MS = 8 * 60 * 60 * 1000;

const meetingSelect = {
  id: true, idComunidad: true, idCreador: true, titulo: true, descripcion: true, fechaInicio: true,
  duracionMinutos: true, recordatorioMinutos: true, paraTodos: true, rolesBase: true, fechaCancelacion: true,
  canal: { select: { id: true, nombre: true } },
  creador: { select: { id: true, nombreVisible: true, fotoUrl: true, colorAvatar: true } },
  roles: { select: { rol: { select: { id: true, nombre: true } } } },
  asistencias: { select: { idUsuario: true, asiste: true } },
};

const endOf = (m) => new Date(m.fechaInicio.getTime() + m.duracionMinutos * 60000);

async function membership(idComunidad, idUsuario, db = prisma) {
  const member = await db.membresia.findUnique({
    where: { idComunidad_idUsuario: { idComunidad, idUsuario } },
    select: { rol: true, rolesPersonalizados: { select: { idRol: true, rol: { select: { permisos: true } } } } },
  });
  if (!member) throw new AppError(404, 'COMMUNITY_NOT_FOUND', 'La comunidad no existe');
  // Gestionar reuniones (rol personalizado) deja editar y cancelar las de cualquiera, como administracion.
  const gestiona = ADMINS.includes(member.rol) || member.rolesPersonalizados.some((r) => r.rol.permisos.includes(MEETING_PERMISSION));
  return { rol: member.rol, roles: member.rolesPersonalizados.map((r) => r.idRol), gestiona };
}

// Admins y quien la creo siempre la ven; el resto segun la audiencia elegida.
function invited(meeting, idUsuario, { rol, roles }) {
  if (ADMINS.includes(rol) || meeting.idCreador === idUsuario || meeting.paraTodos) return true;
  if (meeting.rolesBase.includes(rol)) return true;
  return meeting.roles.some((r) => roles.includes(r.rol?.id ?? r.idRol));
}

async function audience(db, meeting) {
  const members = await db.membresia.findMany({
    where: { idComunidad: meeting.idComunidad },
    select: { idUsuario: true, rol: true, rolesPersonalizados: { select: { idRol: true } } },
  });
  return members.filter((m) => invited(meeting, m.idUsuario, { rol: m.rol, roles: m.rolesPersonalizados.map((r) => r.idRol) })).map((m) => m.idUsuario);
}

function toMeeting(m, idUsuario, member, now = new Date()) {
  const mia = m.asistencias.find((a) => a.idUsuario === idUsuario);
  return {
    id: m.id, idComunidad: m.idComunidad, titulo: m.titulo, descripcion: m.descripcion,
    fechaInicio: m.fechaInicio, fechaFin: endOf(m), duracionMinutos: m.duracionMinutos,
    recordatorioMinutos: m.recordatorioMinutos, canal: m.canal, creador: m.creador,
    audiencia: { todos: m.paraTodos, roles: m.rolesBase, rolesPersonalizados: m.roles.map((r) => r.rol) },
    asistentes: m.asistencias.filter((a) => a.asiste).length,
    miAsistencia: mia ? mia.asiste : null,
    enCurso: m.fechaInicio <= now && endOf(m) > now,
    puedoEditar: member.gestiona || m.idCreador === idUsuario,
  };
}

async function checkReferences(db, idComunidad, { idCanal, audiencia }) {
  if (idCanal) {
    const canal = await db.canal.findFirst({ where: { id: idCanal, idComunidad }, select: { tipo: true } });
    if (!canal) throw new AppError(404, 'CHANNEL_NOT_FOUND', 'El canal no existe en esta comunidad');
    if (canal.tipo !== 'VOZ') throw new AppError(400, 'NOT_A_CALL_CHANNEL', 'La reunion tiene que ser en un canal de voz');
  }
  const ids = [...new Set(audiencia?.rolesPersonalizados ?? [])];
  if (ids.length && await db.rolPersonalizado.count({ where: { idComunidad, id: { in: ids } } }) !== ids.length) {
    throw new AppError(404, 'ROLE_NOT_FOUND', 'Alguno de los roles no existe en esta comunidad');
  }
  return ids;
}

function checkDate(fechaInicio, now = new Date()) {
  if (fechaInicio.getTime() < now.getTime() + 60000) throw new AppError(400, 'MEETING_IN_PAST', 'Elegí una fecha y hora que todavia no haya pasado');
  if (fechaInicio.getTime() > now.getTime() + 366 * 24 * 3600000) throw new AppError(400, 'MEETING_TOO_FAR', 'La reunion puede agendarse hasta con un año de anticipacion');
}

async function findMeeting(db, idComunidad, idReunion) {
  const meeting = await db.reunionComunidad.findFirst({ where: { id: idReunion, idComunidad }, select: meetingSelect });
  if (!meeting || meeting.fechaCancelacion) throw new AppError(404, 'MEETING_NOT_FOUND', 'La reunion no existe');
  return meeting;
}

function publish(idComunidad, users, idReunion, evento, distincion) {
  emitToCommunity(idComunidad, MEETING_EVENTS.CHANGED, { idComunidad, idReunion });
  if (users.length) return notifyMany(users, 'reunion', idReunion, `reunion:${idReunion}:${evento}`, distincion);
}

// Correo solo para quien lo activo en sus preferencias; nunca frena la respuesta.
async function mailMeeting(meeting, users, evento) {
  if (!users.length) return;
  const [destinatarios, comunidad] = await Promise.all([
    prisma.usuario.findMany({ where: { id: { in: users }, preferencias: { path: ['reunionesPorCorreo'], equals: true } }, select: { correo: true, nombreVisible: true } }),
    prisma.comunidad.findUnique({ where: { id: meeting.idComunidad }, select: { nombre: true } }),
  ]);
  if (!destinatarios.length) return;
  const link = `${env.clientUrl}/comunidades/${meeting.idComunidad}${meeting.canal ? `/canales/${meeting.canal.id}` : ''}`;
  await sendMeetingEmails(destinatarios.map((d) => ({ correo: d.correo, nombre: d.nombreVisible })), { evento, comunidad: comunidad?.nombre ?? 'Dialo', reunion: meeting, link });
}
const correo = (meeting, users, evento) => { mailMeeting(meeting, users, evento).catch((e) => console.error('[reuniones] No se pudo mandar el correo:', e.message)); };

export async function listMeetings(idComunidad, idUsuario, now = new Date()) {
  const member = await membership(idComunidad, idUsuario);
  const { permisos } = await communityPermissions(idComunidad, idUsuario);
  const rows = await prisma.reunionComunidad.findMany({
    where: { idComunidad, fechaCancelacion: null, fechaInicio: { gt: new Date(now.getTime() - MAX_DURATION_MS) } },
    orderBy: { fechaInicio: 'asc' }, select: meetingSelect,
  });
  const items = rows.filter((m) => endOf(m) > now && invited(m, idUsuario, member)).slice(0, MAX_LIST);
  return { items: items.map((m) => toMeeting(m, idUsuario, member, now)), puedoAgendar: permisos.includes(MEETING_PERMISSION) };
}

export async function createMeeting(idComunidad, idUsuario, data) {
  checkDate(data.fechaInicio);
  // Primero el permiso (barato) y despues la moderacion con IA, fuera de la transaccion.
  await requireCommunityPermission(idComunidad, idUsuario, MEETING_PERMISSION);
  await moderateMeetingText(idComunidad, data, idUsuario);
  const { meeting, users, member } = await prisma.$transaction(async (tx) => {
    await requireCommunityPermission(idComunidad, idUsuario, MEETING_PERMISSION, tx);
    const roles = await checkReferences(tx, idComunidad, data);
    const created = await tx.reunionComunidad.create({
      data: {
        idComunidad, idCreador: idUsuario, idCanal: data.idCanal ?? null,
        titulo: data.titulo, descripcion: data.descripcion || null, fechaInicio: data.fechaInicio,
        duracionMinutos: data.duracionMinutos, recordatorioMinutos: data.recordatorioMinutos,
        paraTodos: data.audiencia.todos, rolesBase: data.audiencia.todos ? [] : data.audiencia.roles,
        roles: data.audiencia.todos ? undefined : { create: roles.map((idRol) => ({ idRol })) },
      },
      select: meetingSelect,
    });
    return { meeting: created, users: await audience(tx, created), member: await membership(idComunidad, idUsuario, tx) };
  });
  await publish(idComunidad, users.filter((u) => u !== idUsuario), meeting.id, 'nueva', 'nueva');
  correo(meeting, users.filter((u) => u !== idUsuario), 'nueva');
  return toMeeting(meeting, idUsuario, member);
}

export async function updateMeeting(idComunidad, idReunion, idUsuario, data) {
  if (data.fechaInicio) checkDate(data.fechaInicio);
  if (data.titulo !== undefined || data.descripcion !== undefined) {
    const member = await membership(idComunidad, idUsuario);
    const actual = await findMeeting(prisma, idComunidad, idReunion);
    if (!member.gestiona && actual.idCreador !== idUsuario) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo quien la agendo o quien gestiona reuniones pueden editarla');
    await moderateMeetingText(idComunidad, { titulo: data.titulo ?? actual.titulo, descripcion: data.descripcion !== undefined ? data.descripcion : actual.descripcion }, idUsuario);
  }
  const { meeting, users, member, avisar, quitados } = await prisma.$transaction(async (tx) => {
    const member = await membership(idComunidad, idUsuario, tx);
    const actual = await findMeeting(tx, idComunidad, idReunion);
    if (!member.gestiona) {
      if (actual.idCreador !== idUsuario) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo quien la agendo o administracion pueden editarla');
      await requireCommunityPermission(idComunidad, idUsuario, MEETING_PERMISSION, tx);
    }
    if (endOf(actual) <= new Date()) throw new AppError(409, 'MEETING_FINISHED', 'La reunion ya termino');
    const roles = await checkReferences(tx, idComunidad, data);
    const before = await audience(tx, actual);
    const cambiaHora = data.fechaInicio && data.fechaInicio.getTime() !== actual.fechaInicio.getTime();
    const update = {
      ...(data.titulo !== undefined && { titulo: data.titulo }),
      ...(data.descripcion !== undefined && { descripcion: data.descripcion || null }),
      ...(data.fechaInicio && { fechaInicio: data.fechaInicio }),
      ...(data.duracionMinutos !== undefined && { duracionMinutos: data.duracionMinutos }),
      ...(data.recordatorioMinutos !== undefined && { recordatorioMinutos: data.recordatorioMinutos }),
      ...(data.idCanal !== undefined && { idCanal: data.idCanal }),
      // Si cambia la hora o el aviso previo, los avisos automaticos se vuelven a mandar.
      ...((cambiaHora || data.recordatorioMinutos !== undefined) && { recordatorioEnviado: false }),
      ...(cambiaHora && { correoDiaAntes: false }),
      ...(cambiaHora && { inicioAvisado: false }),
    };
    if (data.audiencia) {
      Object.assign(update, { paraTodos: data.audiencia.todos, rolesBase: data.audiencia.todos ? [] : data.audiencia.roles });
      await tx.reunionRol.deleteMany({ where: { idReunion } });
      if (!data.audiencia.todos && roles.length) await tx.reunionRol.createMany({ data: roles.map((idRol) => ({ idReunion, idComunidad, idRol })) });
    }
    const meeting = await tx.reunionComunidad.update({ where: { id: idReunion }, data: update, select: meetingSelect });
    const after = await audience(tx, meeting);
    const importante = cambiaHora || (data.titulo !== undefined && data.titulo !== actual.titulo) || (data.idCanal !== undefined && data.idCanal !== (actual.canal?.id ?? null));
    const nuevos = after.filter((u) => !before.includes(u));
    return { meeting, member, users: importante ? after.filter((u) => !nuevos.includes(u)) : [], avisar: nuevos, quitados: before.filter((u) => !after.includes(u)) };
  });
  const otros = (list) => list.filter((u) => u !== idUsuario);
  await publish(idComunidad, otros(users), idReunion, `cambio:${Date.now()}`, 'cambio');
  if (otros(avisar).length) await notifyMany(otros(avisar), 'reunion', idReunion, `reunion:${idReunion}:nueva`, 'nueva');
  if (otros(quitados).length) await notifyMany(otros(quitados), 'reunion', idReunion, `reunion:${idReunion}:cancelada`, 'cancelada');
  correo(meeting, otros(users), 'cambio'); correo(meeting, otros(avisar), 'nueva'); correo(meeting, otros(quitados), 'cancelada');
  return toMeeting(meeting, idUsuario, member);
}

export async function cancelMeeting(idComunidad, idReunion, idUsuario) {
  const { users, actual } = await prisma.$transaction(async (tx) => {
    const member = await membership(idComunidad, idUsuario, tx);
    const actual = await findMeeting(tx, idComunidad, idReunion);
    if (!member.gestiona && actual.idCreador !== idUsuario) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo quien la agendo o quien gestiona reuniones pueden cancelarla');
    if (endOf(actual) <= new Date()) throw new AppError(409, 'MEETING_FINISHED', 'La reunion ya termino');
    await tx.reunionComunidad.update({ where: { id: idReunion }, data: { fechaCancelacion: new Date() } });
    return { users: await audience(tx, actual), actual };
  });
  await publish(idComunidad, users.filter((u) => u !== idUsuario), idReunion, 'cancelada', 'cancelada');
  correo(actual, users.filter((u) => u !== idUsuario), 'cancelada');
}

export async function setAttendance(idComunidad, idReunion, idUsuario, asiste) {
  const member = await membership(idComunidad, idUsuario);
  const meeting = await findMeeting(prisma, idComunidad, idReunion);
  if (!invited(meeting, idUsuario, member)) throw new AppError(404, 'MEETING_NOT_FOUND', 'La reunion no existe');
  if (endOf(meeting) <= new Date()) throw new AppError(409, 'MEETING_FINISHED', 'La reunion ya termino');
  await prisma.asistenciaReunion.upsert({
    where: { idReunion_idUsuario: { idReunion, idUsuario } },
    create: { idReunion, idUsuario, asiste }, update: { asiste, fecha: new Date() },
  });
  emitToCommunity(idComunidad, MEETING_EVENTS.CHANGED, { idComunidad, idReunion });
  return toMeeting(await findMeeting(prisma, idComunidad, idReunion), idUsuario, member);
}

export async function getMeetingSettings(idComunidad, idUsuario) {
  await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION');
  const comunidad = await prisma.comunidad.findUnique({
    where: { id: idComunidad },
    select: {
      agendaRoles: true, agendaRolesPersonalizados: { select: { idRol: true } },
      rolesPersonalizados: { orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } },
    },
  });
  return {
    roles: comunidad.agendaRoles,
    rolesPersonalizados: comunidad.agendaRolesPersonalizados.map((r) => r.idRol),
    disponibles: comunidad.rolesPersonalizados,
  };
}

export async function replaceMeetingSettings(idComunidad, idUsuario, { roles, rolesPersonalizados }) {
  await prisma.$transaction(async (tx) => {
    await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION', tx);
    const ids = await checkReferences(tx, idComunidad, { audiencia: { rolesPersonalizados } });
    await tx.comunidad.update({ where: { id: idComunidad }, data: { agendaRoles: [...new Set(roles)] } });
    await tx.agendaRolPersonalizado.deleteMany({ where: { idComunidad } });
    if (ids.length) await tx.agendaRolPersonalizado.createMany({ data: ids.map((idRol) => ({ idRol, idComunidad })) });
  });
  emitToCommunity(idComunidad, MEETING_EVENTS.SETTINGS, { idComunidad });
  return getMeetingSettings(idComunidad, idUsuario);
}

// Reclama cada aviso con un update condicional: con varias instancias se manda una sola vez.
async function claim(id, field) {
  const { count } = await prisma.reunionComunidad.updateMany({ where: { id, [field]: false, fechaCancelacion: null }, data: { [field]: true } });
  return count === 1;
}

export async function revisarAgenda(now = new Date()) {
  const pending = await prisma.reunionComunidad.findMany({
    where: {
      fechaCancelacion: null,
      fechaInicio: { lte: new Date(now.getTime() + 24 * 3600000), gt: new Date(now.getTime() - 10 * 60000) },
      OR: [{ recordatorioEnviado: false, recordatorioMinutos: { gt: 0 } }, { inicioAvisado: false }, { correoDiaAntes: false }],
    },
    select: { ...meetingSelect, recordatorioEnviado: true, inicioAvisado: true, correoDiaAntes: true },
  });
  for (const m of pending) {
    const inicio = m.fechaInicio.getTime();
    // Correo del dia antes: solo si se agendo con mas de un dia de anticipacion (si no, ya llego la invitacion).
    if (!m.correoDiaAntes && inicio > now.getTime() && await claim(m.id, 'correoDiaAntes') && inicio - now.getTime() >= 23 * 3600000) {
      const no = new Set(m.asistencias.filter((a) => !a.asiste).map((a) => a.idUsuario));
      correo(m, (await audience(prisma, m)).filter((u) => !no.has(u)), 'diaAntes');
    }
    let evento = null;
    if (!m.inicioAvisado && inicio <= now.getTime()) {
      if (await claim(m.id, 'inicioAvisado')) evento = 'inicio';
      await prisma.reunionComunidad.updateMany({ where: { id: m.id }, data: { recordatorioEnviado: true } });
    } else if (!m.recordatorioEnviado && m.recordatorioMinutos > 0 && inicio - m.recordatorioMinutos * 60000 <= now.getTime()) {
      if (await claim(m.id, 'recordatorioEnviado')) evento = 'recordatorio';
    }
    if (!evento) continue;
    const users = await audience(prisma, m);
    // Quien ya dijo que no va no recibe recordatorios.
    const no = new Set(m.asistencias.filter((a) => !a.asiste).map((a) => a.idUsuario));
    await publish(m.idComunidad, users.filter((u) => !no.has(u)), m.id, `${evento}:${inicio}`, evento);
  }
}

export function iniciarAgenda(intervaloMs = 30 * 1000) {
  return setInterval(() => revisarAgenda().catch((error) => console.error(error)), intervaloMs).unref();
}
