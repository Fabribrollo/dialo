const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dialoDesktop', {
  plataforma: process.platform,
  puedeHostear: process.platform === 'win32',
  listarVentanas: (tipo) => ipcRenderer.invoke('ventanas:listar', tipo),
  elegirPantalla: (id) => ipcRenderer.invoke('pantalla:elegir', id),
  elegirVentana: (id) => ipcRenderer.invoke('ventanas:elegir', id),
  alAudio: (callback) => {
    const oyente = (_evento, datos) => callback(datos);
    ipcRenderer.on('audio:datos', oyente);
    return () => ipcRenderer.removeListener('audio:datos', oyente);
  },
  cortarAudio: () => ipcRenderer.invoke('audio:cortar'),
  pad: {
    conectar: () => ipcRenderer.invoke('pad:conectar'),
    actualizar: (estado) => ipcRenderer.send('pad:estado', estado),
    desconectar: () => ipcRenderer.invoke('pad:desconectar')
  }
});
