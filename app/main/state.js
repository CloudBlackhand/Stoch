'use strict';

/** Estado partilhado entre módulos do processo principal (uma janela). */
module.exports = {
  /** @type {import('electron').BrowserWindow | null} */
  mainWindow: null,
  campaignAborted: false,
  /** @type {Map<string, { client: any, connecting: boolean }>} */
  waSessions: new Map(),
};
