const { ipcMain } = require('electron');
const captura = require('./captura');

const esWindows = process.platform === 'win32';
const audio = esWindows ? require('./audioJuego') : null;

let padVirtual = null;
let temporizadorReposo = null;

function desenchufarPad() {
  clearTimeout(temporizadorReposo);
  padVirtual?.desenchufar();
  padVirtual = null;
}

function liberarRecursos() {
  audio?.detenerAudio();
  desenchufarPad();
}

function registrarIpc(origen) {
  const desdeDialo = (evento) => evento.senderFrame?.origin === origen;
  const manejar = (canal, funcion) => {
    ipcMain.handle(canal, (evento, ...argumentos) => {
      if (!desdeDialo(evento)) throw new Error('Origen no permitido');
      return funcion(evento, ...argumentos);
    });
  };

  manejar('ventanas:listar', (_evento, tipo) => captura.listarVentanas(tipo === 'pantalla'));
  manejar('pantalla:elegir', (_evento, id) => captura.elegirVentana(id));
  manejar('ventanas:elegir', async (evento, id) => {
    captura.elegirVentana(id);
    return { audio: audio ? await audio.iniciarAudio(id, evento.sender) : false };
  });
  manejar('audio:cortar', () => audio?.detenerAudio());
  manejar('pad:conectar', () => {
    if (!esWindows) throw new Error('El joystick virtual solo está disponible en Windows');
    if (padVirtual) return;
    padVirtual = require('./virtualPad').crearPadVirtual();
  });
  manejar('pad:desconectar', desenchufarPad);

  ipcMain.on('pad:estado', (evento, estado) => {
    if (!desdeDialo(evento) || !padVirtual) return;
    try {
      padVirtual.actualizar(estado);
    } catch {
      padVirtual.soltar();
    }
    clearTimeout(temporizadorReposo);
    temporizadorReposo = setTimeout(() => padVirtual?.soltar(), 500);
  });
}

module.exports = { registrarIpc, liberarRecursos };
