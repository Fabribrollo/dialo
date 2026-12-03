class ReproductorCaptura extends AudioWorkletProcessor {
  constructor(opciones) {
    super();
    this.canales = opciones.processorOptions.canales;
    this.cola = [];
    this.actual = null;
    this.posicion = 0;
    this.esperando = true;
    this.port.onmessage = (evento) => {
      this.cola.push(evento.data);
      while (this.cola.length > 30) this.cola.shift();
    };
  }

  process(_entradas, salidas) {
    const salida = salidas[0];
    if (this.esperando && this.cola.length < 2) return true;
    this.esperando = false;
    for (let cuadro = 0; cuadro < salida[0].length; cuadro += 1) {
      if (!this.actual || this.posicion >= this.actual.length) {
        this.actual = this.cola.shift();
        this.posicion = 0;
        if (!this.actual) {
          this.esperando = true;
          return true;
        }
      }
      for (let canal = 0; canal < salida.length; canal += 1) {
        salida[canal][cuadro] = this.actual[this.posicion + (canal % this.canales)];
      }
      this.posicion += this.canales;
    }
    return true;
  }
}

registerProcessor('reproductor-captura', ReproductorCaptura);
