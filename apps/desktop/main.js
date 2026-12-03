const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('node:path');
const { configurarCaptura } = require('./captura');
const { registrarIpc, liberarRecursos } = require('./ipc');

const URL_DIALO = app.isPackaged ? 'https://dialo.com.ar' : process.env.DIALO_URL ?? 'http://localhost:5173';
const ORIGEN_DIALO = new URL(URL_DIALO).origin;
const PERMISOS = new Set(['media', 'display-capture', 'notifications', 'clipboard-sanitized-write', 'fullscreen']);

let ventana = null;

function origenDe(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function soloDialo(evento, url) {
  if (origenDe(url) !== ORIGEN_DIALO) evento.preventDefault();
}

function abrirEnDialo(url) {
  const hija = new BrowserWindow({
    width: 1000,
    height: 760,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      plugins: true
    }
  });
  hija.webContents.on('will-navigate', soloDialo);
  hija.webContents.on('will-redirect', soloDialo);
  hija.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  hija.loadURL(url);
}

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280,
    height: 860,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      backgroundThrottling: false
    }
  });
  const contenido = ventana.webContents;
  contenido.on('will-navigate', soloDialo);
  contenido.on('will-redirect', soloDialo);
  contenido.on('render-process-gone', liberarRecursos);
  contenido.setWindowOpenHandler(({ url }) => {
    const protocolo = origenDe(url) && new URL(url).protocol;
    if (origenDe(url) === ORIGEN_DIALO) abrirEnDialo(url);
    else if (protocolo === 'http:' || protocolo === 'https:') shell.openExternal(url);
    return { action: 'deny' };
  });
  ventana.on('closed', () => {
    liberarRecursos();
    ventana = null;
  });
  ventana.loadURL(URL_DIALO);
}

function configurarPermisos() {
  session.defaultSession.setPermissionRequestHandler((_contenido, permiso, responder, detalles) => {
    responder(PERMISOS.has(permiso) && origenDe(detalles.requestingUrl) === ORIGEN_DIALO);
  });
  session.defaultSession.setPermissionCheckHandler((_contenido, permiso, origen) => {
    return PERMISOS.has(permiso) && origenDe(origen) === ORIGEN_DIALO;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!ventana) return;
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  });
  app.whenReady().then(() => {
    if (app.isPackaged) Menu.setApplicationMenu(null);
    configurarPermisos();
    configurarCaptura(ORIGEN_DIALO);
    registrarIpc(ORIGEN_DIALO);
    crearVentana();
  });
  app.on('before-quit', liberarRecursos);
  app.on('window-all-closed', () => app.quit());
}
