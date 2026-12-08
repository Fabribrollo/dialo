import { drainEffects } from '../src/utils/backgroundEffects.js';
import { beforeEach as isolateQuota } from 'node:test';
import { resetRateLimits } from '../src/utils/rateLimit.js';
isolateQuota(resetRateLimits);
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { PrismaClient } from '@prisma/client';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { applyMigrations } from './migrations.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error('Configura TEST_DATABASE_URL con una base PostgreSQL exclusiva de pruebas');
const schema = `test_agentes_${randomUUID().replaceAll('-', '')}`;
const isolated = new URL(databaseUrl);
isolated.searchParams.set('schema', schema);
if (!isolated.searchParams.has('connection_limit')) isolated.searchParams.set('connection_limit', '5');
process.env.DATABASE_URL = isolated.href;
process.env.DIRECT_URL = isolated.href;
process.env.NODE_ENV = 'production';
process.env.RESEND_API_KEY = '';
process.env.CLOUDINARY_URL = '';
process.env.OPENAI_API_KEY = '';

const admin = new PrismaClient({ datasourceUrl: databaseUrl });
const CONTRASENA = 'ClaveDePrueba123';
const DIA_MS = 24 * 60 * 60 * 1000;
let prisma, server, baseUrl, hashToken, ana, beto, comunidad, general, secreto;
const clientes = [];

async function request(path, { method = 'GET', body, cookie, token } = {}) {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

async function register(nombreUsuario) {
  const r = await request('/auth/register', { method: 'POST', body: { nombreUsuario, nombreVisible: nombreUsuario, correo: `${nombreUsuario}@example.test`, contrasena: CONTRASENA } });
  assert.equal(r.status, 201);
  return { ...r.body.usuario, cookie: r.cookie };
}

async function crearAgente(usuario, datos = {}) {
  const r = await request('/users/me/agentes', { method: 'POST', cookie: usuario.cookie, body: { nombre: 'Claude', ...datos } });
  assert.equal(r.status, 201);
  return r.body;
}

async function conectar(token) {
  const cliente = new Client({ name: 'prueba', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/api/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  await cliente.connect(transport);
  clientes.push(cliente);
  return cliente;
}

async function llamar(cliente, name, args = {}) {
  const r = await cliente.callTool({ name, arguments: args });
  return r.isError ? { error: r.content[0].text } : r.structuredContent.datos;
}

before(async () => {
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  await applyMigrations(admin, schema);
  ({ prisma } = await import('../src/prisma/client.js'));
  ({ hashToken } = await import('../src/utils/tokens.js'));
  const { app } = await import('../src/app.js');
  server = createServer(app);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  ana = await register('ana_agentes'); beto = await register('beto_agentes');
  comunidad = await prisma.comunidad.create({ data: { nombre: 'Club', membresias: { create: [{ idUsuario: ana.id }, { idUsuario: beto.id, rol: 'PROPIETARIO' }] } } });
  general = await prisma.canal.create({ data: { idComunidad: comunidad.id, nombre: 'general' } });
  secreto = await prisma.canal.create({ data: { idComunidad: comunidad.id, nombre: 'secreto', privado: true, posicion: 1 } });
  await prisma.mensaje.create({ data: { idCanal: general.id, idAutor: beto.id, contenido: 'hola a todos' } });
  await prisma.mensaje.create({ data: { idCanal: secreto.id, idAutor: beto.id, contenido: 'solo admins' } });
});

after(async () => {
  for (const cliente of clientes) await cliente.close().catch(() => {});
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await drainEffects();
  await prisma?.$disconnect();
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await admin.$disconnect();
});

test('el token se muestra una sola vez y en la base queda solo el hash', async () => {
  const { agente, token } = await crearAgente(ana);
  assert.match(token, /^dialo_[A-Za-z0-9_-]{43}$/);
  assert.equal(agente.permiso, 'leer');
  assert.equal(agente.estado, 'activo');
  assert(Math.abs(new Date(agente.fechaExpiracion) - Date.now() - 30 * DIA_MS) < 60_000);
  const guardado = await prisma.tokenAgente.findUnique({ where: { id: agente.id } });
  assert.equal(guardado.hashToken, hashToken(token));
  const lista = await request('/users/me/agentes', { cookie: ana.cookie });
  assert.equal(lista.status, 200);
  assert(!JSON.stringify(lista.body).includes(token));
  assert(lista.body.agentes.some((a) => a.id === agente.id));
});

test('se puede crear sin vencimiento y valida la duración', async () => {
  const { agente } = await crearAgente(ana, { dias: null });
  assert.equal(agente.fechaExpiracion, null);
  const r = await request('/users/me/agentes', { method: 'POST', cookie: ana.cookie, body: { nombre: 'x', dias: 15 } });
  assert.equal(r.status, 400);
});

test('las rutas de agentes no aceptan un token de agente', async () => {
  const { token } = await crearAgente(ana);
  assert.equal((await request('/users/me/agentes', { token })).status, 401);
});

test('el MCP rechaza tokens inválidos, vencidos, revocados e inactivos', async () => {
  const sinToken = await fetch(`${baseUrl}/api/mcp`, { method: 'POST' });
  assert.equal(sinToken.status, 401);
  assert.equal(sinToken.headers.get('www-authenticate'), 'Bearer');
  await assert.rejects(conectar('dialo_inventado'));

  const vencido = await crearAgente(ana);
  await prisma.tokenAgente.update({ where: { id: vencido.agente.id }, data: { fechaExpiracion: new Date(Date.now() - 1000) } });
  await assert.rejects(conectar(vencido.token));

  const inactivo = await crearAgente(ana, { dias: null });
  await prisma.tokenAgente.update({ where: { id: inactivo.agente.id }, data: { fechaCreacion: new Date(Date.now() - 61 * DIA_MS) } });
  await assert.rejects(conectar(inactivo.token));

  const revocado = await crearAgente(ana);
  const cliente = await conectar(revocado.token);
  assert.equal((await request(`/users/me/agentes/${revocado.agente.id}`, { method: 'DELETE', cookie: ana.cookie })).status, 204);
  await assert.rejects(cliente.listTools());
  assert.equal((await request(`/users/me/agentes/${revocado.agente.id}`, { method: 'DELETE', cookie: beto.cookie })).status, 404);
});

test('nadie puede revocar el agente de otro', async () => {
  const { agente, token } = await crearAgente(ana);
  assert.equal((await request(`/users/me/agentes/${agente.id}`, { method: 'DELETE', cookie: beto.cookie })).status, 404);
  await conectar(token);
});

test('un token de lectura no ofrece enviar_mensaje', async () => {
  const { token } = await crearAgente(ana);
  const cliente = await conectar(token);
  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['buscar_personas', 'canales', 'cancelar_recordatorio', 'crear_recordatorio', 'leer_mensajes', 'mis_comunidades', 'mis_recordatorios', 'resumir_canal']);
  const r = await cliente.callTool({ name: 'enviar_mensaje', arguments: { idCanal: general.id, contenido: 'hola' } });
  assert.equal(r.isError, true);
});

test('las herramientas respetan los permisos del usuario', async () => {
  const { token } = await crearAgente(ana);
  const cliente = await conectar(token);
  const comunidades = await llamar(cliente, 'mis_comunidades');
  assert.deepEqual(comunidades.map((c) => c.id), [comunidad.id]);
  const canales = await llamar(cliente, 'canales', { idComunidad: comunidad.id });
  assert.equal(canales.find((c) => c.id === general.id).puedeVer, true);
  assert.equal(canales.find((c) => c.id === secreto.id).puedeVer, false);
  const lectura = await llamar(cliente, 'leer_mensajes', { idCanal: general.id });
  assert.deepEqual(lectura.mensajes.map((m) => m.contenido), ['hola a todos']);
  const privado = await llamar(cliente, 'leer_mensajes', { idCanal: secreto.id });
  assert.match(privado.error, /^CHANNEL_/);
  const ajena = await prisma.comunidad.create({ data: { nombre: 'Ajena', membresias: { create: { idUsuario: beto.id, rol: 'PROPIETARIO' } } } });
  assert(( await llamar(cliente, 'canales', { idComunidad: ajena.id })).error);
  const personas = await llamar(cliente, 'buscar_personas', { texto: 'beto_' });
  assert.deepEqual(personas.map((p) => p.usuario), ['beto_agentes']);
});

test('enviar_mensaje publica marcado como vía agente', async () => {
  const { token } = await crearAgente(ana, { permiso: 'enviar' });
  const cliente = await conectar(token);
  const enviado = await llamar(cliente, 'enviar_mensaje', { idCanal: general.id, contenido: 'mandado por Claude' });
  assert.equal(enviado.viaAgente, true);
  assert.equal(enviado.autor.id, ana.id);
  const guardado = await prisma.mensaje.findUnique({ where: { id: enviado.id } });
  assert.equal(guardado.viaAgente, true);
  const historial = await request(`/channels/${general.id}/messages`, { cookie: ana.cookie });
  assert.equal(historial.body.items.find((m) => m.id === enviado.id).viaAgente, true);
  const enSecreto = await llamar(cliente, 'enviar_mensaje', { idCanal: secreto.id, contenido: 'hola' });
  assert(enSecreto.error);
});

test('recuperar la contraseña revoca los agentes', async () => {
  const dora = await register('dora_agentes');
  const { agente } = await crearAgente(dora);
  const { resetPassword } = await import('../src/services/authService.js');
  const { generateToken } = await import('../src/utils/tokens.js');
  const reset = generateToken();
  await prisma.recuperacionCuenta.create({ data: { idUsuario: dora.id, hashToken: hashToken(reset), fechaExpiracion: new Date(Date.now() + 60_000) } });
  await resetPassword(reset, 'OtraClave12345');
  const guardado = await prisma.tokenAgente.findUnique({ where: { id: agente.id } });
  assert.notEqual(guardado.fechaRevocacion, null);
});

test('sin la opción de privados no aparecen las herramientas de chats', async () => {
  const { token } = await crearAgente(ana, { permiso: 'enviar' });
  const { tools } = await (await conectar(token)).listTools();
  assert(!tools.some((t) => ['mis_chats', 'leer_privado', 'enviar_privado'].includes(t.name)));
});

test('con privados lee y envía solo a amigos y marca vía agente', async () => {
  const [a, b] = ana.id < beto.id ? [ana.id, beto.id] : [beto.id, ana.id];
  await prisma.amistad.create({ data: { idUsuarioA: a, idUsuarioB: b } });
  const carla = await register('carla_agentes');
  const lectura = await conectar((await crearAgente(ana, { privados: true })).token);
  const herramientas = (await lectura.listTools()).tools.map((t) => t.name);
  assert(herramientas.includes('mis_chats') && herramientas.includes('leer_privado') && !herramientas.includes('enviar_privado'));

  const cliente = await conectar((await crearAgente(ana, { permiso: 'enviar', privados: true })).token);
  const enviado = await llamar(cliente, 'enviar_privado', { idPersona: beto.id, contenido: 'hola beto' });
  assert.equal(enviado.viaAgente, true);
  const chats = await llamar(cliente, 'mis_chats');
  assert.equal(chats[0].id, enviado.idConversacion);
  assert.equal(chats[0].persona.usuario, 'beto_agentes');
  const historial = await llamar(lectura, 'leer_privado', { idConversacion: enviado.idConversacion });
  assert.deepEqual(historial.mensajes.map((m) => m.contenido), ['hola beto']);
  assert.match((await llamar(cliente, 'enviar_privado', { idPersona: carla.id, contenido: 'hola' })).error, /^NOT_FRIENDS/);
  assert.match((await llamar(cliente, 'enviar_privado', { contenido: 'hola' })).error, /^VALIDATION_ERROR/);

  const ajena = await prisma.conversacionPrivada.create({ data: carla.id < beto.id ? { idUsuarioA: carla.id, idUsuarioB: beto.id } : { idUsuarioA: beto.id, idUsuarioB: carla.id } });
  assert.match((await llamar(lectura, 'leer_privado', { idConversacion: ajena.id })).error, /^NOT_PARTICIPANT/);
});

const enMinutos = (minutos) => new Date(Date.now() + minutos * 60_000).toISOString();
const liberarAgentes = () => prisma.tokenAgente.updateMany({ where: { idUsuario: ana.id }, data: { fechaRevocacion: new Date() } });

test('resumir_canal devuelve los mensajes de las últimas horas del más viejo al más nuevo', async () => {
  await liberarAgentes();
  const resumen = await prisma.canal.create({ data: { idComunidad: comunidad.id, nombre: 'resumen', posicion: 2 } });
  await prisma.mensaje.create({ data: { idCanal: resumen.id, idAutor: beto.id, contenido: 'viejo', fechaCreacion: new Date(Date.now() - 30 * 3600_000) } });
  await prisma.mensaje.create({ data: { idCanal: resumen.id, idAutor: beto.id, contenido: 'primero', fechaCreacion: new Date(Date.now() - 2 * 3600_000) } });
  await prisma.mensaje.create({ data: { idCanal: resumen.id, idAutor: ana.id, contenido: 'segundo' } });
  const cliente = await conectar((await crearAgente(ana)).token);
  const r = await llamar(cliente, 'resumir_canal', { idCanal: resumen.id });
  assert.equal(r.cantidad, 2);
  assert.equal(r.completo, true);
  assert.match(r.mensajes, /beto_agentes: primero\n.*ana_agentes: segundo$/);
  assert.match((await llamar(cliente, 'resumir_canal', { idCanal: secreto.id })).error, /^CHANNEL_/);
});

test('recordatorios: crear, listar, cancelar y respetar permisos y tope', async () => {
  await liberarAgentes();
  const lectura = await conectar((await crearAgente(ana)).token);
  const creado = await llamar(lectura, 'crear_recordatorio', { texto: 'tomar agua', cuando: enMinutos(30) });
  assert.deepEqual(creado.destino, { tipo: 'yo' });
  assert.match((await llamar(lectura, 'crear_recordatorio', { texto: 'x', cuando: enMinutos(0) })).error, /^INVALID_REMINDER_DATE/);
  assert.match((await llamar(lectura, 'crear_recordatorio', { texto: 'x', cuando: enMinutos(5), idCanal: general.id })).error, /^AGENT_CANNOT_SEND/);
  const envio = await conectar((await crearAgente(ana, { permiso: 'enviar' })).token);
  assert.match((await llamar(envio, 'crear_recordatorio', { texto: 'x', cuando: enMinutos(5), idConversacion: 1 })).error, /^AGENT_NO_PRIVATE/);
  assert.match((await llamar(envio, 'crear_recordatorio', { texto: 'x', cuando: enMinutos(5), idCanal: secreto.id })).error, /^CHANNEL_|^NO_/);
  const enCanal = await llamar(envio, 'crear_recordatorio', { texto: 'reunión en 5', cuando: enMinutos(5), idCanal: general.id });
  assert.equal(enCanal.destino.nombre, 'general');
  const lista = await llamar(lectura, 'mis_recordatorios');
  assert.deepEqual(lista.map((r) => r.id), [enCanal.id, creado.id]);
  assert.deepEqual(await llamar(lectura, 'cancelar_recordatorio', { idRecordatorio: creado.id }), { cancelado: creado.id });
  assert.match((await llamar(lectura, 'cancelar_recordatorio', { idRecordatorio: creado.id })).error, /^REMINDER_NOT_FOUND/);
  await prisma.recordatorio.createMany({ data: Array.from({ length: 19 }, () => ({ idUsuario: ana.id, texto: 'relleno', fechaAviso: new Date(Date.now() + 3600_000) })) });
  assert.match((await llamar(lectura, 'crear_recordatorio', { texto: 'uno más', cuando: enMinutos(10) })).error, /^REMINDER_LIMIT/);
  await prisma.recordatorio.deleteMany({ where: { idUsuario: ana.id } });
});

test('los recordatorios vencidos llegan como notificación o como mensaje vía agente', async () => {
  await liberarAgentes();
  const { revisarRecordatorios } = await import('../src/services/remindersService.js');
  const { agente } = await crearAgente(ana, { permiso: 'enviar' });
  const pasado = new Date(Date.now() - 1000);
  const aMi = await prisma.recordatorio.create({ data: { idUsuario: ana.id, idTokenAgente: agente.id, texto: 'llamar a mamá', fechaAviso: pasado } });
  const alCanal = await prisma.recordatorio.create({ data: { idUsuario: ana.id, idTokenAgente: agente.id, texto: 'arranca la reunión', fechaAviso: pasado, idCanal: general.id } });
  const futuro = await prisma.recordatorio.create({ data: { idUsuario: ana.id, idTokenAgente: agente.id, texto: 'después', fechaAviso: new Date(Date.now() + 3600_000) } });
  await revisarRecordatorios();
  await revisarRecordatorios();
  await drainEffects();
  const avisos = await request('/notifications', { cookie: ana.cookie });
  const aviso = avisos.body.items.filter((n) => n.tipo === 'recordatorio' && n.referencia === aMi.id);
  assert.equal(aviso.length, 1);
  assert.equal(aviso[0].contexto.nombre, 'llamar a mamá');
  const enviados = await prisma.mensaje.findMany({ where: { idCanal: general.id, contenido: 'arranca la reunión' } });
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].viaAgente, true);
  assert.notEqual((await prisma.recordatorio.findUnique({ where: { id: alCanal.id } })).fechaEnvio, null);
  assert.equal((await prisma.recordatorio.findUnique({ where: { id: futuro.id } })).fechaEnvio, null);

  assert.equal((await request(`/users/me/agentes/${agente.id}`, { method: 'DELETE', cookie: ana.cookie })).status, 204);
  assert.notEqual((await prisma.recordatorio.findUnique({ where: { id: futuro.id } })).fechaCancelacion, null);
});
