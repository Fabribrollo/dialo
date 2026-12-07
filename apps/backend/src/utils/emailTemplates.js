// Plantillas de correo: tablas y estilos en linea para que se vean bien en Gmail, Outlook y celulares.
const ACENTO = '#6A3CF5';

const escapar = (texto = '') => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function layout({ preheader, contenido }) {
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
        Recibiste este correo porque tenés una cuenta en Dialo.<br>Es un mensaje automático, no hace falta responderlo.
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
