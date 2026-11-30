const resourceType = (tipo) => (tipo.startsWith('image/') ? 'image' : /^(video|audio)\//.test(tipo) ? 'video' : 'raw');

export function memoryStorage() {
  const files = new Map();
  let next = 0;
  return {
    files,
    async upload(buffer, { tipo }) {
      const publicId = `dialo/adjuntos/prueba-${++next}`;
      files.set(publicId, { buffer: Buffer.from(buffer), tipo });
      return { publicId, recurso: resourceType(tipo), formato: null };
    },
    url({ publicId }) {
      return `https://archivos.test/${publicId}`;
    },
    async open({ publicId }) {
      const file = files.get(publicId);
      return file ? new Response(file.buffer) : new Response(null, { status: 404 });
    },
    async remove({ publicId }) {
      files.delete(publicId);
    },
  };
}
