import { useRef, useState } from 'react';
import { AMERICAS_PATH } from './americasPath.js';
import { compareWithDecisions, compareWithResponses } from '../../services/presentationService.js';

const VIOLETA = '#7a4dff';
const LILA = '#b69aff';

function Luz({ x, y, ancho, alto, opacidad, desenfoque = 150, color = VIOLETA }) {
  return (
    <div
      aria-hidden="true"
      className="pres-luz"
      style={{ left: x, top: y, width: ancho, height: alto, background: color, opacity: opacidad, filter: `blur(${desenfoque}px)` }}
    />
  );
}

function Marca({ style }) {
  return <span className="pres-marca" style={style}>dialo</span>;
}

function Icono({ children }) {
  return (
    <span className="pres-icono">
      <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </span>
  );
}

function Pregunta({ paso }) {
  return (
    <>
      <Luz x={310} y={90} ancho={1300} alto={900} opacidad={0.38} desenfoque={190} />
      <Marca />
      <div className="pres-centro">
        <h1 className="pres-display" style={{ maxWidth: 1600, fontWeight: 800, fontSize: 104, lineHeight: 1, letterSpacing: '-.045em' }}>
          Cada materia, <span className="pres-violeta">un canal distinto</span>.
        </h1>
        <div className={`pres-pregunta-respuesta${paso === 0 ? ' pres-oculto' : ''}`}>
          <div className="pres-materia">
            <h2>Una materia</h2>
            <div className="pres-fila"><span>Reuniones</span><b>Meet</b></div>
            <div className="pres-fila"><span>Trabajos prácticos</span><b>Discord</b></div>
          </div>
          <div className="pres-materia">
            <h2>Otra materia</h2>
            <div className="pres-fila"><span>Reuniones</span><b>Zoom</b></div>
            <div className="pres-fila"><span>Material</span><b>Página de la facultad</b></div>
          </div>
        </div>
      </div>
    </>
  );
}

const PLATAFORMAS = [
  ['WhatsApp', 'Personal y poco personalizable', 120, 500],
  ['Telegram', 'Personal y poco personalizable', 470, 600],
  ['Discord', 'Poco intuitivo', 820, 500],
  ['Mail', 'Poco usado para charlar', 1170, 600],
  ['PEDCO', 'Orientado a foro', 1520, 500],
];

function Problematica() {
  return (
    <>
      <Luz x={260} y={470} ancho={1400} alto={420} opacidad={0.55} desenfoque={130} />
      <Luz x={-300} y={-420} ancho={900} alto={700} opacidad={0.35} color={LILA} />
      <Marca />
      <h1 className="pres-titulo" style={{ top: 210, fontSize: 150, lineHeight: 0.9 }}>Ninguna cubre todo</h1>
      {PLATAFORMAS.map(([nombre, detalle, x, y]) => (
        <div key={nombre} className="pres-vidrio pres-burbuja" style={{ left: x, top: y }}>
          <b>{nombre}</b>
          <span>{detalle}</span>
        </div>
      ))}
    </>
  );
}

function Somos() {
  return (
    <>
      <Luz x={1020} y={140} ancho={900} alto={800} opacidad={0.5} desenfoque={170} />
      <h1 className="pres-display" style={{ position: 'absolute', left: 110, top: 230, fontSize: 330, lineHeight: 1, letterSpacing: '-.065em' }}>dialo</h1>
      <p style={{ position: 'absolute', left: 120, top: 610, width: 820, margin: 0, fontFamily: "'Schibsted Grotesk', sans-serif", fontWeight: 700, fontSize: 58, lineHeight: 1.1, letterSpacing: '-.035em' }}>
        Mensajería y llamadas en tiempo real, <span className="pres-violeta">basada en comunidades.</span>
      </p>

      <div className="pres-vidrio pres-tarjeta" style={{ left: 1080, top: 110, transform: 'rotate(-2deg)' }}>
        <b>Mensajería</b>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="pres-mensaje" style={{ alignSelf: 'flex-start', background: 'rgba(19,19,22,.06)' }}>¿Mañana hay clase?</span>
          <span className="pres-mensaje" style={{ alignSelf: 'flex-end', background: '#6A3CF5', color: '#fff' }}>Sí, a las 18 en el aula 3</span>
        </div>
      </div>

      <div className="pres-vidrio pres-tarjeta" style={{ left: 1240, top: 430, width: 560, transform: 'rotate(2deg)' }}>
        <b>Llamadas</b>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <span className="pres-avatar">GB</span>
          <span className="pres-avatar" style={{ background: '#8f6bff' }}>FB</span>
          <span className="pres-avatar" style={{ background: '#4b22c9' }}>VB</span>
          <span style={{ marginLeft: 8, fontSize: 22, color: 'rgba(19,19,22,.62)' }}>Voz, cámara y pantalla</span>
        </div>
      </div>

      <div className="pres-vidrio pres-tarjeta" style={{ left: 1060, top: 700, transform: 'rotate(-1deg)' }}>
        <b>Comunidades</b>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="pres-canal pres-canal--activo"># avisos</span>
          <span className="pres-canal"># consultas</span>
        </div>
      </div>
    </>
  );
}

const GRUPOS = [
  ['Un equipo de trabajo', 170, 470],
  ['Un grupo de amigos', 250, 700],
  ['Una comunidad de un juego', 1280, 470],
  ['Un club', 1420, 700],
  ['Un grupo de estudio', 760, 820],
];

function Publico({ paso }) {
  const afuera = paso > 0;
  return (
    <>
      <Luz x={560} y={300} ancho={800} alto={620} opacidad={0.5} />
      <Marca style={{ opacity: afuera ? 1 : 0 }} />
      <div className="pres-zoom" style={{ transform: afuera ? 'scale(1)' : 'scale(3.2)' }}>
        <h1 className="pres-display" style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', fontSize: 104, lineHeight: 0.95, letterSpacing: '-.05em' }}>
          No es solo para la facultad.<br /><span className="pres-violeta">Sirve para cualquier grupo.</span>
        </h1>
        {GRUPOS.map(([texto, x, y]) => (
          <div key={texto} className="pres-vidrio pres-pastilla" style={{ left: x, top: y }}>{texto}</div>
        ))}
        <div className="pres-pastilla pres-pastilla--materia">Materia de facultad</div>
      </div>
    </>
  );
}

const FUNCIONES = [
  ['Chats', 'Privados, con fotos y archivos', <path key="a" d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />],
  ['Comunidades', 'Canales, roles e invitaciones', <path key="a" d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" />],
  ['Llamadas', 'Voz, cámara y pantalla', [<rect key="a" x="9" y="3" width="6" height="11" rx="3" />, <path key="b" d="M5 11a7 7 0 0 0 14 0M12 18v3" />]],
  ['Moderación con IA', 'Cada comunidad pone sus reglas', [<path key="a" d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z" />, <path key="b" d="m9 12 2 2 4-4" />]],
  ['Jugar juntos', 'Tu juego, el joystick de tu amigo', [<path key="a" d="M6 11h4M8 9v4M15 12h.01M18 10h.01" />, <path key="b" d="M17.3 5H6.7a4 4 0 0 0-4 3.6L2 15a3 3 0 0 0 5.2 2.1L9 15h6l1.8 2.1A3 3 0 0 0 22 15l-.7-6.4A4 4 0 0 0 17.3 5z" />]],
  ['Agentes', 'Una IA también puede usar Dialo', [<rect key="a" x="4" y="8" width="16" height="12" rx="3" />, <path key="b" d="M12 8V4M9 14h.01M15 14h.01" />]],
];

function Funcionalidades() {
  return (
    <>
      <Luz x={-100} y={380} ancho={900} alto={700} opacidad={0.55} />
      <Luz x={1220} y={-300} ancho={900} alto={700} opacidad={0.4} color={LILA} />
      <Marca />
      <h1 className="pres-titulo">Todo en un lugar</h1>
      <div className="pres-bento">
        <div className="pres-celda pres-celda--principal" style={{ justifyContent: 'flex-end' }}>
          <b>dialo.com.ar</b>
        </div>
        {FUNCIONES.map(([nombre, detalle, icono]) => (
          <div key={nombre} className="pres-vidrio pres-celda">
            <Icono>{icono}</Icono>
            <div className="pres-celda-texto"><b>{nombre}</b><span>{detalle}</span></div>
          </div>
        ))}
      </div>
    </>
  );
}

const TECNOLOGIAS = [
  ['Interfaz', ['React', 'Vite']],
  ['Servidor', ['Node.js', 'Express']],
  ['Tiempo real', ['Socket.io', 'LiveKit']],
  ['Base de datos', ['PostgreSQL', 'Prisma']],
  ['IA y nube', ['OpenAI', 'Docker']],
];

function Tecnologias() {
  return (
    <>
      <Luz x={200} y={480} ancho={1500} alto={520} opacidad={0.5} />
      <Marca />
      <h1 className="pres-titulo">Con qué lo hicimos</h1>
      <div className="pres-columnas pres-tecnologias">
        {TECNOLOGIAS.map(([rol, nombres]) => (
          <div key={rol} className="pres-vidrio pres-tecnologia">
            <span>{rol}</span>
            <div>{nombres.map((n) => <b key={n}>{n}</b>)}</div>
          </div>
        ))}
      </div>
    </>
  );
}

const USOS_SERVERLESS = [[4, 7], [24, 5], [41, 9], [66, 4], [82, 8]];

function Serverless() {
  return (
    <>
      <Luz x={1000} y={320} ancho={900} alto={700} opacidad={0.55} />
      <Luz x={-300} y={-400} ancho={900} alto={700} opacidad={0.3} color={LILA} />
      <Marca />
      <h1 className="pres-titulo pres-titulo--medio">Un servidor siempre prendido</h1>
      <div className="pres-columnas" style={{ top: 330, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <div className="pres-vidrio" style={{ padding: '40px 46px', display: 'flex', flexDirection: 'column', gap: 30 }}>
          <span className="pres-subtitulo">Serverless</span>
          <div className="pres-linea-tiempo" aria-hidden="true">
            {USOS_SERVERLESS.map(([desde, ancho]) => <i key={desde} style={{ left: `${desde}%`, width: `${ancho}%` }} />)}
          </div>
        </div>
        <div className="pres-vidrio pres-vidrio--destacado" style={{ padding: '40px 46px', display: 'flex', flexDirection: 'column', gap: 30 }}>
          <span className="pres-subtitulo pres-subtitulo--destacado">Nuestra VM</span>
          <div className="pres-linea-tiempo" aria-hidden="true"><i className="pres-siempre" /></div>
        </div>
      </div>
    </>
  );
}

const SERVIDORES = {
  navegador: [429.6, 519.6],
  frontend: [318, 78.6],
  backend: [43.8, 39],
  base: [500.4, 453],
};

function Ruta({ desde, hasta, curva }) {
  const [x1, y1] = SERVIDORES[desde];
  const [x2, y2] = SERVIDORES[hasta];
  const cx = (x1 + x2) / 2 - (y2 - y1) * curva;
  const cy = (y1 + y2) / 2 + (x2 - x1) * curva;
  return <path d={`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`} fill="none" stroke="#6A3CF5" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" />;
}

function Punto({ id, nombre, lugar, dx, dy, ancla = 'start' }) {
  const [x, y] = SERVIDORES[id];
  return (
    <g>
      <circle cx={x} cy={y} r="22" fill="#6A3CF5" opacity=".18" />
      <circle cx={x} cy={y} r="10" fill="#6A3CF5" stroke="#fff" strokeWidth="4" />
      <text x={x + dx} y={y + dy} textAnchor={ancla}>
        <tspan fontSize="30" fontWeight="600" fill="#131316">{nombre}</tspan>
        <tspan x={x + dx} dy="32" fontSize="25" fontWeight="500" fill="#4b22c9">{lugar}</tspan>
      </text>
    </g>
  );
}

function Infraestructura() {
  return (
    <>
      <Luz x={1000} y={300} ancho={900} alto={700} opacidad={0.55} />
      <Luz x={-300} y={-400} ancho={900} alto={700} opacidad={0.3} color={LILA} />
      <Marca />
      <h1 className="pres-titulo pres-titulo--medio">Todo junto, todo más rápido</h1>
      <div className="pres-columnas" style={{ top: 320, bottom: 90, gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)' }}>
        <div className="pres-vidrio" style={{ padding: '40px 56px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <span className="pres-subtitulo pres-subtitulo--chico" style={{ position: 'relative', zIndex: 1 }}>Separado</span>
          <svg className="pres-mapa" viewBox="0 0 750 654" role="img" aria-label="Mapa con la ubicación de cada servidor">
            <path d={AMERICAS_PATH} fill="rgba(106,60,245,.09)" stroke="rgba(106,60,245,.28)" strokeWidth="1.5" strokeLinejoin="round" />
            <Ruta desde="navegador" hasta="frontend" curva={-0.2} />
            <Ruta desde="frontend" hasta="backend" curva={0.2} />
            <Ruta desde="backend" hasta="base" curva={-0.25} />
            <Punto id="navegador" nombre="Navegador" lugar="Argentina" dx={0} dy={52} ancla="middle" />
            <Punto id="frontend" nombre="Frontend" lugar="Washington" dx={24} dy={-8} />
            <Punto id="backend" nombre="Backend" lugar="Oregón" dx={24} dy={32} />
            <Punto id="base" nombre="Base de datos" lugar="São Paulo" dx={26} dy={-4} />
          </svg>
          <span className="pres-numero" style={{ marginTop: 'auto', position: 'relative', zIndex: 1 }}>700 ms</span>
        </div>
        <div className="pres-vidrio pres-vidrio--destacado" style={{ padding: '40px 56px', display: 'flex', flexDirection: 'column' }}>
          <span className="pres-subtitulo pres-subtitulo--chico pres-subtitulo--destacado" style={{ marginBottom: 24 }}>Todo en una VM</span>
          <span className="pres-nodo">Navegador</span>
          <span className="pres-enlace" />
          <div className="pres-vm">
            <span className="pres-nodo">Frontend</span>
            <span className="pres-enlace" style={{ height: 26 }} />
            <span className="pres-nodo">Backend</span>
            <span className="pres-enlace pres-enlace--rapido" />
            <span className="pres-nodo">Base de datos</span>
          </div>
          <span className="pres-numero pres-violeta" style={{ marginTop: 'auto' }}>13 ms</span>
        </div>
      </div>
    </>
  );
}

const formatoNumero = new Intl.NumberFormat('es-AR');
const formatoPrecio = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatoProbabilidad = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useComparacion() {
  const [resultados, setResultados] = useState({ responses: null, decisions: null });
  const ultimo = useRef(0);

  const consultar = (clave, pedido, id) => {
    setResultados((actual) => ({ ...actual, [clave]: { cargando: true } }));
    pedido
      .then((datos) => { if (ultimo.current === id) setResultados((actual) => ({ ...actual, [clave]: datos })); })
      .catch((error) => {
        if (ultimo.current !== id) return;
        const mensaje = error.message;
        setResultados((actual) => ({ ...actual, [clave]: { error: mensaje } }));
      });
  };

  const comparar = (mensaje) => {
    const id = ++ultimo.current;
    consultar('responses', compareWithResponses(mensaje), id);
    consultar('decisions', compareWithDecisions(mensaje), id);
  };

  return [resultados, comparar];
}

function Metricas({ resultado, soloModelo }) {
  const espera = resultado?.cargando ? '…' : '–';
  const ms = soloModelo ? resultado?.msModelo : resultado?.ms;
  return (
    <div className="pres-metricas">
      <div><b>{ms != null ? `${formatoNumero.format(ms)} ms` : `${espera} ms`}</b><span>{soloModelo ? 'Tiempo del modelo' : 'Tiempo'}</span></div>
      <div><b>{resultado?.tokens != null ? formatoNumero.format(resultado.tokens) : espera}</b><span>Tokens</span></div>
      <div><b>{resultado?.costo != null ? `US$ ${formatoPrecio.format(resultado.costo * 1_000_000)}` : espera}</b><span>Cada millón de mensajes</span></div>
    </div>
  );
}

function textoResponses(resultado) {
  if (resultado?.error) return resultado.error;
  if (resultado?.cargando) return 'Escribiendo…';
  return resultado?.texto ?? 'Texto que escribe el modelo explicando si el mensaje rompe la regla';
}

function textoDecisions(resultado) {
  if (resultado?.error) return resultado.error;
  if (resultado?.probabilidad != null) return `${formatoProbabilidad.format(resultado.probabilidad)} de probabilidad`;
  return `${resultado?.cargando ? '…' : '–'} de probabilidad`;
}

function Moderacion() {
  const [{ responses, decisions }, comparar] = useComparacion();
  const soloModelo = ![responses, decisions].some((r) => r?.ms != null && r.msModelo == null);
  const visible = (resultado) => (resultado && !resultado.cargando ? '' : ' pres-oculto');

  const enviar = (e) => {
    e.preventDefault();
    const mensaje = new FormData(e.currentTarget).get('mensaje').trim();
    if (mensaje) comparar(mensaje);
  };

  return (
    <>
      <Marca />
      <h1 className="pres-titulo pres-titulo--medio">Decidir, no escribir</h1>
      <span className="pres-vidrio pres-regla">Regla: no se habla de fútbol</span>
      <div className="pres-columnas" style={{ top: 350, bottom: 250, gap: 28, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <Luz x={1154} y={0} ancho={900} alto={640} opacidad={0.6} />
        <div className={`pres-vidrio pres-resultado${visible(responses)}`} style={{ borderRadius: 32, padding: '36px 40px', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <span className="pres-subtitulo" style={{ fontSize: 44 }}>Responses</span>
          <span className="pres-respuesta">{textoResponses(responses)}</span>
          <Metricas resultado={responses} soloModelo={soloModelo} />
        </div>
        <div className={`pres-vidrio pres-vidrio--destacado pres-resultado${visible(decisions)}`} style={{ borderRadius: 32, padding: '36px 40px', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <span className="pres-subtitulo pres-subtitulo--destacado" style={{ fontSize: 44 }}>Decisions</span>
          <span className="pres-subtitulo" style={{ fontSize: 40 }}>{textoDecisions(decisions)}</span>
          <Metricas resultado={decisions} soloModelo={soloModelo} />
        </div>
      </div>
      <form className="pres-vidrio pres-entrada" onSubmit={enviar}>
        <label htmlFor="pres-mensaje" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Mensaje</label>
        <input id="pres-mensaje" name="mensaje" type="text" maxLength={300} placeholder="Escribí un mensaje" autoComplete="off" />
        <button type="submit" aria-label="Enviar">
          <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </form>
    </>
  );
}

function Demo() {
  return (
    <>
      <Luz x={260} y={226} ancho={1400} alto={800} opacidad={0.42} desenfoque={180} />
      <Marca />
      <div className="pres-centro">
        <a className="pres-ir" href="/inicio">
          dialo.com.ar
          <svg aria-hidden="true" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
      </div>
    </>
  );
}

function Futuro() {
  return (
    <>
      <Luz x={1080} y={220} ancho={860} alto={760} opacidad={0.55} />
      <Marca />
      <h1 className="pres-display" style={{ position: 'absolute', left: 120, top: 0, bottom: 0, margin: 'auto 0', height: 'max-content', width: 1000, fontSize: 190 }}>
        Futuro de <span className="pres-violeta">dialo</span>
      </h1>
      <div className="pres-vidrio pres-qr">
        <img src="/presentacion-recursos/qr-dialo.svg" alt="Código QR a dialo.com.ar" />
        <span>dialo.com.ar</span>
      </div>
    </>
  );
}

function Cierre() {
  return (
    <>
      <Luz x={310} y={90} ancho={1300} alto={900} opacidad={0.4} desenfoque={190} />
      <Marca />
      <div className="pres-centro">
        <p className="pres-display" style={{ maxWidth: 1500, fontWeight: 800, fontSize: 96, lineHeight: 1, letterSpacing: '-.045em' }}>¿Cuántas aplicaciones necesitamos para comunicarnos?</p>
        <h1 className="pres-display pres-violeta" style={{ fontSize: 260 }}>Una.</h1>
      </div>
    </>
  );
}

function Preguntas() {
  return (
    <>
      <Luz x={360} y={140} ancho={1200} alto={800} opacidad={0.45} desenfoque={180} />
      <Marca />
      <div className="pres-centro">
        <h1 className="pres-display" style={{ fontSize: 280, letterSpacing: '-.065em', lineHeight: 1 }}>¿Preguntas?</h1>
      </div>
    </>
  );
}

function Gracias() {
  return (
    <>
      <Luz x={260} y={32} ancho={1400} alto={800} opacidad={0.45} desenfoque={180} />
      <Marca />
      <h1 className="pres-display" style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', fontSize: 230 }}>Muchas gracias</h1>
      <div className="pres-nombres">
        {['Gastón Berhau', 'Fabrizio Brollo', 'Valentín Bustamante'].map((n) => <span key={n} className="pres-vidrio">{n}</span>)}
      </div>
      <span className="pres-web pres-violeta" style={{ position: 'absolute', left: 0, right: 0, top: 820, textAlign: 'center', fontSize: 48 }}>dialo.com.ar</span>
    </>
  );
}

export const DIAPOSITIVAS = [
  { id: 'pregunta', Diapositiva: Pregunta, pasos: 1 },
  { id: 'problematica', Diapositiva: Problematica },
  { id: 'somos', Diapositiva: Somos },
  { id: 'publico', Diapositiva: Publico, pasos: 1 },
  { id: 'funcionalidades', Diapositiva: Funcionalidades },
  { id: 'tecnologias', Diapositiva: Tecnologias },
  { id: 'serverless', Diapositiva: Serverless },
  { id: 'infraestructura', Diapositiva: Infraestructura },
  { id: 'demo', Diapositiva: Demo },
  { id: 'moderacion', Diapositiva: Moderacion },
  { id: 'futuro', Diapositiva: Futuro },
  { id: 'cierre', Diapositiva: Cierre },
  { id: 'preguntas', Diapositiva: Preguntas },
  { id: 'gracias', Diapositiva: Gracias },
];
