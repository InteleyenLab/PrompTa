// content.js - Content Script para Prompta Extension
// Se ejecuta en las pestañas web para permitir inyección directa sin fricción
(() => {
  'use strict';

  function performInjection(text) {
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
        // Para editores ContentEditable (ChatGPT, Claude, Gemini, Notion):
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

        // Si execCommand no se completó, disparar evento ClipboardEvent('paste')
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

        // Si aún no está presente, inserción en párrafos DOM
        if (!target.textContent.includes(text.slice(0, 15))) {
          target.innerHTML = '';
          const lines = text.split('\n');
          lines.forEach(line => {
            const p = document.createElement('p');
            p.textContent = line || '\u00A0';
            target.appendChild(p);
          });
        }

        // Batería de eventos para que React / ProseMirror reconozcan el cambio y activen el botón "Enviar"
        target.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: text }));
        target.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
        target.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      } else {
        // Para <textarea> o <input> (DeepSeek, etc.):
        // Burlar el value-tracker interno de React usando el prototype setter nativo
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

  // Escuchar mensajes provenientes del SidePanel
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request && request.action === 'INJECT_PROMPT') {
      const result = performInjection(request.text || '');
      sendResponse(result);
    }
    return true;
  });

  // Exportar función global por si se ejecuta via executeScript
  window.__promptaInject = performInjection;
})();
