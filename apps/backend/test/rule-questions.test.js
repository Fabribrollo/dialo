import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleKey, ruleQuestion } from '../src/utils/messageModeration.js';
import { readFileSync } from 'node:fs';

test('la clave ignora mayúsculas, tildes y espacios de más', () => {
  assert.equal(ruleKey('  Política '), 'politica');
  assert.equal(ruleKey('Marcas   de ROPA'), 'marcas de ropa');
});

test('sin pregunta guardada se usa la pregunta base', () => {
  assert.equal(ruleQuestion({ descripcion: 'tenis', pregunta: null }), '¿El mensaje contiene tenis?');
  assert.equal(ruleQuestion({ descripcion: 'tenis', pregunta: '¿Habla del tenis como deporte?' }), '¿Habla del tenis como deporte?');
});

test('las reglas sugeridas del front tienen pregunta en la base', () => {
  const front = readFileSync(new URL('../../frontend/src/pages/CommunityModerationPage.jsx', import.meta.url), 'utf8');
  const sugeridas = JSON.parse(front.match(/const SUGERIDAS = (\[.*?\]);/)[1].replace(/'/g, '"'));
  const migracion = readFileSync(new URL('../prisma/migrations/20261207050000_pregunta_regla_moderacion/migration.sql', import.meta.url), 'utf8');
  for (const regla of sugeridas) assert.ok(migracion.includes(`('${ruleKey(regla)}', '`), regla);
});
