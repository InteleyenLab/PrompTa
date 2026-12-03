# -*- coding: utf-8 -*-
"""Ensambla extension/sidepanel.js a partir del motor de work/app.js con las funciones de inyección y UI para SidePanel."""
import io, os

BASE = os.path.dirname(os.path.abspath(__file__))
APP_JS = os.path.join(BASE, 'work', 'app.js')
OUT_JS = os.path.join(BASE, 'extension', 'sidepanel.js')

with io.open(APP_JS, 'r', encoding='utf-8') as f:
    src = f.read()

# Extraer el motor determinista completo entre los marcadores
start_motor = src.index('/* ===== MOTOR INICIO ===== */')
end_motor = src.index('/* ===== MOTOR FIN ===== */') + len('/* ===== MOTOR FIN ===== */')
motor_code = src[start_motor:end_motor]

# Extraer prompts para IA y normalizadores
start_ai = src.index('/* ==========================================================================\n   PROMPTS PARA LA IA Y NORMALIZADORES DE SALIDA')
end_ai = src.index('/* ---------- Render y edición de bloques ---------- */')
ai_code = src[start_ai:end_ai]

# Extraer el módulo de plantillas
start_tpl = src.index('/* ==========================================================================\n   SISTEMA DE «MIS PLANTILLAS» CON LOCALSTORAGE')
end_tpl = src.index('// Inicializar el badge del estado de la API')
tpl_code = src[start_tpl:end_tpl]

# Construir sidepanel.js con soporte nativo de SidePanel + Auto-Inyección
extension_js = '''// sidepanel.js - Prompta Copilot Extension (Manifest V3)
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const BLOCK_LABELS = { rol: 'Rol', tarea: 'Tarea', contexto: 'Contexto', tono: 'Tono y estilo', formato: 'Formato de salida', restricciones: 'Restricciones y límites' };
const state = { level: 'basic', idea: '', category: 'auto', questions: [], answers: [], index: 0, blocks: [], analysis: null, current: null, phase: 'start', activeTemplate: null, engineMode: 'ai' };

''' + motor_code + '''

''' + ai_code + '''

/* ==========================================================================
   CONFIGURACIÓN DE PROVEEDORES DE IA (CLIENT-SIDE)
   ========================================================================== */
const AI_PROVIDERS = {
  groq: {
    name: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'qwen/qwen3.8-27b'
  },
  openrouter: {
    name: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'anthropic/claude-3.5-sonnet'
  },
  deepseek: {
    name: 'DeepSeek',
    endpoint: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat'
  }
};

function getConfig() {
  try {
    const raw = localStorage.getItem('prompta_config');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    provider: 'groq',
    apiKey: '',
    model: 'qwen/qwen3.8-27b'
  };
}

function saveConfig(cfg) {
  try {
    localStorage.setItem('prompta_config', JSON.stringify(cfg));
  } catch (_) {}
}

function isModelReady() {
  const cfg = getConfig();
  return Boolean(cfg.apiKey && cfg.apiKey.trim().length > 5);
}

async function runModel(prompt, maxTokens = 1500) {
  const cfg = getConfig();
  const prov = AI_PROVIDERS[cfg.provider] || AI_PROVIDERS.groq;
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + cfg.apiKey.trim()
  };
  const body = {
    model: cfg.model || prov.defaultModel,
    messages: [
      { role: 'system', content: 'Eres un asistente experto en ingeniería de prompts. Responde siempre en español.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.2,
    max_tokens: maxTokens
  };

  const resp = await fetch(prov.endpoint, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error('Error ' + resp.status + ' en ' + prov.name + ': ' + errText);
  }

  const data = await resp.json();
  const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
  return { text, stopReason: (data.choices && data.choices[0] && data.choices[0].finish_reason) || 'stop' };
}

/* ==========================================================================
   RENDERIZADO DE BLOQUES Y EDICIÓN
   ========================================================================== */
function currentText() {
  const blocks = [];
  $$('.pblock').forEach(wrap => {
    const k = wrap.dataset.key;
    const label = BLOCK_LABELS[k] || k;
    const body = (wrap.querySelector('.pblock-body')?.value || '').trim();
    if (body) blocks.push({ key: k, label, lines: body.split('\\n') });
  });
  return composeBlocks(blocks);
}

function renderBlocks(blocks) {
  const host = $('#promptBlocks');
  if (!host) return;
  host.innerHTML = '';
  blocks.forEach(block => {
    const wrap = document.createElement('div');
    wrap.className = 'pblock';
    wrap.dataset.key = block.key;
    const head = document.createElement('div');
    head.className = 'pblock-head';
    head.textContent = block.label || BLOCK_LABELS[block.key] || block.key;
    wrap.appendChild(head);

    const area = document.createElement('textarea');
    area.className = 'pblock-body';
    area.rows = 2;
    area.value = blockBody(block);
    area.addEventListener('input', () => {
      block.lines = area.value.split('\\n');
      fitBlock(area);
      updateMeta();
    });
    wrap.appendChild(area);
    host.appendChild(wrap);
  });
  $$('.pblock-body').forEach(fitBlock);
  updateMeta();
}

function fitBlock(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.max(38, el.scrollHeight) + 'px';
}

function updateMeta() {
  const text = currentText();
  const wc = wordCount(text);
  const tag = $('#savingsTag');
  if (tag) {
    let saved = 3;
    if (wc > 180) saved = 5;
    else if (wc > 100) saved = 4;
    else if (wc < 40) saved = 2;
    tag.textContent = '⚡ Ahorras ~' + saved + ' preguntas de aclaración con este prompt';
  }
}

/* ==========================================================================
   NAVEGACIÓN DE VISTAS
   ========================================================================== */
function show(which) {
  state.phase = which;
  $('#start').classList.toggle('hidden', which !== 'start');
  $('#chat').classList.toggle('hidden', which !== 'chat');
  $('#result').classList.toggle('hidden', which !== 'result');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function selectedLevel(lvl) {
  state.level = lvl;
  $$('.mode-btn').forEach(b => b.classList.toggle('selected', b.dataset.level === lvl));
}

function selectedCategory(cat) {
  state.category = cat;
  $$('.chip').forEach(c => c.classList.toggle('selected', c.dataset.category === cat));
}

$$('.mode-btn').forEach(b => b.addEventListener('click', () => selectedLevel(b.dataset.level)));
$$('.chip').forEach(c => c.addEventListener('click', () => selectedCategory(c.dataset.category)));

function setStatus(id, text, kind = '') {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'status-msg' + (kind ? ' ' + kind : '');
}

/* ==========================================================================
   FLUJO DE GENERACIÓN Y PREGUNTAS
   ========================================================================== */
function renderQuestion() {
  const count = state.questions.length;
  const q = state.questions[state.index];
  const qText = typeof q === 'string' ? q : (q && q.text ? q.text : String(q || ''));
  $('#progress').textContent = 'Pregunta ' + (state.index + 1) + ' de ' + count;
  $('#rawSummary').textContent = state.idea;
  $('#questionText').textContent = qText;
  $('#answer').value = '';
  setStatus('#chatStatus', '');
  show('chat');
}

function renderResult(kind, blocks) {
  if (state.activeTemplate) {
    applyTemplateToBlocks(blocks, state.activeTemplate);
  }
  state.blocks = blocks;
  const basic = kind === 'basic';
  $('#backResult').textContent = basic ? '← Volver a la solicitud' : '← Volver a las preguntas';

  const origComp = $('#compareOriginalText');
  if (origComp) origComp.textContent = state.idea || 'Sin texto inicial.';
  const structComp = $('#compareStructuredText');
  if (structComp) structComp.textContent = composeBlocks(blocks);

  if ($('#saveTemplatePanel')) $('#saveTemplatePanel').classList.add('hidden');
  if ($('#refinePanel')) $('#refinePanel').classList.add('hidden');
  show('result');
  renderBlocks(blocks);
  setStatus('#resultStatus', 'Prompt listo para inyectar o copiar.', 'ok');
}

async function begin(forceLocal = false) {
  state.idea = $('#idea').value.trim();
  if (!state.idea) { setStatus('#startStatus', 'Escribe tu solicitud rápida.', 'error'); $('#idea').focus(); return; }
  if (wordCount(state.idea) < 3) { setStatus('#startStatus', 'Añade un poco más de detalle.', 'error'); return; }
  setStatus('#startStatus', '');

  const ready = !forceLocal && isModelReady();
  state.engineMode = ready ? 'ai' : 'local';

  if (ready) {
    if (state.level === 'basic') {
      setStatus('#startStatus', 'Generando con IA…', 'working');
      $('#startBtn').disabled = true;
      try {
        const r = await runModel(structuredPrompt(), 1400);
        const norm = normalizePrompt(r.text);
        renderResult('basic', norm.blocks.length ? norm.blocks : [{ key: 'tarea', label: 'Tarea', lines: [r.text] }]);
      } catch (e) {
        // Fallback local en caso de error de red
        const a = analyze(state.idea, state.category);
        state.analysis = a;
        renderResult('basic', buildPrompt(a));
      } finally {
        $('#startBtn').disabled = false;
      }
      return;
    }

    state.questions = [];
    state.answers = [];
    state.index = 0;
    const count = state.level === 'guided' ? 3 : 5;
    show('chat');
    setStatus('#chatStatus', 'Preparando preguntas…', 'working');
    try {
      const r = await runModel(contextualQuestionPrompt(count), 1000);
      state.questions = parseQuestions(r.text, count);
      renderQuestion();
    } catch (_) {
      const a = analyze(state.idea, state.category);
      state.analysis = a;
      state.questions = buildQuestions(a, state.level).slice(0, count);
      renderQuestion();
    }
    return;
  }

  // Motor determinista local
  const a = analyze(state.idea, state.category);
  state.analysis = a;
  state.current = a;
  if (state.level === 'basic') {
    state.questions = [];
    state.answers = [];
    renderResult('basic', buildPrompt(a));
    return;
  }
  const qPool = buildQuestions(a, state.level);
  state.questions = qPool.slice(0, state.level === 'guided' ? 3 : 6);
  state.answers = [];
  state.index = 0;
  renderQuestion();
}

function submitAnswer(value) {
  const answer = typeof value === 'string' ? value : $('#answer').value.trim();
  state.answers[state.index] = answer;
  state.index++;
  if (state.index < state.questions.length) { renderQuestion(); return; }
  finishPrompt();
}

async function finishPrompt() {
  show('chat');
  setStatus('#chatStatus', 'Integrando respuestas…', 'working');
  if (state.engineMode === 'ai' && isModelReady()) {
    try {
      const r = await runModel(finalPromptRequest(), 1600);
      const norm = normalizePrompt(r.text);
      renderResult('final', norm.blocks.length ? norm.blocks : [{ key: 'tarea', label: 'Tarea', lines: [r.text] }]);
      return;
    } catch (_) {}
  }
  const merged = mergeAnswers(state.analysis, state.questions, state.answers);
  state.current = merged;
  renderResult('final', buildPrompt(merged));
}

function finishWithWhatWeHave() {
  const curVal = $('#answer') ? $('#answer').value.trim() : '';
  if (curVal) state.answers[state.index] = curVal;
  finishPrompt();
}

$('#startBtn').addEventListener('click', () => begin(false));
$('#answerBtn').addEventListener('click', () => submitAnswer());
$('#dontKnowBtn').addEventListener('click', () => submitAnswer('__DONTKNOW__'));
$('#skipBtn').addEventListener('click', () => submitAnswer(''));
$('#finishWithCurrentBtn').addEventListener('click', finishWithWhatWeHave);
$('#jumpToResultBtn').addEventListener('click', finishWithWhatWeHave);
$('#backStart').addEventListener('click', () => show('start'));
$('#backResult').addEventListener('click', () => {
  if (state.level === 'basic') show('start');
  else { state.index = Math.max(0, state.questions.length - 1); renderQuestion(); }
});
$('#brandHome').addEventListener('click', e => { e.preventDefault(); show('start'); });

/* ==========================================================================
   AUTO-INYECCIÓN EN EL CHAT (LA FEATURE ESTRELLA DE LA EXTENSIÓN)
   ========================================================================== */
function injectTextIntoPage(text) {
  const host = window.location.hostname.toLowerCase();
  let target = null;
  let platform = 'Navegador';

  // 1. Detección especializada por plataforma de IA
  if (host.includes('chatgpt.com') || host.includes('openai.com')) {
    platform = 'ChatGPT';
    target = document.querySelector('#prompt-textarea, div[contenteditable="true"]#prompt-textarea, div[contenteditable="true"][data-placeholder], form div[contenteditable="true"], form textarea');
  } else if (host.includes('claude.ai')) {
    platform = 'Claude';
    target = document.querySelector('div[contenteditable="true"].ProseMirror, div.ProseMirror, fieldset div[contenteditable="true"], div[contenteditable="true"]');
  } else if (host.includes('gemini.google.com')) {
    platform = 'Gemini';
    target = document.querySelector('rich-textarea div[contenteditable="true"], div[contenteditable="true"][aria-label], div[contenteditable="true"]');
  } else if (host.includes('deepseek.com')) {
    platform = 'DeepSeek';
    target = document.querySelector('textarea#chat-input, textarea[placeholder*="DeepSeek"], textarea[placeholder], textarea');
  } else if (host.includes('perplexity.ai')) {
    platform = 'Perplexity';
    target = document.querySelector('textarea[placeholder], textarea');
  } else if (host.includes('copilot.microsoft.com') || host.includes('bing.com')) {
    platform = 'Copilot';
    target = document.querySelector('#searchbox, textarea[placeholder], div[contenteditable="true"]');
  }

  // 2. Fallback para Prompta web o aplicaciones locales (localhost)
  if (!target && (host.includes('localhost') || host.includes('127.0.0.1'))) {
    target = document.querySelector('#idea, textarea, div[contenteditable="true"]');
    if (target) platform = 'Prompta Local';
  }

  // 3. Fallbacks universales (Notion, Google Docs, Word Online, Gmail, Slack)
  if (!target) {
    const active = document.activeElement;
    if (active && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && active.type === 'text') || active.isContentEditable)) {
      target = active;
      platform = 'Campo activo';
    } else {
      const editables = [...document.querySelectorAll('div[contenteditable="true"], textarea:not([readonly])')];
      target = editables.find(el => {
        const rect = el.getBoundingClientRect();
        return rect.width > 60 && rect.height > 25 && window.getComputedStyle(el).display !== 'none';
      });
      if (target) platform = 'Editor detectado';
    }
  }

  if (!target) {
    return { success: false, error: 'No se detectó un campo de texto activo en esta pestaña.' };
  }

  target.focus();
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });

  try {
    if (target.isContentEditable || target.getAttribute('contenteditable') === 'true') {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(target);
      selection.removeAllRanges();
      selection.addRange(range);

      let ok = false;
      try {
        ok = document.execCommand('insertText', false, text);
      } catch (_) {
        ok = false;
      }

      if (!ok || !target.textContent.includes(text.slice(0, 15))) {
        try {
          const dt = new DataTransfer();
          dt.setData('text/plain', text);
          const pasteEvt = new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData: dt
          });
          target.dispatchEvent(pasteEvt);
        } catch (_) {}
      }

      if (!target.textContent.includes(text.slice(0, 15))) {
        target.innerHTML = '';
        const lines = text.split('\\n');
        lines.forEach(line => {
          const p = document.createElement('p');
          p.textContent = line || '\\u00A0';
          target.appendChild(p);
        });
      }

      target.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: text }));
      target.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      target.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    } else {
      const proto = target.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (nativeSetter) {
        nativeSetter.call(target, text);
      } else {
        target.value = text;
      }

      target.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      target.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    }

    return { success: true, platform };
  } catch (err) {
    return { success: false, error: err.message || String(err) };
  }
}

async function getActiveWebTab() {
  if (typeof chrome === 'undefined' || !chrome.tabs) return null;
  let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let tab = tabs && tabs.find(t => t.url && !t.url.startsWith('chrome-extension://'));
  if (tab) return tab;

  tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  tab = tabs && tabs.find(t => t.url && !t.url.startsWith('chrome-extension://'));
  if (tab) return tab;

  tabs = await chrome.tabs.query({ active: true });
  tab = tabs && tabs.find(t => t.url && (t.url.startsWith('http://') || t.url.startsWith('https://')));
  return tab || (tabs && tabs[0]);
}

async function injectPromptIntoActiveTab(text) {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    return { success: false, error: 'API de extensión no disponible (prueba en Chrome/Edge).' };
  }

  const tab = await getActiveWebTab();
  if (!tab || !tab.id) {
    return { success: false, error: 'No se encontró la pestaña activa del navegador.' };
  }

  if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:') || tab.url.startsWith('chrome-extension://'))) {
    return { success: false, error: 'No se puede inyectar en páginas internas del navegador. Abre ChatGPT, Claude o Gemini.' };
  }

  // 1. Probar mensaje directo a content.js
  try {
    const msgPromise = new Promise(resolve => {
      chrome.tabs.sendMessage(tab.id, { action: 'INJECT_PROMPT', text }, response => {
        if (chrome.runtime.lastError || !response) {
          resolve(null);
        } else {
          resolve(response);
        }
      });
    });
    const res = await msgPromise;
    if (res && res.success) return res;
  } catch (_) {}

  // 2. Fallback dinámico con executeScript
  if (chrome.scripting) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: injectTextIntoPage,
        args: [text]
      });
      if (results && results[0] && results[0].result) {
        return results[0].result;
      }
    } catch (err) {
      return { success: false, error: err.message || 'Error al inyectar script.' };
    }
  }

  return { success: false, error: 'No se pudo comunicar con el editor de la página.' };
}

async function onInjectClick() {
  const btn = $('#injectBtn');
  const hint = $('#injectHint');
  const text = currentText();
  if (!String(text || '').trim()) {
    setStatus('#resultStatus', 'Aún no hay un prompt para inyectar.', 'error');
    return;
  }

  // Copiar preventivo al portapapeles
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    }
  } catch (_) {}

  btn.disabled = true;
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<span>⏳ Inyectando en la pestaña activa…</span>';

  try {
    const res = await injectPromptIntoActiveTab(text);
    if (res && res.success) {
      btn.classList.add('injected-success');
      btn.innerHTML = '<span>✓ ¡Inyectado en ' + (res.platform || 'el chat') + '!</span>';
      hint.textContent = 'Prompt insertado con éxito en ' + res.platform + '. Ya puedes presionar Enter.';
      setStatus('#resultStatus', 'Prompt insertado con éxito.', 'ok');
    } else {
      btn.innerHTML = '<span>⚠️ No se detectó chat</span>';
      const errMsg = res && res.error ? res.error : 'Abre ChatGPT, Claude o Gemini en la pestaña activa.';
      hint.textContent = errMsg + ' (El prompt ya quedó copiado en el portapapeles: pulsa Ctrl+V para pegar).';
      setStatus('#resultStatus', 'Copiado al portapapeles.', 'ok');
    }
  } catch (err) {
    btn.innerHTML = '<span>⚠️ Error de inyección</span>';
    hint.textContent = 'El prompt quedó copiado en el portapapeles: pulsa Ctrl+V para pegar.';
    setStatus('#resultStatus', 'Copiado al portapapeles.', 'ok');
  } finally {
    setTimeout(() => {
      btn.disabled = false;
      btn.classList.remove('injected-success');
      btn.innerHTML = originalHtml;
      hint.textContent = 'Inserta el prompt en ChatGPT, Claude, Gemini o cualquier chat activo sin copiar ni pegar.';
    }, 2400);
  }
}

$('#injectBtn').addEventListener('click', onInjectClick);

/* ==========================================================================
   COPIAR Y REFINAR
   ========================================================================== */
async function copyPrompt() {
  const text = currentText();
  if (!String(text || '').trim()) { setStatus('#resultStatus', 'Aún no hay prompt para copiar.', 'error'); return; }
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch (_) {}
  const btn = $('#copyBtn');
  btn.textContent = ok ? '✓ Copiado' : 'No se pudo copiar';
  setStatus('#resultStatus', ok ? 'Prompt copiado al portapapeles.' : 'Error al copiar.', ok ? 'ok' : 'error');
  setTimeout(() => { btn.textContent = '📋 Copiar'; }, 1800);
}

$('#copyBtn').addEventListener('click', copyPrompt);
$('#refineToggle').addEventListener('click', () => $('#refinePanel').classList.toggle('hidden'));
$('#cancelRefine').addEventListener('click', () => $('#refinePanel').classList.add('hidden'));
$('#applyRefine').addEventListener('click', async () => {
  const note = $('#refineInput').value.trim();
  if (!note) { setStatus('#resultStatus', 'Indica el ajuste.', 'error'); return; }
  const base = state.current || state.analysis;
  if (!base) return;
  const res = applyRefine(base, note);
  state.current = res.analysis;
  renderBlocks(buildPrompt(res.analysis));
  $('#refineInput').value = '';
  $('#refinePanel').classList.add('hidden');
  setStatus('#resultStatus', 'Ajuste aplicado con éxito.', 'ok');
});

$('#newBtn').addEventListener('click', () => {
  state.idea = ''; state.questions = []; state.answers = []; state.index = 0; state.blocks = [];
  $('#idea').value = ''; $('#answer').value = ''; $('#promptBlocks').innerHTML = '';
  selectedCategory('auto'); selectedLevel('basic');
  setStatus('#startStatus', ''); setStatus('#resultStatus', '');
  updateTemplateUI();
  show('start');
});

''' + tpl_code + '''

/* ==========================================================================
   GESTIÓN DEL MODAL DE CONFIGURACIÓN
   ========================================================================== */
$('#openConfigBtn').addEventListener('click', () => {
  const cfg = getConfig();
  $('#cfgProvider').value = cfg.provider || 'groq';
  $('#cfgApiKey').value = cfg.apiKey || '';
  $('#cfgModel').value = cfg.model || '';
  setStatus('#configStatus', '');
  $('#configModal').classList.remove('hidden');
});

$('#closeConfigBtn').addEventListener('click', () => $('#configModal').classList.add('hidden'));

$('#saveConfigBtn').addEventListener('click', () => {
  const provider = $('#cfgProvider').value;
  const apiKey = $('#cfgApiKey').value.trim();
  const model = $('#cfgModel').value.trim();
  saveConfig({ provider, apiKey, model });
  setStatus('#configStatus', '✓ Configuración guardada en tu navegador.', 'ok');
  setTimeout(() => $('#configModal').classList.add('hidden'), 600);
});

// Inicialización de la extensión
updateTemplateUI();
})();
'''

with io.open(OUT_JS, 'w', encoding='utf-8') as f:
    f.write(extension_js)

print('Escrito:', OUT_JS, len(extension_js), 'bytes')
