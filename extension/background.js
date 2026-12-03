// background.js - Service Worker para Prompta Manifest V3
'use strict';

// 1. Configurar comportamiento en los eventos del ciclo de vida (cuando el Service Worker ya está activo)
async function setupPanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    try {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } catch (_) {}
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await setupPanelBehavior();
  console.log('Prompta Extensión instalada con éxito.');
});

chrome.runtime.onStartup.addListener(async () => {
  await setupPanelBehavior();
});

// 2. Respaldo directo: al hacer clic en el icono de la extensión, abrir el sidePanel
chrome.action.onClicked.addListener(async (tab) => {
  try {
    const windowId = tab && tab.windowId;
    if (windowId && chrome.sidePanel && chrome.sidePanel.open) {
      await chrome.sidePanel.open({ windowId });
    }
  } catch (_) {}
});

// 3. Manejar atajo de teclado global (Alt + P)
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open_side_panel') {
    try {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const tab = (tabs && tabs[0]) || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      if (tab && tab.windowId && chrome.sidePanel && chrome.sidePanel.open) {
        await chrome.sidePanel.open({ windowId: tab.windowId });
      }
    } catch (_) {}
  }
});
