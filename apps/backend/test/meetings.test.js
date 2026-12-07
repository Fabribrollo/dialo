import { drainEffects } from '../src/utils/backgroundEffects.js';
import { resetRateLimits } from '../src/utils/rateLimit.js';
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { PrismaClient } from '@prisma/client';
import { Server } from 'socket.io';
import { applyMigrations } from './migrations.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error('Configura TEST_DATABASE_URL con una base PostgreSQL exclusiva de pruebas');
const schema = `test_agenda_${randomUUID().replaceAll('-', '')}`;
const isolated = new URL(databaseUrl);
isolated.searchParams.set('schema', schema);
if (!isolated.searchParams.has('connection_limit')) isolated.searchParams.set('connection_limit', '5');
process.env.DATABASE_URL = isolated.href;
process.env.DIRECT_URL = isolated.href;
process.env.NODE_ENV = 'production';
process.env.RESEND_API_KEY = '';
process.env.CLOUDINARY_URL = '';

const admin = new PrismaClient({ datasourceUrl: databaseUrl });
let prisma, io, server, baseUrl, revisarAgenda, ana, beto, caro, dani;

async function request(path, { method = 'GET', body, as } = {}) {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method, headers: { ...(as ? { Cookie: as.cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
async function register(nombreUsuario) {
  const r = await request('/auth/register', { method: 'POST', body: { nombreUsuario, nombreVisible: nombreUsuario, correo: `${nombreUsuario}@example.test`, contrasena: 'ClaveDePrueba123' } });
  assert.equal(r.status, 201);
  return { ...r.body.usuario, cookie: r.cookie };
}

before(async () => {
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  await applyMigrations(admin, schema);
  ({ prisma } = await import('../src/prisma/client.js'));
  ({ revisarAgenda } = await import('../src/services/meetingsService.js'));
  const { app } = await import('../src/app.js');
  const { initSockets } = await import('../src/sockets/index.js');
  server = createServer(app); io = new Server(server); initSockets(io);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  ana = await register('ana'); beto = await register('beto'); caro = await register('caro'); dani = await register('dani');
});
beforeEach(async () => {
  resetRateLimits();
  await prisma.comunidad.deleteMany();
  await prisma.notificacion.deleteMany();
});
after(async () => {
  if (io) await new Promise((resolve) => io.close(resolve));
  await drainEffects();
  await prisma?.$disconnect();
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await admin.$disconnect();
});

const inMinutes = (min) => new Date(Date.now() + min * 60000).toISOString();
const member = (c, user, rol = 'INTEGRANTE') => prisma.membresia.create({ data: { idComunidad: c.id, idUsuario: user.id, rol } });
async function setup() {
  const r = await request('/communities', { method: 'POST', as: ana, body: { nombre: 'Club', tipo: 'PRIVADA' } });
  assert.equal(r.status, 201);
  const c = r.body.comunidad;
  await member(c, beto, 'MODERADOR'); await member(c, caro); await member(c, dani);
  const rol = await prisma.rolPersonalizado.create({ data: { idComunidad: c.id, nombre: 'Equipo' } });
  await prisma.membresiaRol.create({ data: { idComunidad: c.id, idUsuario: caro.id, idRol: rol.id } });
  return { c, rol };
}
const base = (c) => `/communities/${c.id}/meetings`;
const create = (c, as, body) => request(base(c), { method: 'POST', as, body: { titulo: 'Daily', fechaInicio: inMinutes(120), ...body } });
const notices = (user) => prisma.notificacion.findMany({ where: { idUsuario: user.id, tipo: 'reunion' }, orderBy: { id: 'asc' } });

test('solo admin agenda hasta que moderacion habilita un rol base o personalizado', async () => {
  const { c, rol } = await setup();
  assert.equal((await create(c, caro)).body.error.code, 'INSUFFICIENT_ROLE');
  assert.equal((await request(`${base(c)}/settings`, { as: beto })).status, 403);
  assert.equal((await request(`${base(c)}/settings`, { method: 'PUT', as: ana, body: { roles: ['ADMIN'], rolesPersonalizados: [] } })).status, 400);
  const otra = await request('/communities', { method: 'POST', as: dani, body: { nombre: 'Otra', tipo: 'PRIVADA' } });
  const ajena = await prisma.rolPersonalizado.create({ data: { idComunidad: otra.body.comunidad.id, nombre: 'Ajeno' } });
  assert.equal((await request(`${base(c)}/settings`, { method: 'PUT', as: ana, body: { roles: [], rolesPersonalizados: [ajena.id] } })).body.error.code, 'ROLE_NOT_FOUND');

  const saved = await request(`${base(c)}/settings`, { method: 'PUT', as: ana, body: { roles: ['MODERADOR'], rolesPersonalizados: [rol.id] } });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.roles, ['MODERADOR']);
  assert.deepEqual(saved.body.rolesPersonalizados, [rol.id]);
  assert.deepEqual(saved.body.disponibles, [{ id: rol.id, nombre: 'Equipo' }]);

  const perms = async (u) => (await request(`/communities/${c.id}`, { as: u })).body.comunidad.misPermisos;
  assert.ok((await perms(beto)).includes('AGENDAR_REUNIONES'));
  assert.ok((await perms(caro)).includes('AGENDAR_REUNIONES'));
  assert.ok(!(await perms(dani)).includes('AGENDAR_REUNIONES'));
  assert.equal((await create(c, caro)).status, 201);
  assert.equal((await create(c, dani)).status, 403);
  assert.equal((await request(base(c), { as: dani })).body.puedoAgendar, false);
});

test('la audiencia por rol decide quien la ve y a quien le llega el aviso', async () => {
  const { c, rol } = await setup();
  const voz = await prisma.canal.create({ data: { idComunidad: c.id, nombre: 'Sala', tipo: 'VOZ' } });
  const texto = await prisma.canal.create({ data: { idComunidad: c.id, nombre: 'general' } });
  assert.equal((await create(c, ana, { fechaInicio: inMinutes(-5) })).body.error.code, 'MEETING_IN_PAST');
  assert.equal((await create(c, ana, { idCanal: texto.id })).body.error.code, 'NOT_A_CALL_CHANNEL');
  assert.equal((await create(c, ana, { audiencia: { todos: false, roles: [], rolesPersonalizados: [] } })).status, 400);
  assert.equal((await create(c, ana, { recordatorioMinutos: 7 })).status, 400);

  const r = await create(c, ana, { titulo: 'Planificacion', descripcion: 'Traer ideas', idCanal: voz.id, duracionMinutos: 90, audiencia: { todos: false, roles: ['MODERADOR'], rolesPersonalizados: [rol.id] } });
  assert.equal(r.status, 201);
  const reunion = r.body.reunion;
  assert.equal(reunion.canal.nombre, 'Sala');
  assert.deepEqual(reunion.audiencia, { todos: false, roles: ['MODERADOR'], rolesPersonalizados: [{ id: rol.id, nombre: 'Equipo' }] });
  assert.equal(new Date(reunion.fechaFin) - new Date(reunion.fechaInicio), 90 * 60000);

  for (const u of [beto, caro]) {
    const [n] = await notices(u);
    assert.equal(n.distincion, 'nueva');
    assert.equal(n.referencia, reunion.id);
    assert.equal((await request(base(c), { as: u })).body.items.length, 1);
  }
  assert.equal((await notices(dani)).length, 0);
  assert.equal((await notices(ana)).length, 0);
  assert.equal((await request(base(c), { as: dani })).body.items.length, 0);
  assert.equal((await request(`${base(c)}/${reunion.id}/attendance`, { method: 'PUT', as: dani, body: { asiste: true } })).status, 404);

  const list = await request('/notifications', { as: caro });
  const item = list.body.items.find((n) => n.tipo === 'reunion');
  assert.equal(item.contexto.nombre, 'Planificacion');
  assert.equal(item.contexto.idComunidad, c.id);
  assert.equal(item.contexto.canal.id, voz.id);

  // Sumar a todos avisa solo a quienes se agregan.
  const edit = await request(`${base(c)}/${reunion.id}`, { method: 'PATCH', as: ana, body: { audiencia: { todos: true } } });
  assert.equal(edit.status, 200);
  assert.equal((await notices(dani)).length, 1);
  assert.equal((await notices(caro)).length, 1);
});

test('editar, asistir, recordatorio, inicio y cancelacion', async () => {
  const { c } = await setup();
  const r = await create(c, ana, { fechaInicio: inMinutes(60), recordatorioMinutos: 15 });
  const id = r.body.reunion.id;
  assert.equal((await request(`${base(c)}/${id}`, { method: 'PATCH', as: beto, body: { titulo: 'X' } })).body.error.code, 'INSUFFICIENT_ROLE');
  assert.equal((await request(`${base(c)}/${id}/attendance`, { method: 'PUT', as: caro, body: { asiste: true } })).body.reunion.miAsistencia, true);
  const dijoNo = await request(`${base(c)}/${id}/attendance`, { method: 'PUT', as: dani, body: { asiste: false } });
  assert.equal(dijoNo.body.reunion.asistentes, 1);

  // Todavia falta para el recordatorio.
  await revisarAgenda(new Date(Date.now() + 30 * 60000));
  assert.equal((await notices(caro)).length, 1);
  await revisarAgenda(new Date(Date.now() + 46 * 60000));
  await revisarAgenda(new Date(Date.now() + 47 * 60000));
  assert.deepEqual((await notices(caro)).map((n) => n.distincion), ['nueva', 'recordatorio']);
  assert.deepEqual((await notices(dani)).map((n) => n.distincion), ['nueva']);

  // Cambiar la hora avisa y vuelve a programar el recordatorio.
  const moved = await request(`${base(c)}/${id}`, { method: 'PATCH', as: ana, body: { fechaInicio: inMinutes(180) } });
  assert.equal(moved.status, 200);
  assert.equal((await notices(caro)).at(-1).distincion, 'cambio');
  await revisarAgenda(new Date(Date.now() + 170 * 60000));
  assert.equal((await notices(caro)).at(-1).distincion, 'recordatorio');
  await revisarAgenda(new Date(Date.now() + 181 * 60000));
  assert.equal((await notices(caro)).at(-1).distincion, 'inicio');
  assert.equal((await notices(beto)).filter((n) => n.distincion === 'inicio').length, 1);

  const second = await create(c, ana, { fechaInicio: inMinutes(300) });
  assert.equal((await request(`${base(c)}/${second.body.reunion.id}`, { method: 'DELETE', as: caro })).status, 403);
  assert.equal((await request(`${base(c)}/${second.body.reunion.id}`, { method: 'DELETE', as: ana })).status, 204);
  assert.equal((await notices(caro)).at(-1).distincion, 'cancelada');
  assert.equal((await request(base(c), { as: caro })).body.items.some((m) => m.id === second.body.reunion.id), false);
  assert.equal((await request(`${base(c)}/${second.body.reunion.id}`, { method: 'DELETE', as: ana })).status, 404);
  await drainEffects();
  const log = await prisma.auditoria.findMany({ where: { idComunidad: c.id } });
  assert.ok(log.some((l) => l.accion.endsWith('reuniones')));
  assert.ok(!log.some((l) => l.idActor === caro.id));
});
