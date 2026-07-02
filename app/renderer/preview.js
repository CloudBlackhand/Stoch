(function () {
  const $ = (id) => document.getElementById(id);

  const waSessionsRoot = $('waSessionsRoot');
  const connectionSummary = $('connectionSummary');
  const delayMin = $('delayMin');
  const delayMax = $('delayMax');
  const batchSize = $('batchSize');
  const batchPauseSeconds = $('batchPauseSeconds');
  const simulateTyping = $('simulateTyping');
  const typingDurationMs = $('typingDurationMs');
  const defaultDdd = $('defaultDdd');
  const btnSaveConfig = $('btnSaveConfig');
  const btnImportCsv = $('btnImportCsv');
  const fileCsv = $('fileCsv');
  const btnAddRow = $('btnAddRow');
  const btnDownloadExample = $('btnDownloadExample');
  const tableBody = $('tableBody');
  const globalMessage = $('globalMessage');
  const btnStart = $('btnStart');
  const btnNextBatch = $('btnNextBatch');
  const btnStop = $('btnStop');
  const progressEl = $('progressEl');
  const progressText = $('progressText');
  const logEl = $('log');
  const appVersion = $('appVersion');
  const autosaveHint = $('autosaveHint');
  const appVersionDesktop = $('appVersionDesktop');
  const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
  const recipientsTable = $('recipientsTable');
  const tableEmptyState = $('tableEmptyState');
  const recipientRowCount = $('recipientRowCount');
  const licenseStatusBadge = $('licenseStatusBadge');
  const licenseActivatedAtLine = $('licenseActivatedAtLine');
  const licenseSerialInput = $('licenseSerialInput');
  const btnActivateLicense = $('btnActivateLicense');
  const licenseFormMessage = $('licenseFormMessage');

  let nextBatchOffset = 0;
  let campaignAborted = false;
  let campaignRunning = false;
  let settingsHydrating = true;

  const debounce = (window.MsUiShared && window.MsUiShared.debounce) || function (fn, ms) {
    let t;
    return function () {
      const args = arguments;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  };

  function showAutosaveHint(msg) {
    if (!autosaveHint) return;
    autosaveHint.textContent = msg;
    autosaveHint.classList.remove('opacity-0');
    clearTimeout(showAutosaveHint._t);
    showAutosaveHint._t = setTimeout(() => autosaveHint.classList.add('opacity-0'), 2500);
  }

  const autoSaveSendConfig = debounce(async () => {
    if (settingsHydrating) return;
    await window.api.saveSettings(
      window.MsUiShared && typeof window.MsUiShared.readConfigFromForm === 'function'
        ? window.MsUiShared.readConfigFromForm({
            delayMin,
            delayMax,
            batchSize,
            batchPauseSeconds,
            simulateTyping,
            typingDurationMs,
            defaultDdd,
          })
        : {
            delayMin: parseInt(delayMin.value, 10) || 25,
            delayMax: parseInt(delayMax.value, 10) || 45,
            batchSize: parseInt(batchSize.value, 10) || 0,
            batchPauseSeconds: parseInt(batchPauseSeconds.value, 10) || 0,
            simulateTyping: simulateTyping.checked,
            typingDurationMs: parseInt(typingDurationMs.value, 10) || 3000,
            defaultDdd: (defaultDdd.value || '55').trim(),
          }
    );
    showAutosaveHint('Prévia: opções “guardadas” (mock).');
  }, 1000);

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getSessionCard(sessionId) {
    return waSessionsRoot ? waSessionsRoot.querySelector('[data-session-id="' + sessionId + '"]') : null;
  }

  function setSessionConnected(sessionId, connected) {
    const card = getSessionCard(sessionId);
    if (!card) return;
    const st = card.querySelector('.wa-session-status');
    const btnC = card.querySelector('.wa-btn-connect');
    const btnD = card.querySelector('.wa-btn-disconnect');
    const zone = card.querySelector('.wa-qr-zone');
    if (st) {
      st.textContent = connected ? 'Conectado (simulado)' : 'Desconectado';
      st.className = connected
        ? 'badge badge-success wa-session-status'
        : 'badge badge-error wa-session-status';
      st.dataset.connected = connected ? '1' : '0';
    }
    if (btnC) btnC.classList.toggle('hidden', connected);
    if (btnD) btnD.classList.toggle('hidden', !connected);
    if (zone) {
      if (connected) {
        zone.innerHTML = '<p class="text-sm text-success text-center">Ligado (simulação).</p>';
      } else {
        zone.innerHTML =
          '<p class="wa-qr-placeholder text-sm text-base-content/80">Na prévia a ligação é instantânea (sem QR real).</p>';
      }
    }
  }

  function refreshConnectionSummary(st) {
    if (!connectionSummary) return;
    const list = st && st.sessions ? st.sessions : [];
    const n = list.filter((s) => s.connected).length;
    if (n === 0) {
      connectionSummary.textContent = 'Desconectado';
      connectionSummary.className = 'badge badge-error badge-lg gap-2';
    } else {
      connectionSummary.textContent = 'Conectado';
      connectionSummary.className = 'badge badge-success badge-lg gap-2';
    }
  }

  async function syncAllSessionsFromMain() {
    try {
      const st = await window.api.getConnectionStatus();
      (st.sessions || []).forEach((s) => setSessionConnected(s.id, s.connected));
      refreshConnectionSummary(st);
    } catch (_) {
      if (connectionSummary) {
        connectionSummary.textContent = 'Erro ao ler estado';
        connectionSummary.className = 'badge badge-warning badge-lg gap-2';
      }
    }
  }

  function syncRecipientsTableUi() {
    if (window.MsUiShared && typeof window.MsUiShared.syncRecipientsTableUi === 'function') {
      window.MsUiShared.syncRecipientsTableUi({
        tableBody,
        recipientRowCount,
        recipientsTable,
        tableEmptyState,
      });
      return;
    }
    const rows = tableBody ? Array.from(tableBody.querySelectorAll('tr')) : [];
    const n = rows.length;
    rows.forEach((tr, idx) => {
      const idxEl = tr.querySelector('.row-index');
      if (idxEl) idxEl.textContent = String(idx + 1);
    });
    if (recipientRowCount) {
      recipientRowCount.textContent = n === 0 ? '0 linhas' : n === 1 ? '1 linha' : n + ' linhas';
    }
    if (recipientsTable && tableEmptyState) {
      if (n === 0) {
        recipientsTable.classList.add('hidden');
        tableEmptyState.classList.remove('hidden');
      } else {
        recipientsTable.classList.remove('hidden');
        tableEmptyState.classList.add('hidden');
      }
    }
  }

  function setCampaignUiLocked(locked) {
    [fileCsv, btnAddRow].forEach((el) => {
      if (el) el.disabled = !!locked;
    });
    if (waSessionsRoot) {
      waSessionsRoot.querySelectorAll('.wa-btn-connect, .wa-btn-disconnect').forEach((el) => {
        el.disabled = !!locked;
      });
    }
    if (tableBody) {
      tableBody.querySelectorAll('input, button').forEach((el) => {
        el.disabled = !!locked;
      });
    }
  }

  async function refreshLicenseUi() {
    if (!window.api || typeof window.api.getLicenseStatus !== 'function') return;
    try {
      const st = await window.api.getLicenseStatus();
      const licensed = !!st.licensed;
      if (licenseStatusBadge) {
        licenseStatusBadge.textContent = licensed ? 'Produto ativado (simulado)' : 'Não ativado (prévia)';
        licenseStatusBadge.className = licensed
          ? 'badge badge-lg badge-success gap-2'
          : 'badge badge-lg badge-warning gap-2';
      }
      if (licenseActivatedAtLine) {
        if (licensed && st.activatedAt) {
          licenseActivatedAtLine.classList.remove('hidden');
          licenseActivatedAtLine.textContent =
            'Ativado em: ' + new Date(st.activatedAt).toLocaleString() + ' (só nesta sessão do navegador)';
        } else {
          licenseActivatedAtLine.classList.add('hidden');
          licenseActivatedAtLine.textContent = '';
        }
      }
      if (licenseSerialInput) {
        licenseSerialInput.disabled = licensed;
        if (licensed) licenseSerialInput.value = '';
      }
      if (btnActivateLicense) btnActivateLicense.disabled = licensed;
      if (licenseFormMessage) {
        if (licensed) {
          licenseFormMessage.textContent = '';
          licenseFormMessage.classList.remove('text-error', 'text-success');
          delete licenseFormMessage.dataset.sticky;
        } else if (!licenseFormMessage.dataset.sticky) {
          licenseFormMessage.textContent = '';
          licenseFormMessage.classList.remove('text-error', 'text-success');
        }
      }
    } catch (_) {
      if (licenseStatusBadge) {
        licenseStatusBadge.textContent = 'Erro (prévia)';
        licenseStatusBadge.className = 'badge badge-lg badge-error gap-2';
      }
    }
  }

  function activatePanel(panelId) {
    document.querySelectorAll('.panel-section').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== panelId);
    });
    navButtons.forEach((btn) => {
      const active = btn.dataset.panel === panelId;
      btn.classList.toggle('btn-primary', active);
      btn.classList.toggle('btn-ghost', !active);
    });
    const drawer = $('main-drawer');
    if (drawer && window.innerWidth < 1024) drawer.checked = false;
    if (panelId === 'panel-license') refreshLicenseUi();
  }

  if (btnActivateLicense && licenseSerialInput) {
    btnActivateLicense.addEventListener('click', async () => {
      if (!window.api || typeof window.api.activateLicense !== 'function') return;
      const raw = licenseSerialInput.value;
      if (licenseFormMessage) {
        licenseFormMessage.dataset.sticky = '';
        licenseFormMessage.textContent = '';
        licenseFormMessage.classList.remove('text-error', 'text-success');
      }
      btnActivateLicense.disabled = true;
      try {
        const r = await window.api.activateLicense(raw);
        if (r.ok) {
          if (window.MsUi && window.MsUi.showToast) {
            window.MsUi.showToast('Licença ativada (simulação).', 'success');
          }
          await refreshLicenseUi();
        } else {
          if (licenseFormMessage) {
            licenseFormMessage.textContent = r.error || 'Falha.';
            licenseFormMessage.classList.add('text-error');
            licenseFormMessage.dataset.sticky = '1';
          }
          if (window.MsUi && window.MsUi.showToast) {
            window.MsUi.showToast(r.error || 'Serial inválido (prévia).', 'error');
          }
          btnActivateLicense.disabled = false;
        }
      } catch (e) {
        if (licenseFormMessage) {
          licenseFormMessage.textContent = e.message || 'Erro';
          licenseFormMessage.classList.add('text-error');
          licenseFormMessage.dataset.sticky = '1';
        }
        btnActivateLicense.disabled = false;
      }
    });
  }

  window.api.onConnection((data) => {
    if (data.sessionId) {
      setSessionConnected(data.sessionId, !!data.connected);
      if (data.error) addLog('[' + (data.label || data.sessionId) + '] ' + data.error, true);
    }
    window.api.getConnectionStatus().then(refreshConnectionSummary).catch(() => {});
  });

  window.api.onQR(() => {});

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => activatePanel(btn.dataset.panel));
  });
  if (window.MsUi && typeof window.MsUi.initMainDrawer === 'function') {
    window.MsUi.initMainDrawer();
  }
  if (window.MsUi && typeof window.MsUi.initElectronTitlebar === 'function') {
    window.MsUi.initElectronTitlebar();
  }
  activatePanel('panel-list');

  if (waSessionsRoot) {
    waSessionsRoot.addEventListener('click', async (e) => {
      const connectBtn = e.target.closest('.wa-btn-connect');
      const disconnectBtn = e.target.closest('.wa-btn-disconnect');
      const card = e.target.closest('[data-session-id]');
      if (!card) return;
      const sessionId = card.dataset.sessionId;
      const zone = card.querySelector('.wa-qr-zone');

      if (connectBtn) {
        connectBtn.disabled = true;
        if (zone) zone.innerHTML = '<span class="loading loading-spinner loading-md"></span>';
        try {
          const r = await window.api.connectWhatsApp(sessionId);
          if (!r.ok) {
            addLog(r.error || 'Falha', true);
            if (window.MsUi && window.MsUi.showToast) {
              window.MsUi.showToast(r.error || 'Falha na prévia', 'warning');
            }
            if (zone) {
              zone.innerHTML = '<p class="text-sm text-error">Falhou (prévia).</p>';
            }
          } else {
            await syncAllSessionsFromMain();
            if (window.MsUi && window.MsUi.showToast) window.MsUi.showToast('Conta ligada (simulação).', 'success');
          }
        } catch (err) {
          addLog(err.message, true);
          if (zone) zone.innerHTML = '<p class="text-sm text-error">Erro.</p>';
        }
        connectBtn.disabled = false;
        return;
      }

      if (disconnectBtn) {
        disconnectBtn.disabled = true;
        try {
          await window.api.disconnectWhatsApp(sessionId);
          setSessionConnected(sessionId, false);
          await syncAllSessionsFromMain();
        } catch (err) {
          addLog(err.message, true);
        }
        disconnectBtn.disabled = false;
      }
    });
  }

  function addLog(msg, isError) {
    const p = document.createElement('div');
    p.className = isError ? 'text-error' : 'text-success';
    p.textContent = new Date().toLocaleTimeString() + ' — ' + msg;
    logEl.appendChild(p);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function addRow(numero = '') {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<th scope="row" class="row-index text-base-content/70">0</th>' +
      '<td><input type="text" class="input input-bordered input-xs w-full min-w-[120px] cell-numero" placeholder="21999998888" /></td>' +
      '<td><button type="button" class="btn btn-ghost btn-xs text-error btn-remove">Remover</button></td>';

    tr.querySelector('.cell-numero').value = numero;

    tr.querySelector('.btn-remove').addEventListener('click', () => {
      tr.remove();
      syncRecipientsTableUi();
    });
    tableBody.appendChild(tr);
    syncRecipientsTableUi();
  }

  function collectItems() {
    const items = [];
    const mensagem = ($('globalMessage') && $('globalMessage').value || '').trim();
    tableBody.querySelectorAll('tr').forEach((tr) => {
      const numero = tr.querySelector('.cell-numero').value.trim();
      if (numero) items.push({ numero, mensagem });
    });
    return items;
  }

  function readConfig() {
    if (window.MsUiShared && typeof window.MsUiShared.readConfigFromForm === 'function') {
      return window.MsUiShared.readConfigFromForm({
        delayMin,
        delayMax,
        batchSize,
        batchPauseSeconds,
        simulateTyping,
        typingDurationMs,
        defaultDdd,
      });
    }
    const dmin = Math.max(5, parseInt(delayMin.value, 10) || 25);
    const dmax = Math.max(dmin, parseInt(delayMax.value, 10) || 45);
    return {
      delayMin: dmin,
      delayMax: dmax,
      batchSize: Math.max(0, parseInt(batchSize.value, 10) || 0),
      batchPauseSeconds: Math.max(0, parseInt(batchPauseSeconds.value, 10) || 0),
      simulateTyping: simulateTyping.checked,
      typingDurationMs: Math.max(200, parseInt(typingDurationMs.value, 10) || 3000),
      defaultDdd: (defaultDdd.value || '55').trim(),
    };
  }

  btnAddRow.addEventListener('click', () => addRow());
  if (btnDownloadExample) {
    btnDownloadExample.addEventListener('click', () => {
      const rows = [
        ['numero'],
        ['21999998888'],
        ['21999997777'],
        ['21999996666'],
        ['5511999999999'],
      ];
      const csv = rows.map((r) => r.join(';')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'exemplo-contatos.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addLog('CSV de exemplo baixado.', false);
      if (window.MsUi && window.MsUi.showToast) {
        window.MsUi.showToast('CSV de exemplo baixado.', 'success');
      }
    });
  }
  if (btnImportCsv && fileCsv) {
    btnImportCsv.addEventListener('click', () => fileCsv.click());
  }
  if (fileCsv) fileCsv.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    
    if (f.name.endsWith('.xlsx') || f.name.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = () => {
        const data = new Uint8Array(reader.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
        
        jsonData.forEach((row) => {
          if (row.length >= 1) {
            const numero = String(row[0] || '').trim();
            if (numero) addRow(numero);
          }
        });
        
        addLog('XLSX: ' + jsonData.length + ' linha(s).', false);
        syncRecipientsTableUi();
        if (window.MsUi && window.MsUi.showToast) {
          window.MsUi.showToast('XLSX importado: ' + jsonData.length + ' linha(s).', 'success');
        }
      };
      reader.readAsArrayBuffer(f);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result;
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        const sep = text.includes(';') ? ';' : ',';
        lines.forEach((line) => {
          const parts = line.split(sep).map((p) => p.trim().replace(/^["']|["']$/g, ''));
          if (parts[0]) addRow(parts[0]);
        });
        addLog('CSV: ' + lines.length + ' linha(s).', false);
        syncRecipientsTableUi();
        if (window.MsUi && window.MsUi.showToast) {
          window.MsUi.showToast('CSV importado: ' + lines.length + ' linha(s).', 'success');
        }
      };
      reader.readAsText(f, 'UTF-8');
    }
    fileCsv.value = '';
  });

  function randomDelayMsPreview(dmin, dmax) {
    const a = Math.max(5, dmin);
    const b = Math.max(a, dmax);
    return randomInt(a, b) * 1000;
  }

  async function sleepInterruptiblePreview(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (campaignAborted) return;
      await sleep(Math.min(200, Math.max(0, end - Date.now())));
    }
  }

  async function runMockCampaign(mode) {
    const all = collectItems();
    if (all.length === 0) {
      addLog('Adicione pelo menos um número na lista.', true);
      return;
    }

    if (window.api.getLicenseStatus) {
      const licSt = await window.api.getLicenseStatus();
      if (!licSt.licensed) {
        addLog('Licença não ativada. Na prévia, abra Licença e ative com um serial de teste (8+ caracteres).', true);
        if (window.MsUi && window.MsUi.showToast) {
          window.MsUi.showToast('Ative a licença na aba Licença (prévia).', 'warning');
        }
        return;
      }
    }

    const st0 = await window.api.getConnectionStatus();
    const activeIds = (st0.sessions || []).filter((s) => s.connected).map((s) => s.id).sort();
    if (activeIds.length === 0) {
      addLog('Ligue o WhatsApp na aba Conexão (simulação).', true);
      if (window.MsUi && window.MsUi.showToast) {
        window.MsUi.showToast('Ligue o WhatsApp na aba Conexão.', 'warning');
      }
      return;
    }

    const cfg = readConfig();
    let slice;
    let baseIndex = 0;
    if (mode === 'all') {
      nextBatchOffset = 0;
      slice = all;
      baseIndex = 0;
    } else {
      const bs = cfg.batchSize || 10;
      if (bs < 1) {
        addLog('Defina "lotes de" maior que 0 para enviar por lote.', true);
        return;
      }
      slice = all.slice(nextBatchOffset, nextBatchOffset + bs);
      baseIndex = nextBatchOffset;
      if (slice.length === 0) {
        addLog('Não há mais itens neste lote. Use Enviar tudo ou adicione linhas.', true);
        return;
      }
    }

    const labelById = Object.fromEntries((st0.sessions || []).map((s) => [s.id, s.label]));
    const jobQueue = slice.map((item, i) => ({ item, globalIndex: baseIndex + i }));
    const sessionId = activeIds[0];
    const sessionLabel = labelById[sessionId] || sessionId;
    let sendCount = 0;

    campaignAborted = false;
    campaignRunning = true;
    setCampaignUiLocked(true);
    btnStart.disabled = true;
    btnNextBatch.disabled = true;
    btnStop.classList.remove('hidden');
    progressEl.classList.remove('hidden');
    logEl.innerHTML = '';

    let stoppedByUser = false;

    try {
      while (jobQueue.length > 0 && !campaignAborted) {
        const stLive = await window.api.getConnectionStatus();
        const liveRow = (stLive.sessions || []).find((s) => s.id === sessionId);
        if (!liveRow || !liveRow.connected) {
          addLog('O WhatsApp foi desligado durante a simulação.', true);
          break;
        }

        const job = jobQueue.shift();
        if (!job) break;
        const { item, globalIndex } = job;

        if (cfg.simulateTyping) {
          addLog('[' + sessionLabel + '] Digitando… ' + item.numero + ' (' + cfg.typingDurationMs + 'ms)', false);
          await sleepInterruptiblePreview(cfg.typingDurationMs);
          if (campaignAborted) {
            stoppedByUser = true;
            break;
          }
        }

        addLog(
          '[' + sessionLabel + '] Enviar para ' + item.numero,
          false
        );

        const doneDisplayed = globalIndex + 1;
        progressEl.value = Math.round((100 * doneDisplayed) / all.length);
        progressText.textContent =
          doneDisplayed + ' / ' + all.length + ' — ' + item.numero + ' · ' + sessionLabel;

        sendCount += 1;
        let delayMs = randomDelayMsPreview(cfg.delayMin, cfg.delayMax);
        if (cfg.batchSize > 0 && sendCount % cfg.batchSize === 0 && cfg.batchPauseSeconds > 0) {
          delayMs += cfg.batchPauseSeconds * 1000;
        }
        await sleepInterruptiblePreview(delayMs);
      }

      if (campaignAborted) {
        stoppedByUser = true;
        addLog('Interrompido pelo usuário.', true);
      }

      const processedInSlice = slice.length - jobQueue.length;
      if (mode === 'next') {
        nextBatchOffset += processedInSlice;
        addLog('Lote: processados ' + processedInSlice + '. Próximo índice: ' + nextBatchOffset + ' de ' + all.length, false);
      } else if (jobQueue.length === 0 && !campaignAborted) {
        nextBatchOffset = all.length;
      }

      if (window.MsUi && window.MsUi.showToast) {
        window.MsUi.showToast(
          stoppedByUser ? 'Simulação interrompida.' : 'Simulação concluída.',
          stoppedByUser ? 'warning' : 'success'
        );
      }
    } finally {
      progressEl.classList.add('hidden');
      btnStop.classList.add('hidden');
      btnStart.disabled = false;
      btnNextBatch.disabled = false;
      campaignRunning = false;
      setCampaignUiLocked(false);
      addLog('Simulação finalizada.', false);
    }
  }

  btnStart.addEventListener('click', () => runMockCampaign('all'));
  btnNextBatch.addEventListener('click', () => runMockCampaign('next'));
  btnStop.addEventListener('click', () => {
    campaignAborted = true;
  });

  btnSaveConfig.addEventListener('click', async () => {
    await window.api.saveSettings(readConfig());
    addLog('Opções de envio salvas (mock).', false);
    showAutosaveHint('Guardado (mock).');
    if (window.MsUi && window.MsUi.showToast) window.MsUi.showToast('Opções guardadas (prévia).', 'success');
  });

  async function loadSettings() {
    settingsHydrating = true;
    const s = await window.api.getSettings();
    if (s.delayMin != null) delayMin.value = s.delayMin;
    if (s.delayMax != null) delayMax.value = s.delayMax;
    if (s.batchSize != null) batchSize.value = s.batchSize;
    if (s.batchPauseSeconds != null) batchPauseSeconds.value = s.batchPauseSeconds;
    if (typeof s.simulateTyping === 'boolean') simulateTyping.checked = s.simulateTyping;
    if (s.typingDurationMs != null) typingDurationMs.value = s.typingDurationMs;
    if (s.defaultDdd) defaultDdd.value = s.defaultDdd;
    settingsHydrating = false;
  }

  [delayMin, delayMax, batchSize, batchPauseSeconds, typingDurationMs, defaultDdd].forEach((el) => {
    if (!el) return;
    el.addEventListener('input', autoSaveSendConfig);
    el.addEventListener('change', autoSaveSendConfig);
  });
  if (simulateTyping) simulateTyping.addEventListener('change', autoSaveSendConfig);

  syncRecipientsTableUi();
  if (window.MsUi) {
    if (typeof window.MsUi.applyStoredThemeEarly === 'function') {
      window.MsUi.applyStoredThemeEarly();
    }
  }

  (async () => {
    const ver = await window.api.getAppVersion();
    const versionText = 'v' + ver;
    if (appVersion) appVersion.textContent = versionText;
    if (appVersionDesktop) appVersionDesktop.textContent = versionText;
    await loadSettings();
    await refreshLicenseUi();
    await syncAllSessionsFromMain();
  })();
})();
