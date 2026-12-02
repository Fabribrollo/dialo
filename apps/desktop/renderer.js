const contenedor = document.getElementById('ventanas');
const video = document.getElementById('video');
const estado = document.getElementById('estado');
const botonCortar = document.getElementById('cortar');
let flujo = null;

async function mostrarVentanas() {
  const ventanas = await window.dialoDesktop.listarVentanas();
  contenedor.replaceChildren(...ventanas.map((ventana) => {
    const boton = document.createElement('button');
    boton.className = 'ventana';
    const imagen = document.createElement('img');
    imagen.src = ventana.miniatura;
    const nombre = document.createElement('div');
    nombre.textContent = ventana.nombre;
    boton.append(imagen, nombre);
    boton.addEventListener('click', () => capturar(ventana.id));
    return boton;
  }));
}

async function capturar(id) {
  cortar();
  await window.dialoDesktop.elegirVentana(id);
  flujo = await navigator.mediaDevices.getDisplayMedia({ video: { width: 1280, height: 720, frameRate: 30 }, audio: false });
  const pista = flujo.getVideoTracks()[0];
  pista.contentHint = 'motion';
  await pista.applyConstraints({ width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } });
  pista.addEventListener('ended', cortar);
  video.srcObject = flujo;
  video.hidden = false;
  contenedor.hidden = true;
  botonCortar.hidden = false;
  medirFps();
}

function medirFps() {
  let cuadros = 0;
  let inicio = performance.now();
  const contar = () => {
    if (!flujo) return;
    cuadros += 1;
    const ahora = performance.now();
    if (ahora - inicio >= 1000) {
      const { width, height } = flujo.getVideoTracks()[0].getSettings();
      estado.textContent = `${width}x${height} · ${Math.round((cuadros * 1000) / (ahora - inicio))} fps`;
      cuadros = 0;
      inicio = ahora;
    }
    video.requestVideoFrameCallback(contar);
  };
  video.requestVideoFrameCallback(contar);
}

function cortar() {
  flujo?.getTracks().forEach((pista) => pista.stop());
  flujo = null;
  video.srcObject = null;
  video.hidden = true;
  contenedor.hidden = false;
  botonCortar.hidden = true;
  estado.textContent = '';
}

document.getElementById('actualizar').addEventListener('click', mostrarVentanas);
botonCortar.addEventListener('click', cortar);
mostrarVentanas();
