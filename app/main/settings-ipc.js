'use strict';

const path = require('path');
const fs = require('fs');
const { app } = require('electron');

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const p = getSettingsPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  } catch (_) {}
  return {
    delaySeconds: 30,
    delayMin: 25,
    delayMax: 45,
    batchSize: 10,
    batchPauseSeconds: 120,
    simulateTyping: true,
    typingDurationMs: 3000,
    defaultDdd: '55',
  };
}

function saveSettings(settings) {
  fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf8');
}

/**
 * @param {import('electron').IpcMain} ipcMain
 */
function registerSettingsIpc(ipcMain) {
  ipcMain.handle('get-settings', () => loadSettings());
  ipcMain.handle('save-settings', (_, settings) => {
    const prev = loadSettings();
    const next = { ...prev, ...settings };
    delete next.updateRepoOwner;
    delete next.updateRepoName;
    saveSettings(next);
    return { ok: true };
  });
}

module.exports = { registerSettingsIpc, loadSettings, saveSettings, getSettingsPath };
