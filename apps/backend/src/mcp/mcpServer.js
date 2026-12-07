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

const id = z.number().int().positive().max(2_147_483_647);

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

  if (agente.puedeEnviar) {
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

  return server;
}
