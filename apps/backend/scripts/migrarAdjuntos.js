import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';
import { resourceType } from '../src/utils/fileStorage.js';

if (!process.env.CLOUDINARY_URL) throw new Error('Falta CLOUDINARY_URL en el .env');
cloudinary.config({ secure: true });
const prisma = new PrismaClient();

function upload(buffer, id, tipo) {
  const recurso = resourceType(tipo);
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: 'dialo/adjuntos', public_id: recurso === 'raw' ? `adjunto-${id}.pdf` : `adjunto-${id}`, resource_type: recurso, type: 'authenticated', overwrite: true },
      (error, result) => (error ? reject(error) : resolve({ publicId: result.public_id, recurso, formato: result.format ?? null })),
    ).end(buffer);
  });
}

const pendientes = await prisma.adjunto.findMany({ where: { publicId: null }, select: { id: true }, orderBy: { id: 'asc' } });
console.log(`Adjuntos a migrar: ${pendientes.length}`);
let migrados = 0;
const fallidos = [];
for (const { id } of pendientes) {
  const adjunto = await prisma.adjunto.findUnique({ where: { id }, select: { tipo: true, datos: true } });
  if (!adjunto?.datos) { fallidos.push(id); continue; }
  try {
    const buffer = Buffer.from(adjunto.datos);
    const guardado = await upload(buffer, id, adjunto.tipo);
    await prisma.adjunto.update({ where: { id }, data: { ...guardado, tamano: buffer.length, datos: null } });
    migrados++;
    console.log(`${migrados}/${pendientes.length} adjunto ${id}`);
  } catch (error) {
    fallidos.push(id);
    console.error(`Adjunto ${id}: ${error.message}`);
  }
}
console.log(`Migrados: ${migrados}. Fallidos: ${fallidos.length ? fallidos.join(', ') : 'ninguno'}`);
await prisma.$disconnect();
