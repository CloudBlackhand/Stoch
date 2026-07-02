'use strict';

const path = require('path');
const fs = require('fs');
const license = require('../license/validate-local');
const state = require('./state');

function getUserData(app) {
  return app.getPath('userData');
}

function ensureLicensedOrError(app) {
  if (!license.isLicensed(getUserData(app))) {
    return {
      ok: false,
      error:
        'Licença não ativada. Abra Licença no menu lateral e introduza o serial que recebeu com a compra.',
    };
  }
  return null;
}

function getSessionFolder(app, sessionId) {
  const base = getUserData(app);
  if (sessionId === 'session-1') {
    return path.join(base, 'whatsapp-session');
  }
  return path.join(base, 'whatsapp-sessions', sessionId);
}

function getSessionDefs(app) {
  return [
    { id: 'session-1', label: 'WhatsApp', folderPath: () => getSessionFolder(app, 'session-1') },
  ];
}

function getSessionDef(app, sessionId) {
  return getSessionDefs(app).find((d) => d.id === sessionId);
}

function isSessionConnected(sessionId) {
  const e = state.waSessions.get(sessionId);
  return !!(e && e.client);
}

function getConnectedSessionIds(app) {
  return getSessionDefs(app)
    .map((d) => d.id)
    .filter((id) => isSessionConnected(id));
}

async function closeSession(sessionId) {
  const e = state.waSessions.get(sessionId);
  if (!e) return;
  if (e.client) {
    try {
      await e.client.close();
    } catch (_) {}
  }
  state.waSessions.delete(sessionId);
  if (state.mainWindow && !state.mainWindow.isDestroyed()) {
    state.mainWindow.webContents.send('connection', { sessionId, connected: false });
  }
}

async function closeAllSessions() {
  const ids = Array.from(state.waSessions.keys());
  for (const id of ids) {
    await closeSession(id);
  }
}

/**
 * @param {import('electron').IpcMain} ipcMain
 * @param {import('electron').App} app
 */
function registerWhatsAppIpc(ipcMain, app) {
  ipcMain.handle('list-whatsapp-sessions', () => {
    return {
      sessions: getSessionDefs(app).map((def) => ({
        id: def.id,
        label: def.label,
        connected: isSessionConnected(def.id),
      })),
    };
  });

  ipcMain.handle('connect-whatsapp', async (_, opts) => {
    const licErr = ensureLicensedOrError(app);
    if (licErr) return licErr;

    const sessionId = (opts && opts.sessionId) || 'session-1';
    const def = getSessionDef(app, sessionId);
    if (!def) {
      return { ok: false, error: 'Sessão inválida.' };
    }

    let entry = state.waSessions.get(sessionId);
    if (entry && entry.client) {
      return { ok: true, alreadyConnected: true };
    }
    if (entry && entry.connecting) {
      return { ok: false, error: 'Já a conectar esta conta…' };
    }

    state.waSessions.set(sessionId, { client: null, connecting: true });
    entry = state.waSessions.get(sessionId);

    try {
      const wppconnect = require('@wppconnect-team/wppconnect');
      const chromeLauncher = require('chrome-launcher');
      const folder = def.folderPath();
      console.log('[whatsapp-sessions] connecting session', sessionId, 'folder', folder);
      if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder, { recursive: true });
      }

      const wppSessionName = sessionId.replace(/-/g, '_');
      const browserUserDataDir = path.join(folder, wppSessionName);
      console.log('[whatsapp-sessions] userDataDir', browserUserDataDir);

      let chromePath = null;
      try {
        const installations = chromeLauncher.Launcher.getInstallations();
        chromePath = installations && installations[0];
        console.log('[whatsapp-sessions] chrome installations found', installations.length, chromePath);
      } catch (e) {
        console.log('[whatsapp-sessions] chrome-launcher failed', e.message);
      }

      const puppeteerOptions = {
        userDataDir: browserUserDataDir,
      };
      if (chromePath) {
        puppeteerOptions.executablePath = chromePath;
      }

      const client = await wppconnect.create({
        session: wppSessionName,
        headless: true,
        waitForLogin: true,
        autoClose: 600000,
        useChrome: !chromePath,
        folderNameToken: folder,
        puppeteerOptions,
        disableWelcome: true,
        logQR: false,
        updatesLog: false,
        catchQR: (qrCode) => {
          console.log('[whatsapp-sessions] QR received', sessionId, qrCode ? qrCode.slice(0, 20) + '...' : '');
          if (state.mainWindow && !state.mainWindow.isDestroyed()) {
            state.mainWindow.webContents.send('qr', { sessionId, qr: qrCode });
          }
        },
        statusFind: (status) => {
          console.log('[whatsapp-sessions] status', sessionId, status);
          if (state.mainWindow && !state.mainWindow.isDestroyed()) {
            state.mainWindow.webContents.send('status', { sessionId, status });
          }
        },
      });

      console.log('[whatsapp-sessions] connected', sessionId);
      state.waSessions.set(sessionId, { client, connecting: false });
      if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.webContents.send('connection', { sessionId, connected: true, label: def.label });
      }
      return { ok: true };
    } catch (err) {
      console.error('[whatsapp-sessions] connection failed', sessionId, err);
      state.waSessions.delete(sessionId);
      if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.webContents.send('connection', {
          sessionId,
          connected: false,
          error: err.message,
          label: def.label,
        });
      }
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('disconnect-whatsapp', async (_, opts) => {
    const sessionId = opts && opts.sessionId;
    if (sessionId) {
      await closeSession(sessionId);
    } else {
      await closeAllSessions();
    }
    return { ok: true };
  });

  ipcMain.handle('get-connection-status', () => {
    const sessions = getSessionDefs(app).map((def) => ({
      id: def.id,
      label: def.label,
      connected: isSessionConnected(def.id),
    }));
    return {
      connected: sessions.some((s) => s.connected),
      sessions,
    };
  });

}

module.exports = {
  ensureLicensedOrError,
  getSessionDefs,
  getConnectedSessionIds,
  closeAllSessions,
  registerWhatsAppIpc,
};
