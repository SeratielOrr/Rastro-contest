// Módulo puro: diferencias por persona entre dos brazos de eventos.
const ACCIONES = new Set([
  'expose', 'read', 'ignore', 'observe', 'leave', 'intent', 'shift',
  'comment', 'reply', 'criticize', 'ask', 'defend', 'share', 'recommend',
  'like', 'dislike',
]);

// Igualdad de decisión: no importan texto, id, hilo, postura ni parent.
const mismaDecision = (x, y) =>
  x.round === y.round && x.action === y.action &&
  x.stage === y.stage && x.reason === y.reason;

// Agrupa por persona conservando el orden de encuentro y el límite de ronda.
const porPersona = (eventos, limite) => {
  const mapa = new Map();
  for (const e of eventos) {
    if (limite != null && e.round > limite) continue;
    if (!ACCIONES.has(e.action)) continue;
    if (!mapa.has(e.person)) mapa.set(e.person, []);
    mapa.get(e.person).push(e);
  }
  return mapa;
};

export function differences(a, b, round) {
  const ga = porPersona(a, round);
  const gb = porPersona(b, round);
  const filas = [];

  for (const person of new Set([...ga.keys(), ...gb.keys()])) {
    const sa = ga.get(person) || [];
    const sb = gb.get(person) || [];
    const n = Math.max(sa.length, sb.length);
    for (let i = 0; i < n; i++) {
      const left = sa[i] || null;
      const right = sb[i] || null;
      if (left && right && mismaDecision(left, right)) continue;
      const rondas = [left, right].filter(Boolean).map((e) => e.round);
      filas.push({ person, firstRound: Math.min(...rondas), left, right });
      break;
    }
  }

  // Orden lexicográfico simple por ID de persona.
  filas.sort((x, y) => (x.person < y.person ? -1 : x.person > y.person ? 1 : 0));
  return filas;
}