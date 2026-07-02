const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  connectWhatsApp: (sessionId) => ipcRenderer.invoke('connect-whatsapp', { sessionId }),
  disconnectWhatsApp: (sessionId) => ipcRenderer.invoke('disconnect-whatsapp', { sessionId }),
  listWhatsAppSessions: () => ipcRenderer.invoke('list-whatsapp-sessions'),
  getConnectionStatus: () => ipcRenderer.invoke('get-connection-status'),
  startCampaign: (payload) => ipcRenderer.invoke('start-campaign', payload),
  stopCampaign: () => ipcRenderer.invoke('stop-campaign'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  checkUpdates: () => ipcRenderer.invoke('check-updates'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  windowChrome: (action) => ipcRenderer.invoke('window-chrome', action),
  onWindowChromeState: (cb) => {
    ipcRenderer.on('window-chrome-state', (_, data) => cb(data));
  },
  activateLicense: (serial) => ipcRenderer.invoke('activate-license', serial),
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  onQR: (cb) => ipcRenderer.on('qr', (_, data) => cb(data)),
  onStatus: (cb) => ipcRenderer.on('status', (_, data) => cb(data)),
  onConnection: (cb) => ipcRenderer.on('connection', (_, data) => cb(data)),
  onSendProgress: (cb) => ipcRenderer.on('send-progress', (_, data) => cb(data)),
  onSendError: (cb) => ipcRenderer.on('send-error', (_, data) => cb(data)),
});
