// Abre o app num emulador, atualiza para uma versão de mentira e confere se tudo volta certo.
const { execSync } = require('child_process'), PKG = 'br.org.adoriximina.gestao';
const adb = c => execSync('adb ' + c, { encoding: 'utf8' }).trim(), z = ms => new Promise(r => setTimeout(r, ms));
const aviso = (t, ok = true) => console.log(`::${ok ? 'notice' : 'error'} title=Teste Android::${String(t).replace(/\r?\n/g, ' | ').slice(0, 900)}`);
const confere = (nome, v, ok) => { aviso(`${ok ? 'PASSOU' : 'FALHOU'} ${nome}: ${JSON.stringify(v)}`, ok); if (!ok) throw new Error(nome); };
let ws, n = 0; const espera = new Map();
async function ligar() {
  let pid, alvo;
  for (let i = 0; i < 40 && !alvo; i++) {
    await z(1500);
    try { pid = adb(`shell pidof ${PKG}`); adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`); alvo = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.type === 'page' && /localhost/.test(p.url)); } catch (e) { /* ainda abrindo */ }
  }
  if (!alvo) throw new Error('o app não abriu');
  ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((ok, er) => { ws.onopen = ok; ws.onerror = er; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (espera.has(d.id)) { espera.get(d.id)(d); espera.delete(d.id); } };
}
const manda = (method, params = {}) => new Promise((ok, er) => { const id = ++n; espera.set(id, ok); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => espera.delete(id) && er(new Error('sem resposta: ' + method)), 20000); });
const js = async s => { const r = (await manda('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500)); return r.result.value; };
const abrir = async () => { adb(`shell am force-stop ${PKG}`); adb(`shell am start -W -n ${PKG}/.MainActivity`); await ligar(); await z(6000); };
const estado = () => js(`return { versao: (await (await fetch('versao.json', { cache: 'no-store' })).json()).versao, nova: !!document.querySelector('meta[name=nova]'), abriu: !!window.__abriu, marca: localStorage.getItem('marca'), tela: document.querySelector('#auth').innerText.slice(0, 120), base: (await Capacitor.nativePromise('WebView', 'getServerBasePath', {})).path }`);
// Versão publicada de mentira: troca as respostas do GitHub dentro da página
const falsa = (v, arquivo, conteudo) => `(() => { const o = window.fetch.bind(window), hx = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
  window.fetch = async (u, x) => { u = String(u);
    if (u.includes('api.github.com')) return new Response(JSON.stringify({ tag_name: 'apps-v${v}' }));
    if (!u.includes('githubusercontent')) return o(u, x);
    const t = (${conteudo})(await (await o('${arquivo}', { cache: 'no-store' })).text());
    if (u.endsWith('versao.json')) { const m = await (await o('versao.json', { cache: 'no-store' })).json(); m.versao = '${v}'; m.novidades = ['Teste']; m.arquivos['${arquivo}'] = await hx(new TextEncoder().encode(t)); return new Response(JSON.stringify(m)); }
    return new Response(t); }; })()`;
async function atualizar(v, arquivo, conteudo) {
  await manda('Page.enable'); const { result } = await manda('Page.addScriptToEvaluateOnNewDocument', { source: falsa(v, arquivo, conteudo) });
  await manda('Page.reload'); await z(9000);
  const msg = await js(`return document.querySelector('#modal').open ? document.querySelector('#modal').innerText : 'sem mensagem'`);
  confere('mensagem ao abrir', msg, msg.includes(v));
  await manda('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier });
  await js(`document.querySelector('#modalFoot [type=submit]').click()`); await z(9000);
}
(async () => {
  await abrir(); let e = await estado(); const original = e.versao;
  confere('abre com o sistema de dentro', e, e.abriu && /Continuar com e-mail/.test(e.tela));
  const fb = await js(`const { FIREBASE_CONFIG: c } = await import('./js/firebase-config.js'); return (await fetch('https://firestore.googleapis.com/v1/projects/' + c.projectId + '/databases/(default)/documents/config/geral')).status`);
  confere('fala com o Firebase e ele recusa quem não entrou', fb, fb === 403);
  const doc = await js(`const f = (m, o) => Capacitor.nativePromise('Filesystem', m, { directory: 'DOCUMENTS', ...o }); await f('writeFile', { path: 'AD Teste/a.txt', data: 'ok', encoding: 'utf8', recursive: true }); return (await f('readFile', { path: 'AD Teste/a.txt', encoding: 'utf8' })).data`);
  confere('grava na pasta Documentos', doc, doc === 'ok');
  await js(`localStorage.setItem('marca', 'guardado')`);
  await atualizar('90.0.0', 'index.html', `t => t.replace('<title>', '<meta name="nova" content="sim"><title>')`);
  e = await estado(); confere('atualizou sem reinstalar', e, e.versao === '90.0.0' && e.nova && e.abriu && e.marca === 'guardado');
  await abrir(); e = await estado(); confere('continua atualizado depois de fechar e abrir', e, e.versao === '90.0.0' && e.nova && e.marca === 'guardado');
  await atualizar('91.0.0', 'js/app.js', `() => 'isto nao e codigo ((('`);
  const q = await js(`return { abriu: !!window.__abriu }`); confere('versão com defeito não abre', q, !q.abriu);
  await z(24000); e = await estado(); confere('voltou sozinho para a versão instalada', e, e.versao === original && e.abriu && e.marca === 'guardado');
  await abrir(); e = await estado(); confere('segue bom depois de reabrir', e, e.versao === original && e.abriu);
  process.exit(0);
})().catch(e => { aviso('ERRO ' + (e.stack || e), false); process.exit(1); });
