import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const FOLDER = 'dialo/adjuntos';

if (env.cloudinaryUrl) cloudinary.config({ secure: true });

export function resourceType(tipo) {
  if (tipo.startsWith('image/')) return 'image';
  if (tipo.startsWith('video/') || tipo.startsWith('audio/')) return 'video';
  return 'raw';
}

const cloudinaryStorage = {
  upload(buffer, { tipo, nombre = randomUUID() }) {
    const recurso = resourceType(tipo);
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: FOLDER, public_id: recurso === 'raw' ? `${nombre}.pdf` : nombre, resource_type: recurso, type: 'authenticated', overwrite: true },
        (error, result) => {
          if (error) return reject(error);
          resolve({ publicId: result.public_id, recurso, formato: result.format ?? null });
        },
      ).end(buffer);
    });
  },
  url({ publicId, recurso, formato }) {
    return cloudinary.url(publicId, { resource_type: recurso, type: 'authenticated', sign_url: true, secure: true, ...(formato ? { format: formato } : {}) });
  },
  open(file) {
    return fetch(this.url(file));
  },
  async remove({ publicId, recurso }) {
    await cloudinary.uploader.destroy(publicId, { resource_type: recurso, type: 'authenticated', invalidate: true });
  },
};

let current = null;

export function useFileStorage(storage) {
  current = storage;
}

function storage() {
  if (current) return current;
  if (env.cloudinaryUrl) return cloudinaryStorage;
  throw new AppError(503, 'STORAGE_UNAVAILABLE', 'No se pueden guardar archivos en este momento');
}

export async function storeFiles(files) {
  const driver = storage();
  const results = await Promise.allSettled(files.map((file) => driver.upload(file.buffer, { tipo: file.tipo })));
  const stored = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) {
    await discardFiles(stored);
    if (failed.reason instanceof AppError) throw failed.reason;
    console.error(failed.reason);
    throw new AppError(502, 'STORAGE_FAILED', 'No se pudo subir el archivo. Probá de nuevo.');
  }
  return stored.map((saved, i) => ({ ...saved, tamano: files[i].buffer.length }));
}

export async function discardFiles(files) {
  const removable = files.filter((file) => file?.publicId);
  if (!removable.length) return;
  const driver = storage();
  await Promise.allSettled(removable.map((file) => driver.remove(file)));
}

export function fileUrl(file) {
  return storage().url(file);
}

export function openFile(file) {
  return storage().open(file);
}
