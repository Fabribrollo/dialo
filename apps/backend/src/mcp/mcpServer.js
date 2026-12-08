import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import { requireMessageQuota } from '../utils/rateLimit.js';
import { listCommunities } from '../services/communitiesService.js';
import { listChannels } from '../services/channelsService.js';
import { listChannelMessages, sendChannelMessage } from '../services/channelMessagesService.js';
import { searchUsers } from '../services/friendsService.js';
import { getOrCreateConversation, listConversations, listMessages } from '../services/conversationsService.js';
import { sendMessage } from '../services/messagesService.js';
import { cancelReminder, createReminder, listReminders } from '../services/remindersService.js';
import { createMeeting, listMeetings } from '../services/meetingsService.js';
import { createMeetingSchema, DURACIONES, RECORDATORIOS } from '../validations/meetingsValidation.js';

const id = z.number().int().positive().max(2_147_483_647);
const MAXIMO_RESUMEN = 300;
const PAGINA_RESUMEN = 100;

const hora = (fecha) => new Date(fecha).toISOString().slice(0, 16).replace('T', ' ');

async function mensajesDesde(idCanal, idUsuario, desde) {
  const lineas = [];
  let cursor;
  while (lineas.length < MAXIMO_RESUMEN) {
    const pagina = await listChannelMessages(idCanal, idUsuario, { cursor, limit: PAGINA_RESUMEN });
    for (const m of pagina.items) {
      if (new Date(m.fechaCreacion) < desde) return { lineas: lineas.reverse(), completo: true };
      if (m.eliminado || m.registroLlamada) continue;
      const texto = m.contenido?.trim() || (m.adjunto ? `[archivo: ${m.adjunto.nombre}]` : '');
      if (texto) lineas.push(`[${hora(m.fechaCreacion)}] ${m.autor?.nombreVisible ?? 'Alguien'}: ${texto}`);
      if (lineas.length >= MAXIMO_RESUMEN) break;
    }
    if (!pagina.nextCursor) return { lineas: lineas.reverse(), completo: true };
    cursor = pagina.nextCursor;
  }
  return { lineas: lineas.reverse(), completo: false };
}

const persona = (usuario) => usuario && { id: usuario.id, usuario: usuario.nombreUsuario, nombre: usuario.nombreVisible };

const mensaje = (m) => ({
  id: m.id,
  ...(m.autor ? { autor: persona(m.autor) } : { idAutor: m.idAutor }),
  contenido: m.eliminado ? null : m.contenido,
  ...(m.adjunto && { adjunto: m.adjunto.nombre }),
  ...(m.viaAgente && { viaAgente: true }),
  fecha: m.fechaCreacion,
  ...(m.eliminado && { eliminado: true }),
});

const reunion = (r) => ({
  id: r.id, titulo: r.titulo, descripcion: r.descripcion, inicio: r.fechaInicio, fin: r.fechaFin, duracionMinutos: r.duracionMinutos,
  canal: r.canal && { id: r.canal.id, nombre: r.canal.nombre }, creador: persona(r.creador),
  invitados: r.audiencia.todos ? 'toda la comunidad' : { roles: r.audiencia.roles, rolesPersonalizados: r.audiencia.rolesPersonalizados.map((x) => x.nombre) },
  asistentes: r.asistentes, miAsistencia: r.miAsistencia, enCurso: r.enCurso,
});

function resultado(datos) {
  return { content: [{ type: 'text', text: JSON.stringify(datos) }], structuredContent: { datos } };
}

function herramienta(operacion) {
  return async (args) => {
    try {
      return resultado(await operacion(args ?? {}));
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      return { isError: true, content: [{ type: 'text', text: `${error.code}: ${error.message}` }] };
    }
  };
}

export function createMcpServer({ usuario, agente }) {
  const server = new McpServer({ name: 'dialo', version: '1.0.0' });
  const lectura = { readOnlyHint: true, openWorldHint: false };

  server.registerTool('mis_comunidades', {
    title: 'Mis comunidades',
    description: 'Lista las comunidades de Dialo a las que pertenece el usuario, con su rol en cada una.',
    annotations: lectura,
  }, herramienta(async () => (await listCommunities(usuario.id)).map((c) => ({
    id: c.id, nombre: c.nombre, tipo: c.tipo, miRol: c.miRol, integrantes: c.cantidadIntegrantes,
  }))));

  server.registerTool('canales', {
    title: 'Canales de una comunidad',
    description: 'Lista los canales de una comunidad. Solo se pueden leer los que tienen puedeVer en true y escribir en los que tienen puedeEscribir en true.',
    inputSchema: { idComunidad: id },
    annotations: lectura,
  }, herramienta(async ({ idComunidad }) => (await listChannels(idComunidad, usuario.id)).map((c) => ({
    id: c.id, nombre: c.nombre, tipo: c.tipo, privado: c.privado,
    puedeVer: c.misPermisos.includes('VER'), puedeEscribir: c.misPermisos.includes('ESCRIBIR'),
  }))));

  server.registerTool('leer_mensajes', {
    title: 'Leer mensajes',
    description: 'Devuelve los mensajes de un canal de texto, del más nuevo al más viejo. Para seguir leyendo hacia atrás pasá antesDe con el valor de siguiente.',
    inputSchema: {
      idCanal: id,
      cantidad: z.number().int().min(1).max(50).default(20),
      antesDe: id.optional(),
    },
    annotations: lectura,
  }, herramienta(async ({ idCanal, cantidad = 20, antesDe }) => {
    const pagina = await listChannelMessages(idCanal, usuario.id, { cursor: antesDe, limit: cantidad });
    return { mensajes: pagina.items.map(mensaje), siguiente: pagina.nextCursor };
  }));

  server.registerTool('buscar_personas', {
    title: 'Buscar personas',
    description: 'Busca usuarios de Dialo por nombre de usuario o nombre visible e indica la relación con el usuario.',
    inputSchema: { texto: z.string().trim().min(2).max(32) },
    annotations: lectura,
  }, herramienta(async ({ texto }) => (await searchUsers(usuario.id, texto, 10)).map((r) => ({
    ...persona(r.usuario), relacion: r.relacion,
  }))));

  server.registerTool('reuniones', {
    title: 'Reuniones de una comunidad',
    description: 'Lista las reuniones agendadas de una comunidad a las que el usuario está invitado, de la más próxima a la más lejana. puedoAgendar indica si el usuario puede crear reuniones.',
    inputSchema: { idComunidad: id },
    annotations: lectura,
  }, herramienta(async ({ idComunidad }) => {
    const { items, puedoAgendar } = await listMeetings(idComunidad, usuario.id);
    return { puedoAgendar, reuniones: items.map(reunion) };
  }));

  if (agente.puedeEnviar) {
    server.registerTool('agendar_reunion', {
      title: 'Agendar reunión',
      description: 'Agenda una reunión en una comunidad en nombre del usuario y avisa a los invitados (notificación y, si lo activaron, correo). '
        + 'Requiere el permiso de agendar reuniones (ver puedoAgendar en reuniones). fechaInicio va en ISO 8601 con zona; en Argentina es -03:00, por ejemplo 2026-12-10T19:00:00-03:00. '
        + 'idCanal es opcional y tiene que ser un canal de voz de la comunidad (ver canales). Sin roles se invita a toda la comunidad. El título y la descripción pasan por la moderación de la comunidad.',
      inputSchema: {
        idComunidad: id,
        titulo: z.string().trim().min(1).max(80),
        descripcion: z.string().trim().max(500).optional(),
        fechaInicio: z.string().describe('ISO 8601 con zona horaria'),
        duracionMinutos: z.number().int().refine((n) => DURACIONES.includes(n), `Una de: ${DURACIONES.join(', ')}`).optional(),
        recordatorioMinutos: z.number().int().refine((n) => RECORDATORIOS.includes(n), `Una de: ${RECORDATORIOS.join(', ')}`).optional(),
        idCanal: id.optional(),
        roles: z.array(z.enum(['MODERADOR', 'INTEGRANTE'])).max(2).optional(),
        rolesPersonalizados: z.array(id).max(50).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    }, herramienta(async ({ idComunidad, roles = [], rolesPersonalizados = [], ...datos }) => {
      requireMessageQuota(usuario.id);
      const todos = !roles.length && !rolesPersonalizados.length;
      const valido = createMeetingSchema.safeParse({ ...datos, audiencia: { todos, roles, rolesPersonalizados } });
      if (!valido.success) throw new AppError(400, 'VALIDATION_ERROR', valido.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      return reunion(await createMeeting(idComunidad, usuario.id, valido.data));
    }));

    server.registerTool('enviar_mensaje', {
      title: 'Enviar mensaje',
      description: 'Envía un mensaje a un canal de texto en nombre del usuario. El mensaje queda marcado como enviado por un agente.',
      inputSchema: { idCanal: id, contenido: z.string().trim().min(1).max(2000) },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    }, herramienta(async ({ idCanal, contenido }) => {
      requireMessageQuota(usuario.id);
      const { mensaje: enviado } = await sendChannelMessage(usuario.id, { idCanal, contenido }, undefined, { viaAgente: true });
      return mensaje(enviado);
    }));
  }

  if (agente.incluyePrivados) {
    server.registerTool('mis_chats', {
      title: 'Mis chats privados',
      description: 'Lista las conversaciones privadas del usuario, de la más reciente a la más vieja, con la otra persona y el último mensaje.',
      annotations: lectura,
    }, herramienta(async () => (await listConversations(usuario.id)).map((c) => ({
      id: c.id, persona: persona(c.otroUsuario), puedeEscribir: c.puedeEscribir,
      ultimoMensaje: c.ultimoMensaje && mensaje(c.ultimoMensaje),
    }))));

    server.registerTool('leer_privado', {
      title: 'Leer chat privado',
      description: `Devuelve los mensajes de una conversación privada, del más nuevo al más viejo. idAutor ${usuario.id} es el usuario. Para seguir leyendo hacia atrás pasá antesDe con el valor de siguiente.`,
      inputSchema: {
        idConversacion: id,
        cantidad: z.number().int().min(1).max(50).default(20),
        antesDe: id.optional(),
      },
      annotations: lectura,
    }, herramienta(async ({ idConversacion, cantidad = 20, antesDe }) => {
      const pagina = await listMessages(idConversacion, usuario.id, { cursor: antesDe, limit: cantidad });
      return { mensajes: pagina.items.map(mensaje), siguiente: pagina.nextCursor };
    }));

    if (agente.puedeEnviar) {
      server.registerTool('enviar_privado', {
        title: 'Enviar mensaje privado',
        description: 'Envía un mensaje privado a un amigo en nombre del usuario. Indicá idConversacion o idPersona (si todavía no hay chat). El mensaje queda marcado como enviado por un agente.',
        inputSchema: { idConversacion: id.optional(), idPersona: id.optional(), contenido: z.string().trim().min(1).max(2000) },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      }, herramienta(async ({ idConversacion, idPersona, contenido }) => {
        if (!idConversacion === !idPersona) throw new AppError(400, 'VALIDATION_ERROR', 'Indicá idConversacion o idPersona, uno de los dos');
        requireMessageQuota(usuario.id);
        const destino = idConversacion ?? (await getOrCreateConversation(usuario.id, idPersona)).conversacion.id;
        const { mensaje: enviado } = await sendMessage(usuario.id, { idConversacion: destino, contenido }, { viaAgente: true });
        return { idConversacion: destino, ...mensaje(enviado) };
      }));
    }
  }

  server.registerTool('resumir_canal', {
    title: 'Mensajes para resumir',
    description: `Devuelve los mensajes de texto de un canal de las últimas horas, del más viejo al más nuevo y en formato compacto (hora UTC, autor y texto), para que los resumas. Trae hasta ${MAXIMO_RESUMEN} mensajes; si completo es false, hubo más y quedaron afuera los más viejos.`,
    inputSchema: { idCanal: id, horas: z.number().int().min(1).max(168).default(24) },
    annotations: lectura,
  }, herramienta(async ({ idCanal, horas = 24 }) => {
    const desde = new Date(Date.now() - horas * 60 * 60 * 1000);
    const { lineas, completo } = await mensajesDesde(idCanal, usuario.id, desde);
    return { desde, cantidad: lineas.length, completo, mensajes: lineas.join('\n') };
  }));

  server.registerTool('crear_recordatorio', {
    title: 'Crear recordatorio',
    description: `Programa un recordatorio. Ahora es ${new Date().toISOString()}. cuando va en ISO 8601 con zona horaria (por ejemplo 2026-12-08T09:00:00-03:00), entre 1 minuto y 1 año a futuro. Sin destino le llega al usuario como notificación de Dialo. Con idCanal o idConversacion, a esa hora se envía el texto ahí como mensaje vía agente.`,
    inputSchema: {
      texto: z.string().trim().min(1).max(300),
      cuando: z.string().min(10).max(40),
      idCanal: id.optional(),
      idConversacion: id.optional(),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, herramienta(async (datos) => createReminder(usuario.id, datos, agente)));

  server.registerTool('mis_recordatorios', {
    title: 'Mis recordatorios',
    description: 'Lista los recordatorios pendientes del usuario, del más próximo al más lejano.',
    annotations: lectura,
  }, herramienta(async () => listReminders(usuario.id)));

  server.registerTool('cancelar_recordatorio', {
    title: 'Cancelar recordatorio',
    description: 'Cancela un recordatorio pendiente.',
    inputSchema: { idRecordatorio: id },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, herramienta(async ({ idRecordatorio }) => {
    await cancelReminder(usuario.id, idRecordatorio);
    return { cancelado: idRecordatorio };
  }));

  return server;
}
