'use strict';

const { BrowserWindow } = require('electron');
const state = require('./state');

/**
 * @param {import('electron').IpcMain} ipcMain
 */
function registerWindowChromeIpc(ipcMain) {
  ipcMain.handle('window-chrome', (_, action) => {
    const win =
      state.mainWindow && !state.mainWindow.isDestroyed()
        ? state.mainWindow
        : BrowserWindow.getFocusedWindow();
    if (!win) return { ok: false };
    switch (action) {
      case 'minimize':
        win.minimize();
        return { ok: true };
      case 'maximize-toggle':
        if (win.isMaximized()) win.unmaximize();
        else win.maximize();
        return { ok: true, maximized: win.isMaximized() };
      case 'close':
        win.close();
        return { ok: true };
      case 'state':
        return { ok: true, maximized: win.isMaximized() };
      default:
        return { ok: false };
    }
  });
}

module.exports = { registerWindowChromeIpc };
