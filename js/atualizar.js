/* =====================================================================
   Atualização do aplicativo sem reinstalar.
   Baixa os arquivos da versão publicada, confere um por um e só então troca.
   Os dados ficam no Firebase e neste aparelho: nada deles é tocado.
   ===================================================================== */
import { base64 } from './pasta.js?v=4.7';
const REPO = 'silvaelielsilva227-droid/igreja-ad-oriximina';
const cap = (plugin, metodo, o = {}) => window.Capacitor.nativePromise(plugin, metodo, o);
const temCap = () => !!(window.Capacitor && window.Capacitor.nativePromise && (window.Capacitor.PluginHeaders || []).some(h => h.name === 'WebView'));
export const disponivel = () => !!window.adAtualiza || temCap();

const maior = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
export const atual = async () => (await fetch('versao.json', { cache: 'no-store' })).json();
export async function procurar() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' }); if (!r.ok) throw new Error('consulta ' + r.status);
  const tag = String((await r.json()).tag_name || ''), v = (/^apps-v(\d+\.\d+\.\d+)$/.exec(tag) || [])[1];
  if (!v || !maior(v, (await atual()).versao)) return null;
  const base = `https://raw.githubusercontent.com/${REPO}/${tag}/`, m = await fetch(base + 'versao.json'); if (!m.ok) throw new Error('versão ' + m.status);
  const nova = await m.json(); if (nova.versao !== v) throw new Error('versão diferente');
  return { ...nova, base };
}

const hash = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
const baixar = async u => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.arrayBuffer(); };
async function obter(p, h, base) {
  // O que não mudou é aproveitado do próprio aparelho
  try { const b = await baixar(p); if (await hash(b) === h) return b; } catch (e) { /* arquivo novo */ }
  const b = await baixar(base + p); if (await hash(b) !== h) throw new Error('arquivo diferente: ' + p);
  return b;
}
export async function aplicar(nova, progresso = () => {}) {
  const lista = Object.entries(nova.arquivos), prontos = [], pasta = 'sistema-' + nova.versao;
  for (const [p, h] of lista) { prontos.push([p, new Uint8Array(await obter(p, h, nova.base))]); progresso(prontos.length / lista.length); }
  const { base, ...ficha } = nova; prontos.push(['versao.json', new TextEncoder().encode(JSON.stringify(ficha))]);
  if (window.adAtualiza) {
    for (const [p, b] of prontos) await window.adAtualiza.gravar(nova.versao, p, b);
    return window.adAtualiza.ativar(nova.versao);
  }
  for (const [p, b] of prontos) await cap('Filesystem', 'writeFile', { directory: 'DATA', path: `${pasta}/${p}`, data: base64(b), recursive: true });
  const { uri } = await cap('Filesystem', 'getUri', { directory: 'DATA', path: pasta });
  // As duas ordens vão juntas: a primeira já recarrega a tela
  cap('WebView', 'setServerBasePath', { path: decodeURIComponent(uri.replace(/^file:\/\//, '')) });
  await cap('WebView', 'persistServerBasePath');
}
/* A versão abriu bem: avisa o programa e limpa as versões antigas */
export async function abriuBem() {
  window.__abriu = true;
  if (window.adAtualiza) return window.adAtualiza.abriu();
  if (!temCap()) return;
  const usando = String((await cap('WebView', 'getServerBasePath')).path || '').split('/').pop();
  const { files } = await cap('Filesystem', 'readdir', { directory: 'DATA', path: '' });
  for (const f of files) if (/^sistema-\d+\.\d+\.\d+$/.test(f.name) && f.name !== usando) await cap('Filesystem', 'rmdir', { directory: 'DATA', path: f.name, recursive: true });
}
