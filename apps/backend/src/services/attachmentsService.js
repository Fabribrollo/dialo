import { prisma } from '../prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { discardFiles } from '../utils/fileStorage.js';

export const DAILY_UPLOAD_BYTES = 100 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function requireUploadQuota(idUsuario, bytes, db = prisma) {
  const { _sum } = await db.adjunto.aggregate({
    _sum: { tamano: true },
    where: { mensaje: { idAutor: idUsuario, fechaCreacion: { gte: new Date(Date.now() - DAY_MS) } } },
  });
  if ((_sum.tamano ?? 0) + bytes > DAILY_UPLOAD_BYTES) {
    throw new AppError(429, 'UPLOAD_QUOTA', 'Llegaste al límite de 100 MB de archivos por día');
  }
}

export async function discardMessageFiles(idMensaje) {
  const adjunto = await prisma.adjunto.findUnique({ where: { idMensaje }, select: { publicId: true, recurso: true } });
  if (adjunto?.publicId) await discardFiles([adjunto]);
}
