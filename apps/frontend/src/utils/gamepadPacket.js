export const TAMANO_PAQUETE = 18;
export const ZONA_MUERTA = 0.08;
export const CANTIDAD_BOTONES = 17;
const MASCARA_BOTONES = (1 << CANTIDAD_BOTONES) - 1;

export const REPOSO = Object.freeze({ botones: 0, ejes: [0, 0, 0, 0], gatillos: [0, 0] });

const acotar = (valor, minimo, maximo) => (Number.isFinite(valor) ? Math.min(maximo, Math.max(minimo, valor)) : 0);
const conZonaMuerta = (valor) => (Math.abs(valor) < ZONA_MUERTA ? 0 : valor);

export function estadoDeGamepad(gamepad) {
  let botones = 0;
  gamepad.buttons.slice(0, CANTIDAD_BOTONES).forEach((boton, indice) => {
    if (boton?.pressed) botones |= 1 << indice;
  });
  return {
    botones: botones >>> 0,
    ejes: [0, 1, 2, 3].map((indice) => gamepad.axes[indice] ?? 0),
    gatillos: [gamepad.buttons[6]?.value ?? 0, gamepad.buttons[7]?.value ?? 0],
  };
}

export function encode(estado, secuencia) {
  const bytes = new Uint8Array(TAMANO_PAQUETE);
  const vista = new DataView(bytes.buffer);
  vista.setUint32(0, secuencia >>> 0, true);
  vista.setUint32(4, (estado.botones & MASCARA_BOTONES) >>> 0, true);
  for (let indice = 0; indice < 4; indice += 1) {
    const eje = conZonaMuerta(acotar(estado.ejes?.[indice], -1, 1));
    vista.setInt16(8 + indice * 2, Math.round(eje * 32767), true);
  }
  for (let indice = 0; indice < 2; indice += 1) {
    vista.setUint8(16 + indice, Math.round(acotar(estado.gatillos?.[indice], 0, 1) * 255));
  }
  return bytes;
}

export function decode(datos) {
  const bytes = datos instanceof ArrayBuffer ? new Uint8Array(datos) : datos;
  if (!ArrayBuffer.isView(bytes) || bytes.byteLength !== TAMANO_PAQUETE) return null;
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const botones = vista.getUint32(4, true);
  if (botones & ~MASCARA_BOTONES) return null;
  const ejes = [0, 1, 2, 3].map((indice) => vista.getInt16(8 + indice * 2, true));
  if (ejes.includes(-32768)) return null;
  return {
    secuencia: vista.getUint32(0, true),
    botones,
    ejes: ejes.map((eje) => eje / 32767),
    gatillos: [vista.getUint8(16) / 255, vista.getUint8(17) / 255],
  };
}
