const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dialoDesktop', {
  listarVentanas: () => ipcRenderer.invoke('ventanas:listar'),
  elegirVentana: (id) => ipcRenderer.invoke('ventanas:elegir', id)
});
