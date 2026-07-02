'use strict';

const { app } = require('electron');
const { UPDATE_REPO_OWNER, UPDATE_REPO_NAME } = require('../config/update-channel');
const { triggerUpdaterCheck } = require('../updater');

/**
 * @param {import('electron').IpcMain} ipcMain
 */
function registerUpdatesIpc(ipcMain) {
  ipcMain.handle('check-updates', async () => {
    const owner = UPDATE_REPO_OWNER;
    const repo = UPDATE_REPO_NAME;
    const currentVersion = app.getVersion();
    try {
      const https = require('https');
      const url = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
      const data = await new Promise((resolve, reject) => {
        https
          .get(url, { headers: { 'User-Agent': 'MensagemSistema' } }, (res) => {
            let body = '';
            res.on('data', (chunk) => (body += chunk));
            res.on('end', () => {
              try {
                resolve(JSON.parse(body));
              } catch (e) {
                reject(e);
              }
            });
          })
          .on('error', reject);
      });
      const tag = data.tag_name || '';
      const latest = tag.replace(/^v/, '');
      const semverCompare = (a, b) => {
        const pa = a.split('.').map(Number);
        const pb = b.split('.').map(Number);
        for (let i = 0; i < 3; i++) {
          const x = pa[i] || 0;
          const y = pb[i] || 0;
          if (x > y) return 1;
          if (x < y) return -1;
        }
        return 0;
      };
      const hasNewer = semverCompare(latest, currentVersion) > 0;
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const exeAsset = assets.find(
        (a) =>
          a &&
          typeof a.name === 'string' &&
          /\.exe$/i.test(a.name) &&
          !/\.exe\.blockmap$/i.test(a.name) &&
          !/blockmap/i.test(a.name)
      );
      const downloadUrl = exeAsset && exeAsset.browser_download_url ? exeAsset.browser_download_url : data.html_url;

      triggerUpdaterCheck().catch(() => {});

      return {
        ok: true,
        currentVersion,
        latestVersion: latest,
        hasNewer,
        downloadUrl,
        releaseUrl: data.html_url,
      };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('get-app-version', () => app.getVersion());
}

module.exports = { registerUpdatesIpc };
