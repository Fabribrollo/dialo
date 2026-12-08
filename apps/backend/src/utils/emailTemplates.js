// Plantillas de correo: tablas y estilos en linea para que se vean bien en Gmail, Outlook y celulares.
const ACENTO = '#6A3CF5';

const escapar = (texto = '') => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const PIE = 'Recibiste este correo porque tenés una cuenta en Dialo.<br>Es un mensaje automático, no hace falta responderlo.';

function layout({ preheader, contenido, pie = PIE }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Dialo</title>
</head>
<body style="margin:0;padding:0;background:#f4f2fa;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapar(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fa;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
      <tr><td style="padding:0 8px 18px;font-family:'Segoe UI',Helvetica,Arial,sans-serif;font-size:26px;font-weight:700;letter-spacing:-.02em;color:#131316;">
        <span style="color:${ACENTO};">&#9679;</span> dialo
      </td></tr>
      <tr><td style="background:#ffffff;border-radius:24px;padding:36px 32px;font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:#131316;">
        ${contenido}
      </td></tr>
      <tr><td style="padding:18px 8px 0;font-family:'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#8a849c;text-align:center;">
        ${pie}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

function boton(href, texto) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
  <tr><td style="border-radius:999px;background:${ACENTO};">
    <a href="${escapar(href)}" style="display:inline-block;padding:14px 28px;font-family:'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${escapar(texto)}</a>
  </td></tr>
</table>`;
}

export function passwordResetEmail({ nombre, link, minutos = 60 }) {
  const saludo = nombre ? `Hola, ${nombre}` : 'Hola';
  const vence = minutos >= 60 ? `${minutos / 60} hora${minutos > 60 ? 's' : ''}` : `${minutos} minutos`;
  const html = layout({
    preheader: `Elegí una contraseña nueva. El enlace vence en ${vence}.`,
    contenido: `
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escapar(saludo)}</h1>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#3d3a48;">Recibimos un pedido para restablecer la contraseña de tu cuenta. Tocá el botón para elegir una nueva.</p>
        ${boton(link, 'Elegir contraseña nueva')}
        <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#5d5870;">El enlace vence en ${vence} y sirve una sola vez. Si no fuiste vos, ignorá este correo: tu contraseña sigue igual.</p>
        <p style="margin:0;font-size:12px;line-height:1.6;color:#8a849c;">Si el botón no funciona, copiá este enlace en el navegador:<br><a href="${escapar(link)}" style="color:${ACENTO};word-break:break-all;">${escapar(link)}</a></p>`,
  });
  const text = `${saludo}:

Recibimos un pedido para restablecer la contraseña de tu cuenta de Dialo.
Elegí una nueva desde este enlace:
${link}

El enlace vence en ${vence} y sirve una sola vez. Si no fuiste vos, ignorá este correo.`;
  return { subject: 'Restablecé tu contraseña de Dialo', html, text };
}

// Avisos de reuniones: el horario se muestra en hora de Argentina aunque el servidor este en UTC.
const ZONA = 'America/Argentina/Buenos_Aires';
const fechaLarga = (d) => new Intl.DateTimeFormat('es-AR', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
const utc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const textoIcs = (t = '') => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

function calendario({ id, titulo, descripcion, inicio, fin, link, cancelada }) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dialo//Reuniones//ES', 'CALSCALE:GREGORIAN', `METHOD:${cancelada ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT', `UID:reunion-${id}@dialo.com.ar`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`, `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(inicio)}`, `DTEND:${utc(fin)}`, `SUMMARY:${textoIcs(titulo)}`, `DESCRIPTION:${textoIcs([descripcion, link].filter(Boolean).join('\n\n'))}`,
    `URL:${link}`, `STATUS:${cancelada ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

const googleCalendar = ({ titulo, descripcion, inicio, fin, link }) => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
  action: 'TEMPLATE', text: titulo, dates: `${utc(inicio)}/${utc(fin)}`, details: [descripcion, link].filter(Boolean).join('\n\n'),
}).toString();

const ASUNTOS = {
  nueva: (r, c) => `Nueva reunión en ${c}: ${r.titulo}`,
  cambio: (r) => `Cambió la reunión «${r.titulo}»`,
  cancelada: (r) => `Se canceló la reunión «${r.titulo}»`,
  diaAntes: (r) => `Mañana: ${r.titulo}`,
};
const INTRO = {
  nueva: (c) => `Te invitaron a una reunión en <b>${escapar(c)}</b>.`,
  cambio: (c) => `Se actualizó una reunión de <b>${escapar(c)}</b>. Estos son los datos nuevos.`,
  cancelada: (c) => `Se canceló esta reunión de <b>${escapar(c)}</b>.`,
  diaAntes: (c) => `Te recordamos que mañana tenés una reunión en <b>${escapar(c)}</b>.`,
};

export function meetingEmail({ evento, nombre, comunidad, reunion, link }) {
  const inicio = new Date(reunion.fechaInicio);
  const fin = new Date(inicio.getTime() + reunion.duracionMinutos * 60000);
  const cancelada = evento === 'cancelada';
  const datos = { id: reunion.id, titulo: reunion.titulo, descripcion: reunion.descripcion, inicio, fin, link, cancelada };
  const cuando = fechaLarga(inicio);
  const fila = (k, v) => `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#8a849c;white-space:nowrap;vertical-align:top;">${k}</td><td style="padding:4px 0;font-size:14px;color:#131316;">${v}</td></tr>`;
  const html = layout({
    preheader: `${reunion.titulo} · ${cuando}`,
    pie: 'Recibís estos avisos porque activaste los correos de reuniones en Dialo.<br>Podés desactivarlos desde la tarjeta de Reuniones de cualquier comunidad.',
    contenido: `
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escapar(nombre ? `Hola, ${nombre}` : 'Hola')}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#3d3a48;">${INTRO[evento](comunidad)}</p>
        <div style="border-radius:18px;background:#f7f5fc;padding:18px 20px;${cancelada ? 'opacity:.7;' : ''}">
          <p style="margin:0 0 10px;font-size:17px;font-weight:700;${cancelada ? 'text-decoration:line-through;' : ''}">${escapar(reunion.titulo)}</p>
          <table role="presentation" cellpadding="0" cellspacing="0">
            ${fila('Cuándo', escapar(cuando.charAt(0).toUpperCase() + cuando.slice(1)) + ' (hora de Argentina)')}
            ${fila('Duración', `${reunion.duracionMinutos} min`)}
            ${reunion.canal ? fila('Canal', '🔊 ' + escapar(reunion.canal.nombre)) : ''}
          </table>
          ${reunion.descripcion ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:#3d3a48;white-space:pre-line;">${escapar(reunion.descripcion)}</p>` : ''}
        </div>
        ${cancelada ? '' : boton(link, 'Ver en Dialo')}
        ${cancelada ? '' : `<p style="margin:0;font-size:13px;line-height:1.6;color:#5d5870;"><a href="${escapar(googleCalendar(datos))}" style="color:${ACENTO};font-weight:600;">Agregar a Google Calendar</a> · o abrí el archivo adjunto para sumarla a tu calendario.</p>`}`,
  });
  const text = `${nombre ? `Hola, ${nombre}` : 'Hola'}:

${INTRO[evento]('\u0000').replace(/<[^>]+>/g, '').replace('\u0000', comunidad)}

${reunion.titulo}
Cuándo: ${cuando} (hora de Argentina)
Duración: ${reunion.duracionMinutos} min${reunion.canal ? `\nCanal: ${reunion.canal.nombre}` : ''}${reunion.descripcion ? `\n\n${reunion.descripcion}` : ''}
${cancelada ? '' : `\nVer en Dialo: ${link}\nAgregar a Google Calendar: ${googleCalendar(datos)}\n`}`;
  return {
    subject: ASUNTOS[evento](reunion, comunidad), html, text,
    attachments: [{ filename: cancelada ? 'reunion-cancelada.ics' : 'reunion.ics', content: Buffer.from(calendario(datos)).toString('base64'), contentType: 'text/calendar; charset=utf-8' }],
  };
}
