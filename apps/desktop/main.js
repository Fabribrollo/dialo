const { app, BrowserWindow, desktopCapturer, ipcMain, session } = require('electron');
const path = require('node:path');

let ventanasListadas = new Set();
let ventanaElegida = null;

function crearVentana() {
  const ventana = new BrowserWindow({
    width: 1280,
    height: 860,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });
  ventana.loadFile('index.html');
}

ipcMain.handle('ventanas:listar', async () => {
  const fuentes = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 320, height: 180 } });
  ventanasListadas = new Set(fuentes.map((fuente) => fuente.id));
  return fuentes.map((fuente) => ({ id: fuente.id, nombre: fuente.name, miniatura: fuente.thumbnail.toDataURL() }));
});

ipcMain.handle('ventanas:elegir', (_evento, id) => {
  if (typeof id !== 'string' || !ventanasListadas.has(id)) throw new Error('Ventana inválida');
  ventanaElegida = id;
});

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (_pedido, responder) => {
    const fuentes = await desktopCapturer.getSources({ types: ['window'] });
    const fuente = fuentes.find((item) => item.id === ventanaElegida);
    ventanaElegida = null;
    responder(fuente ? { video: fuente } : {});
  });
  crearVentana();
});

app.on('window-all-closed', () => app.quit());
