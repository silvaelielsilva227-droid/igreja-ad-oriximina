// Leitura e gravação na pasta da igreja. Tudo é limitado à pasta raiz:
// nomes são validados e nenhum caminho consegue sair dela.
const fs = require('fs/promises');
const path = require('path');

const RESERVADOS = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const PROIBIDAS = /\.(exe|bat|cmd|com|scr|msi|ps1|vbs|vbe|js|jse|wsf|hta|lnk|reg|cpl|jar|pif)$/i;
const ABRIVEIS = /\.(html|pdf|jpe?g|png|gif|webp|bmp|txt|csv|docx?|xlsx?|pptx?|odt|ods|mp3|m4a|wav|mp4|mov)$/i;
const LIMITE = 60 * 1024 * 1024;

function caminho(raiz, partes) {
  if (!Array.isArray(partes) || partes.length > 6) throw new Error('Caminho inválido.');
  for (const p of partes) {
    if (typeof p !== 'string' || !p || p.length > 120 || /[<>:"/\\|?*\x00-\x1f]/.test(p) || /[. ]$/.test(p) || RESERVADOS.test(p)) throw new Error('Nome inválido: ' + p);
  }
  const base = path.resolve(raiz), alvo = path.resolve(base, ...partes);
  if (alvo !== base && !alvo.startsWith(base + path.sep)) throw new Error('Caminho fora da pasta.');
  return alvo;
}
async function criar(raiz, partes) { await fs.mkdir(caminho(raiz, partes), { recursive: true }); }
async function gravar(raiz, partes, dados) {
  const alvo = caminho(raiz, partes);
  if (!partes.length || PROIBIDAS.test(alvo)) throw new Error('Este tipo de arquivo não é permitido.');
  const buf = typeof dados === 'string' ? Buffer.from(dados, 'utf8') : Buffer.from(dados);
  if (buf.length > LIMITE) throw new Error('Arquivo maior que 60 MB.');
  await fs.mkdir(path.dirname(alvo), { recursive: true });
  const tmp = alvo + '.tmp';
  await fs.writeFile(tmp, buf);
  try { await fs.rename(tmp, alvo); } catch (e) { await fs.rm(tmp, { force: true }); throw e; }
}
async function ler(raiz, partes) { try { return await fs.readFile(caminho(raiz, partes), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }
async function mover(raiz, de, para) {
  const a = caminho(raiz, de), b = caminho(raiz, para);
  if (a.toLowerCase() !== b.toLowerCase()) { const existe = await fs.stat(b).then(() => true, () => false); if (existe) throw new Error('Já existe uma pasta com esse nome.'); }
  await fs.rename(a, b);
}
async function listar(raiz, partes) {
  let itens;
  try { itens = await fs.readdir(caminho(raiz, partes), { withFileTypes: true }); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  return Promise.all(itens.filter(i => !i.name.endsWith('.tmp')).map(async i => {
    const s = await fs.stat(path.join(caminho(raiz, partes), i.name)).catch(() => null);
    return { nome: i.name, pasta: i.isDirectory(), tamanho: s ? s.size : 0, data: s ? s.mtimeMs : 0 };
  }));
}
module.exports = { caminho, criar, gravar, ler, mover, listar, ABRIVEIS };
