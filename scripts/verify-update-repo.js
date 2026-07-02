'use strict';

/**
 * Garante que o repositório GitHub de updates em app/config/update-channel.js
 * coincide com package.json → build.publish (electron-builder / electron-updater).
 * Executar: npm run verify:update-repo
 */

const path = require('path');
const fs = require('fs');

const root = path.join(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const channelPath = path.join(root, 'app', 'config', 'update-channel.js');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const publish = pkg.build && pkg.build.publish;
if (!publish || publish.provider !== 'github') {
  console.error('verify-update-repo: package.json build.publish não é GitHub.');
  process.exit(1);
}

delete require.cache[channelPath];
const channel = require(channelPath);

const ok =
  channel.UPDATE_REPO_OWNER === publish.owner && channel.UPDATE_REPO_NAME === publish.repo;

if (!ok) {
  console.error('Mismatch update repo:');
  console.error('  update-channel.js:', channel.UPDATE_REPO_OWNER, '/', channel.UPDATE_REPO_NAME);
  console.error('  package.json publish:', publish.owner, '/', publish.repo);
  process.exit(1);
}

console.log('verify-update-repo: OK —', channel.UPDATE_REPO_OWNER + '/' + channel.UPDATE_REPO_NAME);
