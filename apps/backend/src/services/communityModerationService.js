import { requireCommunityPermission } from './communityPermissionsService.js';
import { emitToCommunity } from '../sockets/emitter.js';
import { withCommunityChannelsLock } from '../utils/communityChannelsLock.js';
import { prisma } from '../prisma/client.js';
import { requireRole } from './communitiesService.js';
import { askDecisions } from '../utils/decisions.js';
import { AppError } from '../utils/AppError.js';
import { isTrivialMessage, ruleQuestion, ruleQuestions, brokenRules } from '../utils/messageModeration.js';
import { resolveRuleQuestions, regenerateRuleQuestion } from './ruleQuestionService.js';

const moderacionSelect = {
  moderacionActiva: true,
  reglasModeracion: { orderBy: { id: 'asc' }, select: { descripcion: true, pregunta: true } },
};

function toModeration(comunidad) {
  return {
    activa: comunidad.moderacionActiva,
    reglas: comunidad.reglasModeracion.map((regla) => regla.descripcion),
    preguntas: Object.fromEntries(comunidad.reglasModeracion.map((regla) => [regla.descripcion, ruleQuestion(regla)])),
  };
}

export async function getModeration(idComunidad, idUsuario) {
  await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION');
  const comunidad = await prisma.comunidad.findUnique({ where: { id: idComunidad }, select: moderacionSelect });
  return toModeration(comunidad);
}

export async function replaceModeration(idComunidad, idUsuario, { activa, reglas }, transport = fetch) {
  await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION');
  const descripciones = reglas.map((regla) => regla.descripcion);
  const enviadas = new Map(reglas.filter((regla) => regla.pregunta).map((regla) => [regla.descripcion, regla.pregunta]));
  const actuales = await prisma.reglaModeracion.findMany({ where: { idComunidad }, select: { descripcion: true, pregunta: true } });
  const listas = new Map(actuales.filter((regla) => regla.pregunta).map((regla) => [regla.descripcion, regla.pregunta]));
  const faltan = descripciones.filter((d) => !enviadas.has(d) && !listas.has(d));
  const preguntas = await resolveRuleQuestions(faltan, idUsuario, transport);
  for (const [d, p] of enviadas) if (listas.get(d) !== p) preguntas.set(d, p);

  const comunidad = await withCommunityChannelsLock(idComunidad, async (tx) => {
    await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION', tx);
    await tx.reglaModeracion.deleteMany({ where: { idComunidad, descripcion: { notIn: descripciones } } });
    const existentes = new Set((await tx.reglaModeracion.findMany({ where: { idComunidad }, select: { descripcion: true } })).map((regla) => regla.descripcion));
    for (const descripcion of descripciones) {
      const existe = existentes.has(descripcion);
      if (existe && !preguntas.has(descripcion)) continue;
      const data = { pregunta: preguntas.get(descripcion) ?? null };
      if (existe) await tx.reglaModeracion.updateMany({ where: { idComunidad, descripcion }, data });
      else await tx.reglaModeracion.create({ data: { idComunidad, descripcion, ...data } });
    }
    return tx.comunidad.update({ where: { id: idComunidad }, data: { moderacionActiva: activa }, select: moderacionSelect });
  });
  emitToCommunity(idComunidad, 'community:moderation-changed', { idComunidad, activa });
  return toModeration(comunidad);
}

export async function previewRuleQuestion(idComunidad, idUsuario, { regla, nueva }, transport = fetch) {
  await requireCommunityPermission(idComunidad, idUsuario, 'GESTIONAR_MODERACION');
  const pregunta = nueva ? await regenerateRuleQuestion(regla, idUsuario, transport) : (await resolveRuleQuestions([regla], idUsuario, transport)).get(regla);
  return { pregunta: ruleQuestion({ descripcion: regla, pregunta }), generada: Boolean(pregunta) };
}

export async function moderateChannelMessage(idCanal, contenido, idAutor) {
  const canal = await prisma.canal.findUnique({
    where: { id: idCanal },
    select: { idComunidad: true, comunidad: { select: { moderacionActiva: true, reglasModeracion: { select: { id: true, descripcion: true, pregunta: true } } } } },
  });
  const comunidad = canal?.comunidad;
  if (!comunidad?.moderacionActiva || comunidad.reglasModeracion.length === 0) return;

  if (isTrivialMessage(contenido)) return;

  const resultado = await askDecisions(contenido, ruleQuestions(comunidad.reglasModeracion));
  if (!resultado) return;

  const [bloqueada] = brokenRules(comunidad.reglasModeracion, resultado);
  if (bloqueada && idAutor) await prisma.bloqueoMensaje.create({
    data: { idComunidad: canal.idComunidad, idCanal, idAutor, contenido, motivo: bloqueada.descripcion },
  });
  if (bloqueada) throw new AppError(422, 'MESSAGE_BLOCKED', `Bloqueado: contiene ${bloqueada.descripcion}`);
}
