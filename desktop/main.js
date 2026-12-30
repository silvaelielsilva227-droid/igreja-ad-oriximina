// App para Windows: leva o sistema dentro dele, conversa direto com o Firebase e
// mantém a pasta "AD Oriximiná" com os arquivos da igreja neste computador.
const { app, BrowserWindow, shell, ipcMain, dialog, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fsSync = require('fs');
const arq = require('./arquivos');

// O sistema vai dentro do programa (pasta "sistema"); só os dados vêm do Firebase
const SITE = 'app://sistema/', ARQUIVOS = path.join(__dirname, 'sistema');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
function servir(req) {
  const u = new URL(req.url), alvo = path.join(ARQUIVOS, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (u.host !== 'sistema' || !alvo.startsWith(ARQUIVOS + path.sep) || !fsSync.existsSync(alvo)) return new Response('Não encontrado', { status: 404 });
  return net.fetch(pathToFileURL(alvo).toString());
}
const NOME_PASTA = 'AD Oriximiná';
let win = null;

/* ---------- Pasta da igreja ---------- */
const arqConfig = () => path.join(app.getPath('userData'), 'pasta.json');
function raiz() {
  try { const c = JSON.parse(fsSync.readFileSync(arqConfig(), 'utf8')); if (c.raiz) return c.raiz; } catch (e) { /* usa o padrão */ }
  return path.join(app.getPath('documents'), NOME_PASTA);
}
const ACOES = {
  local: () => raiz(),
  async escolher() {
    const r = await dialog.showOpenDialog(win, { title: 'Onde guardar a pasta AD Oriximiná?', buttonLabel: 'Guardar aqui', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = r.filePaths[0], nova = path.basename(p) === NOME_PASTA ? p : path.join(p, NOME_PASTA);
    fsSync.writeFileSync(arqConfig(), JSON.stringify({ raiz: nova }));
    return nova;
  },
  criar: p => arq.criar(raiz(), p),
  gravar: (p, d) => arq.gravar(raiz(), p, d),
  ler: p => arq.ler(raiz(), p),
  mover: (a, b) => arq.mover(raiz(), a, b),
  listar: p => arq.listar(raiz(), p),
  async abrir(p) {
    const alvo = arq.caminho(raiz(), p);
    const s = fsSync.existsSync(alvo) && fsSync.statSync(alvo);
    if (!s) throw new Error('Ainda não existe.');
    if (s.isDirectory() || arq.ABRIVEIS.test(alvo)) await shell.openPath(alvo); else shell.showItemInFolder(alvo);
  },
};
ipcMain.handle('pasta', (ev, acao, ...args) => {
  // Só a página do sistema pode mexer na pasta
  if (!ev.senderFrame || ev.senderFrame !== win?.webContents.mainFrame || !ev.senderFrame.url.startsWith(SITE)) throw new Error('Não permitido.');
  if (!Object.hasOwn(ACOES, acao)) throw new Error('Ação desconhecida.');
  return ACOES[acao](...args);
});

/* ---------- Janela ---------- */
function criarJanela() {
  win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 380, minHeight: 600,
    backgroundColor: '#ffffff', autoHideMenuBar: true, show: false,
    title: 'AD Extensão de Oriximiná',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => win.show());
  win.loadURL(SITE);
  // Links externos (WhatsApp, mapas, e-mail) abrem no navegador padrão
  const externo = url => { if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { externo(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(SITE)) { e.preventDefault(); externo(url); } });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    protocol.handle('app', servir);
    // Todo aparelho já começa com a pasta pronta, mesmo antes do login
    for (const p of ['Membros', 'História da igreja', 'Patrimônio', 'Financeiro', 'Cultos', 'Eventos', 'Backup']) await arq.criar(raiz(), [p]).catch(() => {});
    criarJanela();
  });
  app.on('window-all-closed', () => app.quit());
}
