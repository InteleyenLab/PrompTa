'use strict';
const assert = require('assert');

// 1. Verificación de proveedores y configuración
const PROVIDERS = {
  groq: {
    name: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768']
  },
  openrouter: {
    name: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    models: ['meta-llama/llama-3.3-70b-instruct', 'deepseek/deepseek-chat', 'google/gemini-2.0-flash-exp:free']
  },
  deepseek: {
    name: 'DeepSeek',
    url: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner']
  }
};

assert.ok(PROVIDERS.groq && PROVIDERS.openrouter && PROVIDERS.deepseek);
console.log('  ok  Proveedores configurados correctamente');

// 2. Parser de preguntas de aclaración (JSON y fallback resiliente)
function parseQuestions(text, count) {
  let raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let list = null;
  try {
    const val = JSON.parse(raw);
    list = Array.isArray(val) ? val : (val && val.questions);
  } catch (_) {
    const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        const val = JSON.parse(raw.slice(a, b + 1));
        list = Array.isArray(val) ? val : (val && val.questions);
      } catch (__) {}
    }
  }

  // Fallback si la IA devolvió una lista con viñetas o numerada
  if (!Array.isArray(list) || !list.length) {
    const lines = raw.split('\n')
      .map(l => l.replace(/^\s*(?:\d+[.)]|\*|-|•)\s*/, '').trim())
      .filter(l => l.endsWith('?') || l.startsWith('¿') || l.length > 10);
    if (lines.length >= count) {
      list = lines.slice(0, count);
    }
  }

  if (!Array.isArray(list)) throw new Error('No se pudieron extraer las preguntas');
  const res = list.map(x => typeof x === 'string' ? x : (x && x.question ? x.question : '')).filter(Boolean);
  return res.slice(0, count);
}

const jsonSample = '```json\n{"questions":["¿Cuál es el público objetivo?","¿Qué extensión máxima buscas?"]}\n```';
const q1 = parseQuestions(jsonSample, 2);
assert.strictEqual(q1.length, 2);
assert.strictEqual(q1[0], '¿Cuál es el público objetivo?');
console.log('  ok  parseQuestions con JSON');

const listSample = '1. ¿Cuál es el presupuesto?\n2. ¿Qué colores de gorra se venden?';
const q2 = parseQuestions(listSample, 2);
assert.strictEqual(q2.length, 2);
assert.strictEqual(q2[1], '¿Qué colores de gorra se venden?');
console.log('  ok  parseQuestions con lista numerada de fallback');

// 3. Normalizador de bloques
const BLOCK_ORDER = ['rol', 'tarea', 'contexto', 'tono', 'formato', 'restricciones'];
const BLOCK_LABELS = {
  rol: 'Rol',
  tarea: 'Tarea',
  contexto: 'Contexto',
  tono: 'Tono y estilo',
  formato: 'Formato de salida',
  restricciones: 'Restricciones y límites'
};
const BLOCK_ALIASES = {
  rol: ['rol', 'rol o persona', 'persona', 'rol y persona', 'perfil', 'perfil profesional'],
  tarea: ['tarea', 'tarea u objetivo', 'objetivo', 'encargo', 'mision', 'instruccion'],
  contexto: ['contexto', 'contexto e informacion base', 'informacion base', 'datos', 'datos de contexto', 'contexto y datos', 'antecedentes', 'informacion del producto'],
  tono: ['tono y estilo', 'tono', 'estilo', 'tono de voz', 'voz y tono', 'estilo y tono', 'tono, estilo y publico', 'tono y publico', 'estilo y publico'],
  formato: ['formato de salida', 'formato', 'salida', 'formato del resultado', 'estructura de salida', 'formato y estructura', 'formato y restricciones', 'formato de salida y restricciones', 'formato y limites', 'formato de respuesta'],
  restricciones: ['restricciones y limites', 'restricciones', 'limites', 'reglas', 'condiciones', 'restricciones y reglas', 'reglas y restricciones', 'condiciones y restricciones', 'lo que debe evitar']
};
const aliasIndex = (() => {
  const map = new Map();
  Object.keys(BLOCK_ALIASES).forEach(k => BLOCK_ALIASES[k].forEach(a => map.set(a, k)));
  return map;
})();

const stripAccents = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function cleanName(val) {
  return stripAccents(val).toLowerCase().replace(/[`*_#>]/g, '').replace(/^\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim();
}
function matchHeading(line) {
  let text = String(line || '').trim();
  if (!text || /^```/.test(text)) return null;
  const match = text.match(/^#{1,6}\s*(.*?)(?::|$)/) || text.match(/^(?:[-•*+]|\d+[.)])\s*(.*?)(?::|$)/) || text.match(/^(.*?):/);
  if (match) {
    const rawHead = cleanName(match[1]);
    if (aliasIndex.has(rawHead)) {
      const rest = text.slice(match[0].length).trim();
      return { key: aliasIndex.get(rawHead), rest };
    }
  }
  return null;
}

function normalizePrompt(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n');
  const groups = new Map();
  let current = null;
  text.split('\n').forEach(rawLine => {
    const line = rawLine.replace(/\t/g, ' ').replace(/[ \t]+$/, '');
    if (/^\s*```/.test(line)) return;
    const head = matchHeading(line);
    if (head) {
      if (!groups.has(head.key)) groups.set(head.key, []);
      current = groups.get(head.key);
      if (head.rest) current.push(head.rest);
      return;
    }
    if (current) current.push(line);
  });
  const blocks = [];
  BLOCK_ORDER.forEach(key => {
    if (!groups.has(key)) return;
    const lines = groups.get(key).filter(l => l.trim().length > 0);
    if (!lines.length) return;
    blocks.push({ key, label: BLOCK_LABELS[key], lines });
  });
  return { blocks, raw: text.trim() };
}

const aiText = `Rol: Actúa como copywriter creativo.
Tarea: Redacta un post para Instagram.
Contexto: Tienda de ropa en Bogotá.
Tono y estilo: Juvenil y fresco.
Formato de salida: Máximo 3 líneas con gancho inicial.
Restricciones y límites: No inventes precios ni uses mayúsculas sostenidas.`;

const norm = normalizePrompt(aiText);
assert.strictEqual(norm.blocks.length, 6);
assert.strictEqual(norm.blocks[0].key, 'rol');
assert.strictEqual(norm.blocks[5].key, 'restricciones');
console.log('  ok  normalizePrompt reconoce los 6 bloques de la IA');

console.log('\nTODAS LAS COMPROBACIONES DE API Y PARSING PASARON.');
