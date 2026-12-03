const { getActiveWindowProcessIds, startAudioCapture, stopAudioCapture } = require('application-loopback');

let pidAudio = null;

function detenerAudio() {
  if (pidAudio) stopAudioCapture(pidAudio);
  pidAudio = null;
}

async function iniciarAudio(idVentana, destino) {
  detenerAudio();
  const hwnd = idVentana.split(':')[1];
  const procesos = await getActiveWindowProcessIds();
  const proceso = procesos.find((item) => item.hwnd === hwnd);
  if (!proceso) return false;
  pidAudio = startAudioCapture(proceso.processId, {
    onData: (datos) => {
      if (!destino.isDestroyed()) destino.send('audio:datos', datos);
    }
  });
  return true;
}

module.exports = { iniciarAudio, detenerAudio };
