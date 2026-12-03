const { app, BrowserWindow, desktopCapturer, session } = require('electron');

const procesosConVentana = process.platform === 'win32' ? require('application-loopback').getActiveWindowProcessIds : null;
const VENTANAS_DE_SISTEMA = new Set([
  'Program Manager',
  'Configuración',
  'Settings',
  'Experiencia de entrada de Windows',
  'Windows Input Experience',
  'Barra de tareas',
  'Taskbar',
  'NVIDIA GeForce Overlay',
  'NVIDIA Overlay',
  'AMD Software: Adrenalin Edition',
  'AMD Radeon Overlay'
]);

let ventanasListadas = new Set();
let ventanaElegida = null;

async function hwndsPropios() {
  if (!procesosConVentana) return new Set();
  const pids = new Set(app.getAppMetrics().map((metrica) => String(metrica.pid)));
  const procesos = await procesosConVentana().catch(() => []);
  return new Set(procesos.filter((item) => pids.has(item.processId)).map((item) => item.hwnd));
}

function nombreDe(fuente, pantallas) {
  if (!fuente.id.startsWith('screen:')) return fuente.name;
  return pantallas.length > 1 ? `Pantalla ${pantallas.indexOf(fuente) + 1}` : 'Pantalla completa';
}

async function listarVentanas(conPantallas = false) {
  const [todas, propios] = await Promise.all([
    desktopCapturer.getSources({ types: conPantallas ? ['screen', 'window'] : ['window'], thumbnailSize: { width: 320, height: 180 } }),
    hwndsPropios()
  ]);
  const idsPropios = new Set(BrowserWindow.getAllWindows().map((ventana) => ventana.getMediaSourceId()));
  const fuentes = todas.filter((fuente) => {
    const nombre = fuente.name.trim();
    return nombre && !VENTANAS_DE_SISTEMA.has(nombre) && !idsPropios.has(fuente.id) && !propios.has(fuente.id.split(':')[1]);
  });
  const pantallas = fuentes.filter((fuente) => fuente.id.startsWith('screen:'));
  ventanasListadas = new Set(fuentes.map((fuente) => fuente.id));
  return fuentes.map((fuente) => ({ id: fuente.id, nombre: nombreDe(fuente, pantallas), pantalla: fuente.id.startsWith('screen:'), miniatura: fuente.thumbnail.toDataURL() }));
}

function elegirVentana(id) {
  if (typeof id !== 'string' || !ventanasListadas.has(id)) throw new Error('Ventana inválida');
  ventanaElegida = id;
}

function origenDe(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function negar(responder) {
  try {
    responder({});
  } catch {
    return;
  }
}

function configurarCaptura(origen) {
  session.defaultSession.setDisplayMediaRequestHandler(async (pedido, responder) => {
    if (origenDe(pedido.securityOrigin) !== origen) {
      console.warn(`Captura negada para ${pedido.securityOrigin}`);
      return negar(responder);
    }
    const elegida = ventanaElegida;
    ventanaElegida = null;
    const esPantalla = !elegida || elegida.startsWith('screen:');
    const fuentes = await desktopCapturer.getSources({ types: [esPantalla ? 'screen' : 'window'] });
    const fuente = elegida ? fuentes.find((item) => item.id === elegida) : fuentes[0];
    if (!fuente) return negar(responder);
    responder(esPantalla && pedido.audioRequested && process.platform === 'win32' ? { video: fuente, audio: 'loopback' } : { video: fuente });
  });
}

module.exports = { listarVentanas, elegirVentana, configurarCaptura };
