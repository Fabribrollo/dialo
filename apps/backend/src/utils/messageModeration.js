export const UMBRAL_REGLAS = 0.9;
const MIN_PALABRAS = 1;

export function isTrivialMessage(contenido) {
  const palabras = String(contenido ?? '').trim().split(/\s+/).filter((palabra) => /\p{L}/u.test(palabra));
  return palabras.length < MIN_PALABRAS;
}

export function ruleKey(descripcion) {
  return descripcion.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function ruleQuestion(regla) {
  return regla.pregunta || `¿El mensaje contiene ${regla.descripcion}?`;
}

export function ruleQuestions(reglas) {
  return reglas.map((regla) => ({
    type: 'predicate',
    name: `regla_${regla.id}`,
    instructions: ruleQuestion(regla),
  }));
}

export function brokenRules(reglas, resultado) {
  return reglas.filter((regla) => {
    const probabilidad = resultado?.[`regla_${regla.id}`];
    return typeof probabilidad === 'number' && probabilidad >= UMBRAL_REGLAS;
  });
}
