const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { ALLOWED_SERIAL_HASHES } = require('./allowed-serial-hashes');

const LICENSE_FILE = 'license.json';

/** @param {string} input */
function normalizeSerial(input) {
  return String(input || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/** @param {string} normalized */
function hashNormalizedSerial(normalized) {
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/** @param {string} userDataPath */
function getLicensePath(userDataPath) {
  return path.join(userDataPath, LICENSE_FILE);
}

/** @param {string} userDataPath */
function loadLicenseState(userDataPath) {
  try {
    const p = getLicensePath(userDataPath);
    if (!fs.existsSync(p)) return null;
    const raw = fs.readFileSync(p, 'utf8');
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch (_) {
    return null;
  }
}

/** @param {string} userDataPath */
function isLicensed(userDataPath) {
  const s = loadLicenseState(userDataPath);
  if (!s || typeof s.serialHash !== 'string' || !s.serialHash) return false;
  return ALLOWED_SERIAL_HASHES.has(s.serialHash);
}

/**
 * @param {string} userDataPath
 * @param {string} rawSerial
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
function tryActivate(userDataPath, rawSerial) {
  const norm = normalizeSerial(rawSerial);
  if (!norm) {
    return { ok: false, error: 'Introduza o serial.' };
  }
  const h = hashNormalizedSerial(norm);
  if (!ALLOWED_SERIAL_HASHES.has(h)) {
    return { ok: false, error: 'Serial inválido.' };
  }
  const state = {
    serialHash: h,
    activatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(userDataPath, { recursive: true });
  fs.writeFileSync(getLicensePath(userDataPath), JSON.stringify(state, null, 2), 'utf8');
  return { ok: true };
}

module.exports = {
  normalizeSerial,
  hashNormalizedSerial,
  loadLicenseState,
  isLicensed,
  tryActivate,
  getLicensePath,
};
