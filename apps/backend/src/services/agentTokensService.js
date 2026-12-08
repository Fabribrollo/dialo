import { prisma } from '../prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { generateToken, hashToken } from '../utils/tokens.js';

export const PREFIJO_TOKEN = 'dialo_';
export const DIAS_SIN_USO = 60;
export const MAXIMO_ACTIVOS = 10;
const DIA_MS = 24 * 60 * 60 * 1000;
const INTERVALO_ULTIMO_USO_MS = 60 * 1000;

const tokenSelect = {
  id: true, nombre: true, puedeEnviar: true, incluyePrivados: true, fechaCreacion: true,
  fechaExpiracion: true, fechaUltimoUso: true, fechaRevocacion: true,
};

export function tokenVigente(ahora = new Date()) {
  const limiteUso = new Date(ahora.getTime() - DIAS_SIN_USO * DIA_MS);
  return {
    fechaRevocacion: null,
    OR: [{ fechaExpiracion: null }, { fechaExpiracion: { gt: ahora } }],
    AND: [{ OR: [{ fechaUltimoUso: { gt: limiteUso } }, { fechaUltimoUso: null, fechaCreacion: { gt: limiteUso } }] }],
  };
}

export function estadoToken(token, ahora = new Date()) {
  if (token.fechaRevocacion) return 'revocado';
  if (token.fechaExpiracion && token.fechaExpiracion <= ahora) return 'vencido';
  const ultimoUso = token.fechaUltimoUso ?? token.fechaCreacion;
  if (ahora - ultimoUso >= DIAS_SIN_USO * DIA_MS) return 'inactivo';
  return 'activo';
}

function toToken(token) {
  return {
    id: token.id, nombre: token.nombre, permiso: token.puedeEnviar ? 'enviar' : 'leer', privados: token.incluyePrivados,
    fechaCreacion: token.fechaCreacion, fechaExpiracion: token.fechaExpiracion,
    fechaUltimoUso: token.fechaUltimoUso, estado: estadoToken(token),
  };
}

export async function listAgentTokens(idUsuario) {
  const tokens = await prisma.tokenAgente.findMany({
    where: { idUsuario, fechaRevocacion: null },
    orderBy: { id: 'desc' },
    select: tokenSelect,
  });
  return tokens.map(toToken);
}

export async function createAgentToken(idUsuario, { nombre, permiso, dias, privados }) {
  const activos = await prisma.tokenAgente.count({ where: { idUsuario, ...tokenVigente() } });
  if (activos >= MAXIMO_ACTIVOS) throw new AppError(409, 'AGENT_TOKEN_LIMIT', `Podés tener hasta ${MAXIMO_ACTIVOS} agentes conectados`);
  const token = `${PREFIJO_TOKEN}${generateToken()}`;
  const creado = await prisma.tokenAgente.create({
    data: {
      idUsuario, nombre, puedeEnviar: permiso === 'enviar', incluyePrivados: privados, hashToken: hashToken(token),
      fechaExpiracion: dias ? new Date(Date.now() + dias * DIA_MS) : null,
    },
    select: tokenSelect,
  });
  return { agente: toToken(creado), token };
}

export async function revokeAgentToken(idUsuario, id) {
  const fecha = new Date();
  const count = await prisma.$transaction(async (tx) => {
    const revocados = await tx.tokenAgente.updateMany({ where: { id, idUsuario, fechaRevocacion: null }, data: { fechaRevocacion: fecha } });
    if (revocados.count) await cancelPendingReminders(tx, { id }, fecha);
    return revocados.count;
  });
  if (!count) throw new AppError(404, 'AGENT_TOKEN_NOT_FOUND', 'El agente no existe');
}

function cancelPendingReminders(tx, tokenAgente, fecha) {
  return tx.recordatorio.updateMany({ where: { tokenAgente, fechaEnvio: null, fechaCancelacion: null }, data: { fechaCancelacion: fecha } });
}

export async function findAgentByToken(token) {
  if (typeof token !== 'string' || !token.startsWith(PREFIJO_TOKEN)) return null;
  const ahora = new Date();
  const agente = await prisma.tokenAgente.findFirst({
    where: { hashToken: hashToken(token), ...tokenVigente(ahora) },
    select: { id: true, puedeEnviar: true, incluyePrivados: true, fechaUltimoUso: true, usuario: { select: { id: true, nombreUsuario: true, nombreVisible: true } } },
  });
  if (!agente) return null;
  if (!agente.fechaUltimoUso || ahora - agente.fechaUltimoUso > INTERVALO_ULTIMO_USO_MS) {
    await prisma.tokenAgente.update({ where: { id: agente.id }, data: { fechaUltimoUso: ahora } });
  }
  return agente;
}

export async function revokeUserAgentTokens(tx, idUsuario, fecha = new Date()) {
  await cancelPendingReminders(tx, { idUsuario }, fecha);
  return tx.tokenAgente.updateMany({ where: { idUsuario, fechaRevocacion: null }, data: { fechaRevocacion: fecha } });
}
