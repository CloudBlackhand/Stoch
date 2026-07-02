/**
 * API mock para prévia no navegador (preview.html).
 * O app real (Electron) injeta window.api via preload.
 */
(function () {
  const SESSION_DEFS = [
    { id: 'session-1', label: 'WhatsApp' },
  ];

  /** @type {Record<string, boolean>} */
  const mockConnected = {
    'session-1': false,
  };

  /** Estado de licença só em memória (recarregar a página repõe). */
  const mockLicense = { licensed: false, activatedAt: null };

  const cbs = {
    qr: [],
    status: [],
    connection: [],
    sendProgress: [],
    sendError: [],
  };

  function emit(kind, payload) {
    cbs[kind].forEach((fn) => {
      try {
        fn(payload);
      } catch (_) {}
    });
  }

  function sessionLabel(id) {
    const d = SESSION_DEFS.find((x) => x.id === id);
    return d ? d.label : id;
  }

  window.api = {
    getLicenseStatus: async () => ({
      licensed: mockLicense.licensed,
      activatedAt: mockLicense.licensed ? mockLicense.activatedAt : null,
    }),
    activateLicense: async (serial) => {
      const s = String(serial || '').trim();
      if (!s) return { ok: false, error: 'Introduza o serial.' };
      if (s.length < 8) {
        return { ok: false, error: 'Na prévia, use pelo menos 8 caracteres para simular um serial válido.' };
      }
      mockLicense.licensed = true;
      mockLicense.activatedAt = new Date().toISOString();
      return { ok: true };
    },
    connectWhatsApp: async (sessionId) => {
      if (!mockLicense.licensed) {
        return {
          ok: false,
          error: 'Licença não ativada. Abra Licença no menu e simule a ativação (prévia).',
        };
      }
      const sid = sessionId || 'session-1';
      if (!mockConnected.hasOwnProperty(sid)) {
        return { ok: false, error: 'Sessão inválida (prévia).' };
      }
      mockConnected[sid] = true;
      queueMicrotask(() => {
        emit('connection', { sessionId: sid, connected: true, label: sessionLabel(sid) });
      });
      return { ok: true };
    },
    disconnectWhatsApp: async (sessionId) => {
      if (sessionId) {
        mockConnected[sessionId] = false;
        queueMicrotask(() => {
          emit('connection', { sessionId, connected: false, label: sessionLabel(sessionId) });
        });
      } else {
        SESSION_DEFS.forEach((d) => {
          mockConnected[d.id] = false;
          emit('connection', { sessionId: d.id, connected: false, label: d.label });
        });
      }
      return { ok: true };
    },
    listWhatsAppSessions: async () => ({
      sessions: SESSION_DEFS.map((d) => ({
        id: d.id,
        label: d.label,
        connected: mockConnected[d.id],
      })),
    }),
    getConnectionStatus: async () => {
      const sessions = SESSION_DEFS.map((d) => ({
        id: d.id,
        label: d.label,
        connected: mockConnected[d.id],
      }));
      return {
        connected: sessions.some((s) => s.connected),
        sessions,
      };
    },
    startCampaign: async () => ({
      ok: false,
      error: 'Prévia: o envio é simulado em preview.js (não use startCampaign daqui).',
    }),
    stopCampaign: async () => ({ ok: true }),
    getSettings: async () => ({
      delayMin: 25,
      delayMax: 45,
      batchSize: 10,
      batchPauseSeconds: 120,
      simulateTyping: true,
      typingDurationMs: 3000,
      defaultDdd: '55',
    }),
    saveSettings: async () => ({ ok: true }),
    /** Na prévia simula-se a resposta; no app instalado a verificação é real. */
    checkUpdates: async () => ({
      ok: true,
      currentVersion: '1.0.0',
      latestVersion: '1.0.0',
      hasNewer: false,
      downloadUrl: 'https://github.com/CloudBlackhand/MS/releases/latest',
      releaseUrl: 'https://github.com/CloudBlackhand/MS/releases/latest',
    }),
    /** Igual ao package.json para o bloco “Novidades” e localStorage bater certo na prévia */
    getAppVersion: async () => '1.0.0',
    onQR: (cb) => {
      cbs.qr.push(cb);
    },
    onStatus: (cb) => {
      cbs.status.push(cb);
    },
    onConnection: (cb) => {
      cbs.connection.push(cb);
    },
    onSendProgress: (cb) => {
      cbs.sendProgress.push(cb);
    },
    onSendError: (cb) => {
      cbs.sendError.push(cb);
    },
  };
})();
