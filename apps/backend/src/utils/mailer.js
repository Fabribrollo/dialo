import { Resend } from 'resend';
import { env } from '../config/env.js';
import { meetingEmail, passwordResetEmail } from './emailTemplates.js';

const resend = env.resendApiKey ? new Resend(env.resendApiKey) : null;

export async function sendPasswordReset(correo, link, { nombre, minutos } = {}) {
  if (!env.isProduction) console.log(`[mailer] Link de recuperación para ${correo}: ${link}`);
  if (!resend) return;

  try {
    const { error } = await resend.emails.send({
      from: env.mailFrom,
      to: correo,
      ...passwordResetEmail({ nombre, link, minutos }),
    });
    if (error) console.error('[mailer] No se pudo enviar el correo:', error.message);
  } catch (error) {
    console.error('[mailer] No se pudo enviar el correo:', error.message);
  }
}

// Uno por uno porque llevan el calendario adjunto; la pausa respeta el limite de Resend por segundo.
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
export async function sendMeetingEmails(destinatarios, datos) {
  if (!resend || !destinatarios.length) return;
  for (const [i, d] of destinatarios.entries()) {
    if (i) await pausa(600);
    try {
      const { error } = await resend.emails.send({ from: env.mailFrom, to: d.correo, ...meetingEmail({ ...datos, nombre: d.nombre }) });
      if (error) console.error('[mailer] No se pudo enviar el aviso de reunion:', error.message);
    } catch (error) {
      console.error('[mailer] No se pudo enviar el aviso de reunion:', error.message);
    }
  }
}
