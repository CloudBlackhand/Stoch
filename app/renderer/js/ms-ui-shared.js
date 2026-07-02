/**
 * Funções puras / UI partilhadas entre renderer.js (Electron) e preview.js (navegador).
 * Carregar antes de renderer.js / preview.js (depois de shared-ui.js).
 */
(function (global) {
  global.MsUiShared = global.MsUiShared || {};

  global.MsUiShared.debounce = function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(null, args);
      }, ms);
    };
  };

  global.MsUiShared.basename = function basename(p) {
    if (!p) return '';
    var s = String(p).replace(/\\/g, '/');
    var parts = s.split('/');
    return parts[parts.length - 1] || '';
  };

  /**
   * Lê configuração de envio a partir dos inputs do formulário (mesma lógica app/prévia).
   */
  global.MsUiShared.readConfigFromForm = function readConfigFromForm(els) {
    var delayMin = els.delayMin;
    var delayMax = els.delayMax;
    var batchSize = els.batchSize;
    var batchPauseSeconds = els.batchPauseSeconds;
    var simulateTyping = els.simulateTyping;
    var typingDurationMs = els.typingDurationMs;
    var defaultDdd = els.defaultDdd;
    var dmin = Math.max(5, parseInt(delayMin && delayMin.value, 10) || 25);
    var dmax = Math.max(dmin, parseInt(delayMax && delayMax.value, 10) || 45);
    return {
      delayMin: dmin,
      delayMax: dmax,
      batchSize: Math.max(0, parseInt(batchSize && batchSize.value, 10) || 0),
      batchPauseSeconds: Math.max(0, parseInt(batchPauseSeconds && batchPauseSeconds.value, 10) || 0),
      simulateTyping: !!(simulateTyping && simulateTyping.checked),
      typingDurationMs: Math.max(200, parseInt(typingDurationMs && typingDurationMs.value, 10) || 3000),
      defaultDdd: (defaultDdd && defaultDdd.value ? defaultDdd.value : '55').trim(),
    };
  };

  global.MsUiShared.syncRecipientsTableUi = function syncRecipientsTableUi(refs) {
    var tableBody = refs.tableBody;
    var recipientRowCount = refs.recipientRowCount;
    var recipientsTable = refs.recipientsTable;
    var tableEmptyState = refs.tableEmptyState;
    var rows = tableBody ? Array.from(tableBody.querySelectorAll('tr')) : [];
    var n = rows.length;
    rows.forEach(function (tr, idx) {
      var idxEl = tr.querySelector('.row-index');
      if (idxEl) idxEl.textContent = String(idx + 1);
    });
    if (recipientRowCount) {
      recipientRowCount.textContent =
        n === 0 ? '0 linhas' : n === 1 ? '1 linha' : n + ' linhas';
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
  };
})(typeof window !== 'undefined' ? window : this);
