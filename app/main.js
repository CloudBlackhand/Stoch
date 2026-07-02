'use strict';

const { app, ipcMain, Menu } = require('electron');
const { initAutoUpdater } = require('./updater');
const state = require('./main/state');
const { createMainWindow } = require('./main/window-create');
const { registerWhatsAppIpc, closeAllSessions } = require('./main/whatsapp-sessions');
const { registerCampaignIpc } = require('./main/campaign-send');
const { registerSettingsIpc } = require('./main/settings-ipc');
const { registerUpdatesIpc } = require('./main/updates-ipc');
const { registerWindowChromeIpc } = require('./main/window-chrome-ipc');
const { registerLicenseIpc } = require('./main/license-ipc');

registerWhatsAppIpc(ipcMain, app);
registerCampaignIpc(ipcMain, app);
registerSettingsIpc(ipcMain);
registerUpdatesIpc(ipcMain);
registerWindowChromeIpc(ipcMain);
registerLicenseIpc(ipcMain, app);

process.on('uncaughtException', (err) => {
  console.error('[main] uncaughtException', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandledRejection', reason);
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createMainWindow(app, closeAllSessions);
  initAutoUpdater(() => state.mainWindow);
});

app.on('window-all-closed', () => {
  closeAllSessions().catch(() => {});
  app.quit();
});
