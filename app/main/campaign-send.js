'use strict';

const { ensureLicensedOrError, getSessionDefs, getConnectedSessionIds } = require('./whatsapp-sessions');
const state = require('./state');

// --- Normalize phone to chatId (numero@c.us) ---
function toChatId(phone, defaultDdd = '55') {
  let n = String(phone).replace(/\D/g, '');
  if (!n) return null;
  if (n.length >= 12 && n.startsWith('55')) {
    return `${n}@c.us`;
  }
  if (defaultDdd === '55' && n.length === 11 && /^[1-9]{2}9\d{8}$/.test(n)) {
    n = '55' + n;
  }
  if (n.length <= 10 && defaultDdd) {
    n = defaultDdd + n;
  }
  return `${n}@c.us`;
}

async function resolveRecipientChatId(client, chatId) {
  let profile;
  try {
    profile = await client.checkNumberStatus(chatId);
  } catch (_) {
    throw new Error(
      'Não foi possível verificar o número no WhatsApp. Use só dígitos com código do país (ex.: 5521971364919).'
    );
  }
  if (!profile || !profile.numberExists) {
    throw new Error(
      'Número não encontrado no WhatsApp. Confirme DDI+DDD+número (ex.: 5521971364919) e que a conta usa WhatsApp.'
    );
  }
  if (profile.canReceiveMessage === false) {
    throw new Error('Este número não pode receber mensagens pelo WhatsApp.');
  }
  const wid = profile.id;
  const resolved =
    wid && typeof wid === 'object' && wid._serialized
      ? wid._serialized
      : typeof wid === 'string'
        ? wid
        : chatId;

  let sendTarget = resolved;
  if (!sendTarget.endsWith('@lid')) {
    if (typeof client.getPnLidEntry === 'function') {
      try {
        const pn = await client.getPnLidEntry(resolved);
        const lidSer = pn && pn.lid && pn.lid._serialized;
        if (lidSer && String(lidSer).endsWith('@lid')) {
          sendTarget = String(lidSer);
        }
      } catch (_) {
        /* mantém @c.us */
      }
    }
  }

  try {
    await client.openChat(sendTarget);
  } catch (_) {
    try {
      if (sendTarget !== resolved) {
        await client.openChat(resolved);
      }
    } catch (_) {
      /* envio pode criar o chat */
    }
  }
  await wppEnsureChatLoaded(client, sendTarget);
  return sendTarget;
}

async function wppEnsureChatLoaded(client, widSerialized) {
  try {
    if (!client || !client.page || typeof client.page.isClosed !== 'function' || client.page.isClosed()) {
      return;
    }
    await client.page.evaluate(async (id) => {
      try {
        if (typeof WPP !== 'undefined' && WPP.chat && typeof WPP.chat.find === 'function') {
          await WPP.chat.find(id);
        }
      } catch (_) {}
    }, widSerialized);
  } catch (_) {}
  await new Promise((r) => setTimeout(r, 500));
}

const WA_NEW_CHAT_OPTS = { createChat: true };

function errorText(err) {
  if (err == null) return '';
  if (typeof err === 'string') return err;
  if (err.message) return String(err.message);
  if (err.text) return String(err.text);
  try {
    return JSON.stringify(err);
  } catch (_) {
    return String(err);
  }
}

function randomDelayMs(delayMinSec, delayMaxSec) {
  const a = Math.max(5, Number(delayMinSec) || 25);
  const b = Math.max(a, Number(delayMaxSec) || 45);
  const sec = Math.floor(Math.random() * (b - a + 1)) + a;
  return sec * 1000;
}

function sleepInterruptible(ms) {
  return new Promise((resolve) => {
    const end = Date.now() + ms;
    function step() {
      if (state.campaignAborted) {
        resolve();
        return;
      }
      const now = Date.now();
      if (now >= end) {
        resolve();
        return;
      }
      setTimeout(step, Math.min(250, end - now));
    }
    step();
  });
}

async function sendOneItem(client, item, globalI, itemsLength, ddd, simulateTyping, typingMs, sessionId, sessionLabel) {
  const chatId = toChatId(item.numero, ddd);
  if (!chatId) {
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-error', {
        index: globalI,
        numero: item.numero,
        error: 'Número inválido',
        sessionId,
        sessionLabel,
      });
    }
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-progress', {
        index: globalI + 1,
        total: itemsLength,
        current: item.numero,
        sessionId,
        sessionLabel,
      });
    }
    return { ok: false };
  }

  let targetId = null;
  try {
    targetId = await resolveRecipientChatId(client, chatId);

    let didSimulateTyping = false;
    if (simulateTyping) {
      try {
        await client.startTyping(targetId, typingMs);
        didSimulateTyping = true;
      } catch (te) {
        const tm = errorText(te);
        if (!/chat not found/i.test(tm)) {
          throw te;
        }
      }
    }
    await client.sendText(targetId, item.mensagem || '', WA_NEW_CHAT_OPTS);
    if (didSimulateTyping) {
      await client.stopTyping(targetId).catch(() => {});
    }
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-progress', {
        index: globalI + 1,
        total: itemsLength,
        current: item.numero,
        success: true,
        sessionId,
        sessionLabel,
      });
    }
    return { ok: true };
  } catch (err) {
    if (targetId) {
      await client.stopTyping(targetId).catch(() => {});
    }
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-error', {
        index: globalI,
        numero: item.numero,
        error: errorText(err) || String(err),
        sessionId,
        sessionLabel,
      });
    }
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-progress', {
        index: globalI + 1,
        total: itemsLength,
        current: item.numero,
        sessionId,
        sessionLabel,
      });
    }
    return { ok: false };
  }
}

/**
 * @param {import('electron').IpcMain} ipcMain
 * @param {import('electron').App} app
 */
function registerCampaignIpc(ipcMain, app) {
  ipcMain.handle('start-campaign', async (_, payload) => {
    const licErr = ensureLicensedOrError(app);
    if (licErr) return licErr;

    const activeIds = getConnectedSessionIds(app);
    if (activeIds.length === 0) {
      return { ok: false, error: 'Não há contas WhatsApp conectadas.' };
    }

    const {
      items,
      defaultDdd = '55',
      delayMin = 25,
      delayMax = 45,
      batchSize = 0,
      batchPauseSeconds = 0,
      simulateTyping = false,
      typingDurationMs = 3000,
      mode = 'all',
      startIndex = 0,
    } = payload || {};

    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, error: 'Lista vazia.' };
    }

    const bs = Math.max(0, parseInt(batchSize, 10) || 0);
    const bPause = Math.max(0, parseInt(batchPauseSeconds, 10) || 0);
    let slice;
    let baseIndex = 0;
    if (mode === 'next' && bs > 0) {
      slice = items.slice(startIndex, startIndex + bs);
      baseIndex = startIndex;
    } else {
      slice = items;
      baseIndex = 0;
    }

    if (slice.length === 0) {
      return { ok: false, error: 'Nenhum item neste lote.' };
    }

    state.campaignAborted = false;
    const ddd = defaultDdd || '55';
    const typingMs = Math.max(200, parseInt(typingDurationMs, 10) || 3000);

    const defs = getSessionDefs(app);
    const labelById = Object.fromEntries(defs.map((d) => [d.id, d.label]));

    const jobQueue = slice.map((item, i) => ({ item, globalIndex: baseIndex + i }));
    const sessionId = activeIds[0];
    const entry = state.waSessions.get(sessionId);
    
    if (!entry || !entry.client) {
      return { ok: false, error: 'Nenhuma conta WhatsApp conectada.' };
    }

    const sessionLabel = labelById[sessionId] || sessionId;
    let sendCount = 0;

    while (jobQueue.length > 0 && !state.campaignAborted) {
      if (!entry.client) {
        const processed = slice.length - jobQueue.length;
        const idx = baseIndex + processed;
        if (state.mainWindow && !state.mainWindow.isDestroyed()) {
          state.mainWindow.webContents.send('send-progress', {
            index: idx,
            total: items.length,
            aborted: true,
          });
        }
        return { ok: false, error: 'Conta desconectada durante o envio.', nextIndex: idx };
      }

      const job = jobQueue.shift();
      if (!job) break;
      const { item, globalIndex } = job;

      await sendOneItem(
        entry.client,
        item,
        globalIndex,
        items.length,
        ddd,
        simulateTyping,
        typingMs,
        sessionId,
        sessionLabel
      );

      sendCount += 1;
      let delayMs = randomDelayMs(delayMin, delayMax);
      if (bs > 0 && sendCount % bs === 0 && bPause > 0) {
        delayMs += bPause * 1000;
      }
      await sleepInterruptible(delayMs);
    }

    if (state.campaignAborted) {
      const processed = slice.length - jobQueue.length;
      const idx = baseIndex + processed;
      if (state.mainWindow && !state.mainWindow.isDestroyed()) {
        state.mainWindow.webContents.send('send-progress', {
          index: idx,
          total: items.length,
          aborted: true,
        });
      }
      return { ok: true, aborted: true, nextIndex: idx };
    }

    const nextIndex = mode === 'next' && bs > 0 ? baseIndex + slice.length : items.length;
    if (state.mainWindow && !state.mainWindow.isDestroyed()) {
      state.mainWindow.webContents.send('send-progress', {
        index: items.length,
        total: items.length,
        done: true,
        nextIndex,
        mode,
      });
    }
    return { ok: true, nextIndex };
  });

  ipcMain.handle('stop-campaign', () => {
    state.campaignAborted = true;
    return { ok: true };
  });
}

module.exports = { registerCampaignIpc };
