const { app, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');

/**
 * @param {() => import('electron').BrowserWindow | null} getMainWindow
 */
function initAutoUpdater(getMainWindow) {
  if (!app.isPackaged) {
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    console.log('[updater] Nova versão disponível:', info.version);
  });

  autoUpdater.on('update-downloaded', (info) => {
    const win = getMainWindow();
    const parent = win && !win.isDestroyed() ? win : null;
    dialog
      .showMessageBox(parent, {
        type: 'info',
        title: 'Atualização pronta',
        message: 'Uma nova versão foi descarregada.',
        detail: `Versão ${info.version} está pronta a instalar. Reinicie a aplicação para concluir a atualização.`,
        buttons: ['Reiniciar agora', 'Mais tarde'],
        defaultId: 0,
        cancelId: 1,
      })
      .then(({ response }) => {
        if (response === 0) {
          autoUpdater.quitAndInstall(false, true);
        }
      })
      .catch(() => {});
  });

  autoUpdater.on('error', (err) => {
    console.warn('[updater]', err && (err.message || String(err)));
  });

  // Atraso leve para não competir com o arranque da janela / sessões
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((e) => {
      console.warn('[updater] Verificação inicial falhou:', e && e.message);
    });
  }, 5000);
}

/**
 * Chamado a partir do IPC de atualizações (manual ou silencioso) para alinhar com latest.yml no GitHub.
 * @returns {Promise<{ ok: boolean, skipped?: boolean, error?: string }>}
 */
function triggerUpdaterCheck() {
  if (!app.isPackaged) {
    return Promise.resolve({ ok: true, skipped: true });
  }
  return autoUpdater
    .checkForUpdates()
    .then(() => ({ ok: true }))
    .catch((e) => ({ ok: false, error: e.message || String(e) }));
}

module.exports = { initAutoUpdater, triggerUpdaterCheck };
