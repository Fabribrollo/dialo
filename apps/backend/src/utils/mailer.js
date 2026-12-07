import { Resend } from 'resend';
import { env } from '../config/env.js';
import { passwordResetEmail } from './emailTemplates.js';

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
