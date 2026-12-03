const path = require('node:path');
const koffi = require('koffi');

const EXITO = 0x20000000;
const CANTIDAD_BOTONES = 17;
const BOTONES_XUSB = [
  0x1000, 0x2000, 0x4000, 0x8000,
  0x0100, 0x0200, 0, 0,
  0x0020, 0x0010, 0x0040, 0x0080,
  0x0001, 0x0002, 0x0004, 0x0008,
  0x0400
];

const libreria = koffi.load(path.join(__dirname, 'vendor', 'ViGEmClient.dll'));
koffi.struct('XUSB_REPORT', {
  wButtons: 'uint16',
  bLeftTrigger: 'uint8',
  bRightTrigger: 'uint8',
  sThumbLX: 'int16',
  sThumbLY: 'int16',
  sThumbRX: 'int16',
  sThumbRY: 'int16'
});
const vigemAlloc = libreria.func('void *vigem_alloc()');
const vigemConnect = libreria.func('uint32 vigem_connect(void *cliente)');
const vigemTargetX360Alloc = libreria.func('void *vigem_target_x360_alloc()');
const vigemTargetAdd = libreria.func('uint32 vigem_target_add(void *cliente, void *control)');
const vigemTargetX360Update = libreria.func('uint32 vigem_target_x360_update(void *cliente, void *control, XUSB_REPORT reporte)');
const vigemTargetRemove = libreria.func('uint32 vigem_target_remove(void *cliente, void *control)');
const vigemTargetFree = libreria.func('void vigem_target_free(void *control)');
const vigemDisconnect = libreria.func('void vigem_disconnect(void *cliente)');
const vigemFree = libreria.func('void vigem_free(void *cliente)');

const REPOSO = { wButtons: 0, bLeftTrigger: 0, bRightTrigger: 0, sThumbLX: 0, sThumbLY: 0, sThumbRX: 0, sThumbRY: 0 };

function invalido() {
  return new Error('Estado de joystick inválido');
}

function numeroEnRango(valor, minimo, maximo) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) throw invalido();
  return Math.min(maximo, Math.max(minimo, valor));
}

function aReporte(estado) {
  if (!estado || !Array.isArray(estado.ejes) || !Array.isArray(estado.gatillos)) throw invalido();
  if (estado.ejes.length !== 4 || estado.gatillos.length !== 2) throw invalido();
  const { botones } = estado;
  if (!Number.isInteger(botones) || botones < 0 || botones >= 2 ** CANTIDAD_BOTONES) throw invalido();
  let wButtons = 0;
  BOTONES_XUSB.forEach((bit, indice) => {
    if (botones & (1 << indice)) wButtons |= bit;
  });
  const [lx, ly, rx, ry] = estado.ejes.map((eje) => Math.round(numeroEnRango(eje, -1, 1) * 32767));
  const [lt, rt] = estado.gatillos.map((gatillo) => Math.round(numeroEnRango(gatillo, 0, 1) * 255));
  return { wButtons, bLeftTrigger: lt, bRightTrigger: rt, sThumbLX: lx, sThumbLY: -ly, sThumbRX: rx, sThumbRY: -ry };
}

function crearPadVirtual() {
  const cliente = vigemAlloc();
  if (vigemConnect(cliente) !== EXITO) {
    vigemFree(cliente);
    throw new Error('No se pudo conectar con ViGEmBus');
  }
  const control = vigemTargetX360Alloc();
  if (vigemTargetAdd(cliente, control) !== EXITO) {
    vigemTargetFree(control);
    vigemDisconnect(cliente);
    vigemFree(cliente);
    throw new Error('No se pudo crear el control virtual');
  }
  let conectado = true;
  return {
    actualizar(estado) {
      if (conectado) vigemTargetX360Update(cliente, control, aReporte(estado));
    },
    soltar() {
      if (conectado) vigemTargetX360Update(cliente, control, REPOSO);
    },
    desenchufar() {
      if (!conectado) return;
      conectado = false;
      vigemTargetRemove(cliente, control);
      vigemTargetFree(control);
      vigemDisconnect(cliente);
      vigemFree(cliente);
    }
  };
}

module.exports = { crearPadVirtual, aReporte };
