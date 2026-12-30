// Abre o app num emulador, atualiza para uma versão de mentira e confere se tudo volta certo.
const { execSync } = require('child_process'), PKG = 'br.org.adoriximina.gestao';
const adb = c => execSync('adb ' + c, { encoding: 'utf8' }).trim(), z = ms => new Promise(r => setTimeout(r, ms));
const aviso = (t, ok = true) => console.log(`::${ok ? 'notice' : 'error'} title=Teste Android::${String(t).replace(/\r?\n/g, ' | ').slice(0, 2500)}`);
const confere = (nome, v, ok) => { aviso(`${ok ? 'PASSOU' : 'FALHOU'} ${nome}: ${JSON.stringify(v)}`, ok); if (!ok) throw new Error(nome); };
let ws, n = 0; const espera = new Map();
async function ligar() {
  // Cada abertura usa uma ligação nova: a antiga aponta para o aplicativo que já foi fechado
  if (ws) { ws.close(); ws = null; } espera.clear();
  let pid, alvo, ultimo = '';
  for (let i = 0; i < 40 && !alvo; i++) {
    await z(1500);
    try { pid = adb(`shell pidof ${PKG}`); adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`); alvo = (await (await fetch('http://127.0.0.1:9222/json', { headers: { connection: 'close' }, signal: AbortSignal.timeout(4000) })).json()).find(p => p.type === 'page' && /localhost/.test(p.url)); } catch (e) { ultimo = `pid ${pid} ${e.message} ${e.cause || ''}`; }
  }
  if (!alvo) throw new Error('o app não abriu: ' + ultimo);
  ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((ok, er) => { ws.onopen = ok; ws.onerror = er; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (espera.has(d.id)) { espera.get(d.id)(d); espera.delete(d.id); } };
}
const manda = (method, params = {}) => new Promise((ok, er) => { const id = ++n; espera.set(id, ok); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => espera.delete(id) && er(new Error('sem resposta: ' + method)), 20000); });
const js = async s => { const r = (await manda('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500)); return r.result.value; };
// Diz qual parte parou: a página, a leitura dos arquivos ou a conversa com o Android
const PARTES = { pagina: '1', abriu: '!!window.__abriu', arquivos: "(await fetch('versao.json', { cache: 'no-store' })).status", android: "(await Capacitor.nativePromise('WebView', 'getServerBasePath', {})).path.split('/').pop()" };
async function sinais() {
  const r = {};
  for (const [k, v] of Object.entries(PARTES)) {
    const t = Date.now(); let quando;
    const x = await Promise.race([js(`return ${v}`).catch(e => 'ERRO ' + e.message.slice(0, 80)), new Promise(ok => { quando = setTimeout(ok, 8000, 'PAROU'); })]);
    clearTimeout(quando); r[k] = x; r.ms = Math.max(r.ms || 0, Date.now() - t);
  }
  return r;
}
// O motivo que o próprio Android registrou para os últimos fechamentos
const motivo = () => { try { return adb(`shell dumpsys activity exit-info ${PKG}`).split('\n').map(l => l.trim()).filter(l => /reason=|description=/.test(l)).slice(0, 6).join(' ').slice(0, 700); } catch (e) { return 'sem motivo'; } };
// Logo depois de ligar, o Google Play Services se reinicia e derruba os aplicativos que dependem dele.
// Espera isso passar com o app aberto; qualquer outro motivo de fechamento reprova o teste
async function acalmar() {
  const pid = p => { try { return adb('shell pidof ' + p); } catch (e) { return ''; } };
  const abre = () => adb(`shell am start -W -n ${PKG}/.MainActivity`);
  let gms = pid('com.google.android.gms.persistent'), desde = Date.now(), quedas = 0; const t = Date.now();
  abre();
  while (Date.now() - t < 240000 && (Date.now() - t < 100000 || Date.now() - desde < 60000)) {
    await z(2000);
    const g = pid('com.google.android.gms.persistent'); if (g !== gms) { gms = g; desde = Date.now(); }
    if (!pid(PKG)) { quedas++; const m = motivo(); if (!/DEPENDENCY DIED/.test(m)) throw new Error('o app fechou sozinho: ' + m); abre(); }
  }
  aviso(`celular virtual pronto em ${Math.round((Date.now() - t) / 1000)} s; o Play Services derrubou o app ${quedas} vez(es)`);
}
const parou = r => /PAROU|ERRO/.test(JSON.stringify(r)) || !r.abriu;
const registro = () => { try { return adb('logcat -d -t 1500').split('\n').filter(l => /chromium|Capacitor|AndroidRuntime|ANR|adoriximina|lowmemory/i.test(l)).slice(-14).map(l => l.slice(19, 170)).join(' | '); } catch (e) { return 'sem registro'; } };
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
  await acalmar(); await abrir(); let e = await estado(); const original = e.versao;
  confere('abre com o sistema de dentro', e, e.abriu && /Continuar com e-mail/.test(e.tela));
  const fb = await js(`const { FIREBASE_CONFIG: c } = await import('./js/firebase-config.js'); return (await fetch('https://firestore.googleapis.com/v1/projects/' + c.projectId + '/databases/(default)/documents/config/geral')).status`);
  confere('fala com o Firebase e ele recusa quem não entrou', fb, fb === 403);
  const doc = await js(`const f = (m, o) => Capacitor.nativePromise('Filesystem', m, { directory: 'DOCUMENTS', ...o }); await f('writeFile', { path: 'AD Teste/a.txt', data: 'ok', encoding: 'utf8', recursive: true }); return (await f('readFile', { path: 'AD Teste/a.txt', encoding: 'utf8' })).data`);
  confere('grava na pasta Documentos', doc, doc === 'ok');
  await js(`localStorage.setItem('marca', 'guardado')`);
  await atualizar('90.0.0', 'index.html', `t => t.replace('<title>', '<meta name="nova" content="sim"><title>')`);
  e = await estado(); confere('atualizou sem reinstalar', e, e.versao === '90.0.0' && e.nova && e.abriu && e.marca === 'guardado');
  // Fecha e abre várias vezes. Se parar, uma ligação nova mostra se foi o aplicativo ou só a ligação do teste
  const vezes = [];
  for (let i = 0; i < 12; i++) {
    adb(`shell am force-stop ${PKG}`); adb(`shell am start -W -n ${PKG}/.MainActivity`); await ligar(); await z(4000);
    let r = await sinais();
    if (parou(r)) { const antes = r; await ligar(); r = await sinais(); aviso(`Abertura ${i + 1} parou ${JSON.stringify(antes)}; em ligação nova ${JSON.stringify(r)}. ${registro()}`, !parou(r)); if (parou(r)) throw new Error('o aplicativo parou ao abrir'); }
    vezes.push(r.ms);
  }
  e = await estado(); confere(`abriu 12 vezes seguidas (${vezes.join(', ')} ms) e continua atualizado`, e, e.versao === '90.0.0' && e.nova && e.marca === 'guardado');
  await atualizar('91.0.0', 'js/app.js', `() => 'isto nao e codigo ((('`);
  const q = await js(`return { abriu: !!window.__abriu }`); confere('versão com defeito não abre', q, !q.abriu);
  await z(24000); e = await estado(); confere('voltou sozinho para a versão instalada', e, e.versao === original && e.abriu && e.marca === 'guardado');
  await abrir(); e = await estado(); confere('segue bom depois de reabrir', e, e.versao === original && e.abriu);
  process.exit(0);
})().catch(e => { aviso('ERRO ' + (e.stack || e) + ' MOTIVO ' + motivo() + ' ' + registro(), false); process.exit(1); });
