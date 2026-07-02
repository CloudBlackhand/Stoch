/**
 * Repositório GitHub usado para verificar novas versões (releases).
 * Não configurável pelo utilizador — evita erros e centraliza updates.
 *
 * Fonte da verdade em conjunto com package.json → build.publish (electron-builder).
 * Manter owner/repo iguais nos dois sítios. Validar: npm run verify:update-repo
 */
module.exports = {
  UPDATE_REPO_OWNER: 'CloudBlackhand',
  UPDATE_REPO_NAME: 'MS',
};
