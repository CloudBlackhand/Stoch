'use strict';

const license = require('../license/validate-local');

/**
 * @param {import('electron').IpcMain} ipcMain
 * @param {import('electron').App} app
 */
function registerLicenseIpc(ipcMain, app) {
  function getUserData() {
    return app.getPath('userData');
  }

  ipcMain.handle('activate-license', (_, serial) => {
    return license.tryActivate(getUserData(), serial);
  });

  ipcMain.handle('get-license-status', () => {
    const userData = getUserData();
    const licensed = license.isLicensed(userData);
    const st = license.loadLicenseState(userData);
    return {
      licensed,
      activatedAt: licensed && st && st.activatedAt ? st.activatedAt : null,
    };
  });
}

module.exports = { registerLicenseIpc };
