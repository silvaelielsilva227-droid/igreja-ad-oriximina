// App para Windows: leva o sistema dentro dele, conversa direto com o Firebase e
// mantém a pasta "AD Oriximiná" com os arquivos da igreja neste computador.
const { app, BrowserWindow, shell, ipcMain, dialog, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fsSync = require('fs');
const arq = require('./arquivos');

// O sistema vai dentro do programa (pasta "sistema"); só os dados vêm do Firebase
const SITE = 'app://sistema/', ORIGINAL = path.join(__dirname, 'sistema');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
async function servir(req) {
  const u = new URL(req.url), alvo = path.join(usando, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (u.host !== 'sistema' || !alvo.startsWith(usando + path.sep) || !fsSync.existsSync(alvo)) return new Response('Não encontrado', { status: 404 });
  // Sem guardar cópia: depois de atualizar, tudo tem de vir da versão nova
  const r = await net.fetch(pathToFileURL(alvo).toString());
  return new Response(r.body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Cache-Control': 'no-store' } });
}

/* ---------- Atualização ----------
   A versão nova fica em userData/sistema-X.Y.Z. Se ela não abrir direito, volta a que veio instalada. */
let usando = ORIGINAL, vigia = null;
const VERSAO = /^\d+\.\d+\.\d+$/, fichaAtual = () => path.join(app.getPath('userData'), 'atualizacao.json');
const pastaDe = v => { if (!VERSAO.test(v)) throw new Error('Versão inválida.'); return path.join(app.getPath('userData'), 'sistema-' + v); };
const lerJson = p => { try { return JSON.parse(fsSync.readFileSync(p, 'utf8')); } catch (e) { return null; } };
const maisNova = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
function escolherVersao() {
  const f = lerJson(fichaAtual()), original = (lerJson(path.join(ORIGINAL, 'versao.json')) || {}).versao || '0.0.0';
  usando = f && VERSAO.test(f.versao) && maisNova(f.versao, original) && fsSync.existsSync(path.join(pastaDe(f.versao), 'versao.json')) ? pastaDe(f.versao) : ORIGINAL;
}
function vigiar() {
  clearTimeout(vigia); if (usando === ORIGINAL) return;
  vigia = setTimeout(() => { fsSync.rmSync(fichaAtual(), { force: true }); usando = ORIGINAL; if (win) win.loadURL(SITE); }, 25000);
}
const ATUALIZA = {
  gravar(v, p, dados) {
    const base = pastaDe(v), alvo = path.join(base, String(p)); if (!alvo.startsWith(base + path.sep)) throw new Error('Caminho inválido.');
    fsSync.mkdirSync(path.dirname(alvo), { recursive: true }); fsSync.writeFileSync(alvo, Buffer.from(dados));
  },
  async ativar(v) {
    if (!fsSync.existsSync(path.join(pastaDe(v), 'versao.json'))) throw new Error('Versão incompleta.');
    fsSync.writeFileSync(fichaAtual(), JSON.stringify({ versao: v })); usando = pastaDe(v);
    await win.webContents.session.clearCache(); vigiar(); setTimeout(() => win.loadURL(SITE), 50);
  },
  abriu() {
    clearTimeout(vigia); const base = app.getPath('userData');
    for (const n of fsSync.readdirSync(base)) if (/^sistema-\d+\.\d+\.\d+$/.test(n) && path.join(base, n) !== usando) fsSync.rmSync(path.join(base, n), { recursive: true, force: true });
  },
};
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
const responder = acoes => (ev, acao, ...args) => {
  // Só a página do sistema pode mexer na pasta
  if (!ev.senderFrame || ev.senderFrame !== win?.webContents.mainFrame || !ev.senderFrame.url.startsWith(SITE)) throw new Error('Não permitido.');
  if (!Object.hasOwn(acoes, acao)) throw new Error('Ação desconhecida.');
  return acoes[acao](...args);
};
ipcMain.handle('pasta', responder(ACOES));
ipcMain.handle('atualiza', responder(ATUALIZA));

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
    escolherVersao(); vigiar();
    // Todo aparelho já começa com a pasta pronta, mesmo antes do login
    for (const p of ['Membros', 'História da igreja', 'Patrimônio', 'Financeiro', 'Cultos', 'Eventos', 'Backup']) await arq.criar(raiz(), [p]).catch(() => {});
    criarJanela();
  });
  app.on('window-all-closed', () => app.quit());
}
