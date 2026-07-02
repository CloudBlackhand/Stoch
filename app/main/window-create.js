'use strict';

const path = require('path');
const fs = require('fs');
const { BrowserWindow } = require('electron');
const state = require('./state');

const useCustomTitlebar = process.platform === 'win32' || process.platform === 'linux';

function getWindowIconPath(app) {
  const packagedPng = path.join(__dirname, '..', 'assets', 'icon.png');
  if (app.isPackaged && fs.existsSync(packagedPng)) {
    return packagedPng;
  }
  const devIco = path.join(__dirname, '..', '..', 'build', 'icon.ico');
  if (!app.isPackaged && fs.existsSync(devIco)) {
    return devIco;
  }
  if (fs.existsSync(packagedPng)) {
    return packagedPng;
  }
  return undefined;
}

/**
 * @param {import('electron').App} app
 * @param {() => Promise<void>} onCloseAllSessions
 */
function createMainWindow(app, onCloseAllSessions) {
  const icon = getWindowIconPath(app);
  const winOpts = {
    width: 900,
    height: 700,
    frame: !useCustomTitlebar,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  };
  if (icon) {
    winOpts.icon = icon;
  }
  state.mainWindow = new BrowserWindow(winOpts);

  state.mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  if (useCustomTitlebar) {
    const pushChromeState = () => {
      if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.webContents.send('window-chrome-state', {
          maximized: state.mainWindow.isMaximized(),
        });
      }
    };
    state.mainWindow.on('maximize', pushChromeState);
    state.mainWindow.on('unmaximize', pushChromeState);
  }

  state.mainWindow.on('closed', () => {
    state.mainWindow = null;
    onCloseAllSessions().catch(() => {});
  });
}

module.exports = {
  useCustomTitlebar,
  getWindowIconPath,
  createMainWindow,
};
