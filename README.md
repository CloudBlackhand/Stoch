# Mensagem Sistema

**Sistema de envio de mensagens com anexo** (ex.: PDF de faturas), em aplicativo desktop para Windows, com ligação ao WhatsApp. Interface local, configuração pela própria tela e instalador com atalhos (área de trabalho e Menu Iniciar).

**Última versão (instalador):** [Releases — latest](https://github.com/CloudBlackhand/MS/releases/latest)

## Requisitos

- Node.js 18+ (apenas para desenvolver ou gerar o instalador; o usuário final **não** precisa ter Node instalado).
- Windows (para gerar o instalador e para uso do app).

## Desenvolvimento

1. Instalar dependências e compilar o WppConnect:
   ```bash
   npm install
   ```
   (Isso roda `postinstall`, que instala e compila o WppConnect.)

2. **Interface (Tailwind + DaisyUI):** gere o CSS antes de abrir o preview ou o app (após mudar HTML/classes):
   ```bash
   npm run build:preview-css
   ```
   Para desenvolvimento contínuo do CSS: `npm run watch:preview-css`.

3. **Prévia no navegador (sem Electron):** abra `app/renderer/preview.html` no Chrome/Edge (duplo clique). Usa `preview.js` com simulação de envio (incluindo **várias contas** na aba Conexão — ligação simulada e repartição entre contas como no app), lotes e atraso. Conexão e envio reais só no **aplicativo desktop**. A aba **Licença** na prévia aceita qualquer serial com **8+ caracteres** para simular ativação; **Conectar** e **simulação de envio** exigem essa ativação (estado só em memória até recarregar). Abre um **modal estilo launcher** com **agradecimento pela compra** (e nota de demonstração na prévia). **Não mostrar nesta versão** grava no `localStorage` (`mensagemSistema_whatsNewDismissedFor`) até a versão mudar; **Fechar** ou clicar fora só fecha por agora. Na barra lateral há **Mostrar boas-vindas de novo** (limpa essa chave e reabre o modal). Em DevTools → Application → Local Storage também podes apagar a chave manualmente.

4. **Lançar versão nova:** além da tag/release, em `<dialog id="whatsNewModal">` (`index.html` + `preview.html`) podes trocar o conteúdo para **What's new** (título tipo “Novidades”, badge “What's new”, lista de alterações). Por agora o texto é só boas-vindas; mantém `preview-mock-api.js` → `getAppVersion` alinhado com `package.json` na prévia.

5. **App Electron:** o mesmo `styles/built.css` é usado em `index.html`.

6. **UI partilhada:** [`app/renderer/js/shared-ui.js`](app/renderer/js/shared-ui.js) expõe `window.MsUi` (tema, overlay de boas-vindas, toasts, **menu lateral**). [`app/renderer/js/ms-ui-shared.js`](app/renderer/js/ms-ui-shared.js) concentra helpers comuns (`debounce`, leitura de config do formulário, tabela de destinatários) usados por `renderer.js` e `preview.js`. Carregar `shared-ui.js` e `ms-ui-shared.js` antes de `renderer.js` / `preview.js`. O **tema** guarda-se em `localStorage` (`mensagemSistema_uiTheme`: `night` \| `dark` \| `light`); um script mínimo no `<head>` aplica-o cedo e evita flash. No **desktop**, aberto/fechado do drawer lateral guarda-se em `mensagemSistema_sidebarOpen` (`1`/`0`); no telemóvel o menu começa fechado e o ícone **hambúrguer** no topo abre/fecha. Ao mudar layout da **lista**, **sidebar** ou overlay de boas-vindas, mantém `index.html` e `preview.html` (e a lógica espelhada em `renderer.js` / `preview.js`) alinhados.

7. Iniciar o app em modo desenvolvimento: na raiz do projeto, após `npm install`, executa o script definido em `package.json` (campo `scripts.start` — habitualmente o comando que arranca o Electron).

8. Na primeira execução, na aba **Conexão**, liga **Conta 1** (e opcionalmente **Conta 2** / **Conta 3**) com **Conectar** e escaneia o QR no telemóvel. Cada conta usa pasta de sessão própria (ver abaixo). Não é preciso voltar a escanear a cada abertura, salvo logout ou limpeza de dados.

## Gerar o instalador (Windows)

1. Garantir que o WppConnect está compilado:
   ```bash
   npm run build:wppconnect
   ```

2. Gerar o instalador NSIS:
   ```bash
   npm run build
   ```
   O script `build` corre primeiro `npm run build:icons` (gera `build/icon.ico` e `app/assets/icon.png` a partir de [`scripts/build-app-icon.js`](scripts/build-app-icon.js)). Para só regenerar ícones: `npm run build:icons`.

3. O instalador e os arquivos de saída ficam em `dist/`. O NSIS está configurado como **assistente** (`oneClick: false`) com **`allowToChangeInstallationDirectory: true`**: o utilizador escolhe a pasta de instalação (Procurar…) e há atalhos na área de trabalho e no Menu Iniciar. **Após cada build**, convém abrir o `.exe` uma vez e confirmar que o assistente mostra o passo do diretório.

4. **Releases oficiais:** publicar o instalador na repo **https://github.com/CloudBlackhand/MS** (ver secção abaixo).

## Uso pelo cliente (após instalar)

1. Abrir **Mensagem Sistema** (atalho da área de trabalho ou Menu Iniciar).
2. **Lista e envio** (primeira aba na barra lateral): **tabela** (CSV `número;mensagem` + **Escolher PDF** opcional por linha) e **configurações de envio** (atraso min/máx, lotes, pausa, digitação simulada, DDD); **Salvar opções de envio** quando preferir.
3. **Conexão** (segunda aba): até **3 contas** (Conta 1–3). **Conectar** / **Desconectar** por conta; QR por cartão. Com **mais de uma conta ligada**, o envio **reparte-se automaticamente** entre elas: cada número respeita o seu atraso mín./máx. entre mensagens e a sua contagem de **lotes** (pausa entre lotes é **por conta**). O log e a barra de progresso indicam qual conta enviou (`Conta 1`, etc.).
4. Voltar a **Lista e envio** para **Enviar tudo** / **próximo lote** (é necessário ter **pelo menos uma** conta ligada), acompanhar progresso e log.
5. **Atualizações** (aba): o app consulta o GitHub ao abrir e ao **Verificar atualizações** (API `releases/latest`, com link de download para o `.exe` correto). Na build **instalada**, o **electron-updater** também verifica o `latest.yml` da mesma release e pode descarregar a atualização em segundo plano; quando estiver pronta, aparece um diálogo para **reiniciar** e concluir a instalação. Para isso funcionar, cada release no GitHub deve incluir `latest.yml` (e recomenda-se o `.blockmap`) — ver abaixo.

## Ícone da aplicação

- **Instalador e atalhos:** `build/icon.ico` (gerado por `npm run build:icons`).
- **Janela (barra de título / taskbar):** `app/assets/icon.png` no pacote; em desenvolvimento usa-se `build/icon.ico` se existir.
- O desenho é um **envelope / carta** (SVG em [`scripts/build-app-icon.js`](scripts/build-app-icon.js)); podes alterar o SVG no script e voltar a correr `npm run build:icons`.

## Assinatura de código (Windows)

- Para reduzir avisos do **SmartScreen** ao longo do tempo, usa um certificado de **code signing** de uma CA reconhecida pela Microsoft (processo comercial; **não** commits de `.pfx` no repositório — pasta `certs/` e `*.pfx` estão no `.gitignore`).
- Fluxo suportado pelo **electron-builder**: variáveis de ambiente **`CSC_LINK`** (caminho local para o `.pfx`, ou ficheiro/base64 conforme [documentação](https://www.electron.build/code-signing)) e **`CSC_KEY_PASSWORD`**.
- Com certificado configurado no ambiente, corre o build habitual (`npm run build` ou `npm run build:signed` — alias do mesmo comando; a assinatura só acontece se `CSC_*` estiver definido) e, em `package.json`, ativa assinatura em `win` (`signAndEditExecutable` / `signDlls`) conforme a doc do electron-builder.
- **Expectativa realista:** mesmo assinado, a reputação do ficheiro pode demorar a construir-se; EV costuma ser mais rápido para reputação, mas tem custo e requisitos extra.

## Licença por serial (vitalícia)

- O **instalador** valida seriais localmente (lista de hashes SHA-256 em `app/license/allowed-serial-hashes.js`). **Não publique** a folha com seriais em texto claro num repositório público.
- **Gerar novos seriais** (distribuidor): `npm run gen:license-serials` — cria `scripts/license-serials-PRIVATE.txt` (está no `.gitignore`) e imprime o bloco de hashes para colar em `allowed-serial-hashes.js`.
- **Cliente:** menu **Licença** → cola o serial → fica guardado em `%APPDATA%\mensagem-sistema\license.json` (só hash + data de ativação, sem serial em claro).
- **Sem licença ativa** pode usar a app; **Conectar WhatsApp** e o **envio de mensagens com anexo** (lista/envio) ficam bloqueados até ativar.

## Onde ficam os dados no PC

- **Sessões WhatsApp (WPPConnect / Chromium):**
  - **Conta 1:** `%APPDATA%\mensagem-sistema\whatsapp-session` (igual à versão antiga com uma só sessão).
  - **Conta 2 e 3:** `%APPDATA%\mensagem-sistema\whatsapp-sessions\session-2` e `...\session-3`.
- **Configurações** (atrasos, lotes, digitação simulada, DDD): `%APPDATA%\mensagem-sistema\settings.json`. O app **guarda sozinho** cerca de 1 s depois de alterar os campos; também pode usar **Salvar opções de envio agora**. O canal de atualizações está em [`app/config/update-channel.js`](app/config/update-channel.js) e deve coincidir com `package.json` → `build.publish`; validação: `npm run verify:update-repo` (também corre no início de `npm run build`).
- **Licença:** `%APPDATA%\mensagem-sistema\license.json` (após ativação).

## Publicar releases para o app detectar atualizações

Repositório fixo: **https://github.com/CloudBlackhand/MS** (também em `build.publish` no `package.json` para o electron-updater; alinhar com [`app/config/update-channel.js`](app/config/update-channel.js) se mudares de organização/repo).

1. Atualizar a versão em `package.json` antes do build (ex.: `1.0.1`).
2. Gerar o instalador com `npm run build`.
3. No GitHub **CloudBlackhand/MS**, criar uma **Release** com tag semântica (ex.: `v1.0.1`, alinhada com `package.json`).
4. **Anexar à release** (todos na mesma release):
   - o **instalador NSIS** (`.exe` em `dist/`, ex.: `Mensagem Sistema Setup 1.0.1.exe`);
   - **`latest.yml`** (em `dist/`) — **obrigatório** para o **electron-updater** encontrar metadados;
   - o ficheiro **`.exe.blockmap`** (em `dist/`) — recomendado para atualizações diferenciais menores.
5. A aba **Atualizações** usa a API `releases/latest` e escolhe um asset cujo nome termina em **`.exe`** (não depende da ordem dos assets). O **electron-updater** usa o `latest.yml` da mesma release.

### Publicar com GitHub Actions (artefactos)

- Workflow [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml): corre em **push** de tags `v*` ou **manualmente** (`workflow_dispatch`).
- Faz `npm ci` e `npm run build` no runner **windows-latest** e faz upload do artefacto **windows-installer** (`.exe`, `latest.yml`, `*.blockmap`). Depois podes descarregar o ZIP dos artefactos e anexá-los à Release (ou automatizar publish com `GH_TOKEN` — fora do fluxo mínimo).

### Publish automático (opcional)

- Com um **PAT** ou token com permissão de conteúdos no repositório, podes usar `npx electron-builder --publish always` após o build (variável **`GH_TOKEN`** no ambiente). **Não** coloques o token no código; usa secrets do GitHub ou variáveis locais.

## Formato do CSV

- Separador: `;` (ponto e vírgula).
- Colunas: **número** (obrigatório), **mensagem** (obrigatório). O PDF é escolhido na tabela com **Escolher PDF**.
- Número pode ser com ou sem DDD/código do país; o app usa o “DDD padrão” quando o número tem até 10 dígitos.

## Avisos

- **WhatsApp**: enviar muitas mensagens em pouco tempo pode levar a bloqueios. Use atrasos maiores (30–60 s), mensagens personalizadas e volume moderado. **Várias contas** não substituem boas práticas; podem aumentar uso de rede e risco se o padrão for agressivo.
- **Recursos**: o app usa cerca de 200–400 MB em disco (Chromium/Node embutidos). **Cada conta ligada** mantém um browser interno adicional — contar com **mais RAM** (ordem de grandeza: centenas de MB por sessão). Na primeira conexão o navegador interno pode demorar um pouco a abrir.
