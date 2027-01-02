/* =====================================================================
   Pasta "AD Oriximiná" no computador.
   - No programa do Windows usa a ponte window.adPasta (Documentos).
   - No Chrome/Edge usa a pasta que a pessoa escolher.
   Só cria e atualiza arquivos. Nunca apaga nada da pasta.
   ===================================================================== */
export const NOME_RAIZ = 'AD Oriximiná';
const INDICE = ['Sistema', 'indice.json'];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export const estado = { tipo: null, fase: 'indisponivel', local: '', ultima: 0, gravando: false, falhas: [] };
let avisar = () => {}, raizWeb = null, indice = null, vistos = new Map(), fila = null, novas = [];

/* ---------- Nomes seguros para o Windows ---------- */
export function nomeSeguro(s, padrao = 'Sem nome') {
  let n = String(s || '').normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '');
  if (!n || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = padrao;
  return n;
}

/* ---------- Navegador (File System Access) ---------- */
const bd = modo => new Promise((ok, erro) => {
  const r = indexedDB.open('ad-pasta', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('h');
  r.onerror = () => erro(r.error);
  r.onsuccess = () => ok(r.result.transaction('h', modo).objectStore('h'));
});
const lembrar = async h => { const s = await bd('readwrite'); s.put(h, 'raiz'); };
const recordar = async () => { const s = await bd('readonly'); return new Promise(ok => { const r = s.get('raiz'); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); };
async function dirWeb(partes, create) { let d = raizWeb; for (const p of partes) d = await d.getDirectoryHandle(p, { create }); return d; }
const web = {
  async criar(p) { await dirWeb(p, true); },
  async gravar(p, dados) { const d = await dirWeb(p.slice(0, -1), true), f = await d.getFileHandle(p[p.length - 1], { create: true }), w = await f.createWritable(); await w.write(dados); await w.close(); },
  async ler(p) { try { return await (await (await dirWeb(p.slice(0, -1), false)).getFileHandle(p[p.length - 1])).getFile().then(f => f.text()); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } },
  async listar(p) {
    let d; try { d = await dirWeb(p, false); } catch (e) { return []; }
    const out = [];
    for await (const [nome, h] of d.entries()) { const f = h.kind === 'file' ? await h.getFile() : null; out.push({ nome, pasta: !f, tamanho: f ? f.size : 0, data: f ? f.lastModified : 0 }); }
    return out;
  },
  async abrir(p) {
    const f = await (await (await dirWeb(p.slice(0, -1), false)).getFileHandle(p[p.length - 1])).getFile();
    const a = document.createElement('a'); a.href = URL.createObjectURL(f);
    if (/^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(f.type)) { a.target = '_blank'; a.rel = 'noopener'; } else a.download = f.name;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
};
/* ---------- App Android (plugin Filesystem do Capacitor) ---------- */
const temCelular = () => !!(window.Capacitor && window.Capacitor.nativePromise && (window.Capacitor.PluginHeaders || []).some(h => h.name === 'Filesystem'));
let raizCel = NOME_RAIZ;
const fsCel = (metodo, o) => window.Capacitor.nativePromise('Filesystem', metodo, { directory: 'DOCUMENTS', ...o });
const onde = p => [raizCel, ...p].join('/');
export const base64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const celular = {
  async criar(p) { try { await fsCel('mkdir', { path: onde(p), recursive: true }); } catch (e) { if (!/exist/i.test(e.message || '')) throw e; } },
  gravar: (p, dados) => fsCel('writeFile', { path: onde(p), recursive: true, ...(typeof dados === 'string' ? { data: dados, encoding: 'utf8' } : { data: base64(dados) }) }),
  async ler(p) { try { return (await fsCel('readFile', { path: onde(p), encoding: 'utf8' })).data; } catch (e) { return null; } },
  mover: (a, b) => fsCel('rename', { from: onde(a), to: onde(b), toDirectory: 'DOCUMENTS' }),
  async listar(p) { try { return (await fsCel('readdir', { path: onde(p) })).files.map(f => ({ nome: f.name, pasta: f.type === 'directory', tamanho: f.size || 0, data: f.mtime || 0 })); } catch (e) { return []; } },
  async abrir() { throw new Error('No celular, abra pelo aplicativo Arquivos, em Documentos.'); },
};
async function ligarCelular() {
  try { await fsCel('requestPermissions', {}); } catch (e) { /* Android 11+ não precisa */ }
  // Se o app foi reinstalado, o Android não deixa mexer na pasta antiga: usa outra
  for (let i = 1; i <= 5; i++) {
    raizCel = i === 1 ? NOME_RAIZ : `${NOME_RAIZ} (${i})`;
    try { await celular.gravar(['Sistema', 'aparelho.txt'], 'Pasta criada pelo app AD Oriximiná.'); return mudar({ tipo: 'celular', fase: 'pronto', local: 'Documentos/' + raizCel }); } catch (e) { /* tenta a próxima */ }
  }
  mudar({ fase: 'indisponivel' });
}
const disco = () => (estado.tipo === 'app' ? window.adPasta : estado.tipo === 'celular' ? celular : web);

/* ---------- Ligar / escolher ---------- */
const mudar = m => { Object.assign(estado, m); avisar(estado); };
export async function iniciar(cb) {
  avisar = cb || avisar;
  if (window.adPasta) { try { mudar({ tipo: 'app', fase: 'pronto', local: await window.adPasta.local() }); } catch (e) { mudar({ fase: 'indisponivel' }); } return; }
  if (temCelular()) return ligarCelular();
  if (!window.showDirectoryPicker) return mudar({ fase: 'indisponivel' });
  raizWeb = await recordar().catch(() => null);
  if (!raizWeb) return mudar({ tipo: 'web', fase: 'escolher' });
  const p = await raizWeb.queryPermission({ mode: 'readwrite' }).catch(() => 'denied');
  mudar({ tipo: 'web', fase: p === 'granted' ? 'pronto' : 'reconectar', local: raizWeb.name });
}
export async function escolher() {
  if (estado.tipo === 'app') { const l = await window.adPasta.escolher(); if (!l) return false; zerar(); mudar({ local: l }); return true; }
  let h;
  try { h = await window.showDirectoryPicker({ id: 'ad-oriximina', mode: 'readwrite', startIn: 'documents' }); }
  catch (e) { if (e.name === 'AbortError') return false; throw e; }
  raizWeb = h.name === NOME_RAIZ ? h : await h.getDirectoryHandle(NOME_RAIZ, { create: true });
  zerar(); await lembrar(raizWeb).catch(() => {});
  mudar({ fase: 'pronto', local: h.name === NOME_RAIZ ? h.name : `${h.name} › ${NOME_RAIZ}` });
  return true;
}
export async function reconectar() {
  const ok = (await raizWeb.requestPermission({ mode: 'readwrite' })) === 'granted';
  if (ok) mudar({ fase: 'pronto' });
  return ok;
}
function zerar() { indice = null; vistos = new Map(); }
export function parar() { clearTimeout(fila); fila = null; zerar(); }

/* ---------- Conteúdo dos arquivos ---------- */
const dinheiro = v => (Number(v) || 0).toFixed(2).replace('.', ',');
const dataBR = s => (s ? s.split('-').reverse().join('/') : '');
const celula = c => { let s = String(c ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const csv = linhas => '\ufeff' + linhas.map(l => l.map(celula).join(';')).join('\r\n') + '\r\n';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pagina = (titulo, corpo) => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${e(titulo)}</title>
<style>body{font:15px/1.55 "Segoe UI",Arial,sans-serif;color:#1c2733;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:25px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 8px;color:#1b4f8a}.sub{color:#5b6876;margin:0 0 24px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #dde3e9;vertical-align:top}th{width:34%;font-weight:600;color:#445160}.n{text-align:right}img{max-width:100%;border-radius:4px}.foto{float:right;width:130px;height:130px;object-fit:cover;margin:0 0 12px 20px}p{white-space:pre-wrap}</style></head>
<body>${corpo}</body></html>`;
const linhas = pares => `<table>${pares.filter(p => p[1]).map(([r, v]) => `<tr><th>${e(r)}</th><td>${e(v)}</td></tr>`).join('')}</table>`;
function bytes(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || ''); if (!m) return null;
  const b = atob(m[2]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return { ext: m[1] === 'jpeg' ? 'jpg' : m[1], u };
}
function ficha(mb, d) {
  const cultos = Object.entries(d.cultos).filter(([, r]) => r.pregador === mb.nome || r.dirigente === mb.nome).sort((a, b) => b[0].localeCompare(a[0]));
  return pagina(mb.nome, `${bytes(mb.foto) ? `<img class="foto" src="Foto.${bytes(mb.foto).ext}" alt="">` : ''}<h1>${e(mb.nome)}</h1><p class="sub">${e(mb.cargo || 'Membro')}${mb.departamento ? ', ' + e(mb.departamento) : ''}. ${mb.ativo !== false ? 'Membro ativo' : 'Inativo'}.</p>
<h2>Dados pessoais</h2>${linhas([['Nascimento', dataBR(mb.nascimento)], ['Sexo', mb.sexo], ['Estado civil', mb.estadoCivil], ['Cônjuge', mb.conjuge], ['Profissão', mb.profissao], ['Telefone', mb.telefone], ['E-mail', mb.email], ['Endereço', mb.endereco]])}
<h2>Vida na igreja</h2>${linhas([['Cargo', mb.cargo], ['Departamento', mb.departamento], ['Ministérios', mb.ministerios], ['Conversão', dataBR(mb.conversao)], ['Batismo nas águas', dataBR(mb.batismo)], ['Batismo no Espírito Santo', dataBR(mb.batismoES)], ['Membro desde', dataBR(mb.desde)]])}
${mb.obs ? `<h2>Observações</h2><p>${e(mb.obs)}</p>` : ''}
${cultos.length ? `<h2>Cultos em que participou</h2><table>${cultos.map(([k, r]) => `<tr><th>${dataBR(k.slice(0, 10))}</th><td>${e(d.nomeCulto(k))}, ${r.pregador === mb.nome ? 'pregou' : 'dirigiu'}${r.tema ? ' (' + e(r.tema) + ')' : ''}</td></tr>`).join('')}</table>` : ''}`);
}

/* Lista tudo que deve existir na pasta: [caminho, conteúdo] */
function montar(d) {
  const out = [], pastas = [], porMes = {};
  const add = (p, c) => out.push([p, c]);
  const mes = ds => ds.slice(0, 7), pMes = m => [m.slice(0, 4), `${m.slice(5)} ${MESES[Number(m.slice(5)) - 1]}`];
  const pastaDe = (tipo, id, desejado) => {
    const mapa = indice[tipo], usados = new Set(Object.entries(mapa).filter(([k]) => k !== id).map(([, v]) => v.toLowerCase()));
    if (mapa[id] && mapa[id].replace(/ \(\d+\)$/, '') === desejado) return mapa[id];
    let n = desejado, i = 2; while (usados.has(n.toLowerCase())) n = `${desejado} (${i++})`;
    return n;
  };
  if (d.pode.membros) {
    pastas.push(['Membros']);
    d.membros.forEach(mb => {
      const nome = pastaDe('membros', mb.id, nomeSeguro(mb.nome)), base = ['Membros', nome];
      pastas.push({ tipo: 'membros', id: mb.id, nome, raiz: 'Membros' }, [...base, 'Documentos']);
      add([...base, 'Ficha do membro.html'], ficha(mb, d));
      const f = bytes(mb.foto); if (f) add([...base, `Foto.${f.ext}`], f.u);
      if (d.pode.financeiro) {
        const c = d.entradas.filter(x => x.membroId === mb.id).sort((a, b) => a.data.localeCompare(b.data));
        if (c.length) add([...base, 'Dízimos e ofertas.csv'], csv([['Recibo', 'Data', 'Tipo', 'Forma', 'Valor'], ...c.map(x => [x.numero ? String(x.numero).padStart(4, '0') : '', dataBR(x.data), x.tipo, x.forma, dinheiro(x.valor)])]));
      }
    });
    add(['Membros', 'Lista de membros.csv'], csv([['Nome', 'Cargo', 'Departamento', 'Telefone', 'Nascimento', 'Batismo', 'Situação'], ...[...d.membros].sort((a, b) => a.nome.localeCompare(b.nome)).map(m => [m.nome, m.cargo, m.departamento, m.telefone, dataBR(m.nascimento), dataBR(m.batismo), m.ativo !== false ? 'Ativo' : 'Inativo'])]));
    if (d.aniversariantes) add(['Membros', 'Aniversariantes.csv'], csv([['Dia', 'Nome', 'Nascimento', 'Telefone'], ...[...d.aniversariantes].sort((a, b) => a.nascimento.slice(5).localeCompare(b.nascimento.slice(5)) || a.nome.localeCompare(b.nome)).map(p => [dataBR(p.nascimento).slice(0, 5), p.nome, dataBR(p.nascimento), p.telefone])]));
    if (d.criancas) add(['Membros', 'Apresentação de crianças.csv'], csv([['Apresentação', 'Criança', 'Nascimento', 'Pai', 'Mãe', 'Pastor', 'Livro', 'Folha', 'Telefone', 'Observações'], ...[...d.criancas].sort((a, b) => a.data.localeCompare(b.data)).map(c => [dataBR(c.data), c.nome, dataBR(c.nascimento), c.pai, c.mae, c.pastor, c.livro, c.folha, c.telefone, c.obs])]));
  }
  // História da igreja
  ['Patrimônio', 'Financeiro', 'Cultos', 'Eventos', 'Backup'].forEach(x => pastas.push([x]));
  const origem = d.historia.find(h => h.tipo === 'origem'), past = d.historia.filter(h => h.tipo === 'pastor').sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
  const fatos = d.historia.filter(h => !['origem', 'pastor', 'relatorio'].includes(h.tipo)).sort((a, b) => a.data.localeCompare(b.data));
  const nomesP = x => [x.nome && 'Pastor ' + x.nome, x.pastora && 'Pastora ' + x.pastora].filter(Boolean).join(' e ');
  const tempo = x => (x.inicio && x.fim ? `De ${d.dataTexto(x.inicio)} a ${d.dataTexto(x.fim)}` : x.inicio ? `Desde ${d.dataTexto(x.inicio)}` : x.fim ? `Até ${d.dataTexto(x.fim)}` : '');
  const g = d.igreja, RH = 'História da igreja';
  pastas.push([RH]);
  const guardarH = (h, desejado, arquivo, html) => {
    const nome = pastaDe('historia', h.id, nomeSeguro(desejado)), f = bytes(h.foto);
    pastas.push({ tipo: 'historia', id: h.id, nome, raiz: RH });
    add([RH, nome, arquivo], html(f ? `<img src="Foto.${f.ext}" alt="">` : ''));
    if (f) add([RH, nome, `Foto.${f.ext}`], f.u);
  };
  past.forEach(x => guardarH(x, nomesP(x), 'Biografia.html', foto => pagina(nomesP(x), `<h1>${e(nomesP(x))}</h1><p class="sub">${e(tempo(x))}</p>${foto}<p>${e(x.texto)}</p>`)));
  fatos.forEach(h => guardarH(h, `${h.data} ${h.titulo}`, 'Relato.html', foto => pagina(h.titulo, `<h1>${e(h.titulo)}</h1><p class="sub">${dataBR(h.data)}</p>${foto}<p>${e(h.texto)}</p>`)));
  const fo = origem && bytes(origem.foto); if (fo) add([RH, `Como tudo começou.${fo.ext}`], fo.u);
  add([RH, 'História da igreja.html'], pagina('História da igreja', `<h1>${e(g.nome)}</h1><p class="sub">${e(g.extensao)}, desde ${e(g.desde)}</p><h2>Como tudo começou</h2>${fo ? `<img src="Como tudo começou.${fo.ext}" alt="">` : ''}<p>${origem ? e(origem.texto) : 'Ainda não foi escrito.'}</p>${past.length ? '<h2>Pastores e pastoras</h2>' + past.map(x => `<h3>${e(nomesP(x))}</h3><p class="sub">${e(tempo(x))}</p><p>${e(x.texto)}</p>`).join('') : ''}${fatos.length ? '<h2>Momentos marcantes</h2>' + fatos.map(h => `<h3>${dataBR(h.data)}: ${e(h.titulo)}</h3><p>${e(h.texto)}</p>`).join('') : ''}`));
  if (d.relatorio) add([RH, 'Relatório da história.html'], d.relatorio);
  // Patrimônio
  if (d.patrimonio) {
    const n3 = n => String(n || 0).padStart(3, '0'), it = [...d.patrimonio].sort((a, b) => a.numero - b.numero);
    add(['Patrimônio', 'Lista de patrimônio.csv'], csv([['Número', 'Objeto', 'Quantidade', 'Categoria', 'Onde fica', 'Estado', 'Como chegou', 'De quem', 'Data', 'Valor de cada um', 'Observações'], ...it.map(x => [n3(x.numero), x.nome, x.quantidade, x.categoria, x.local, x.estado, x.origem, x.quem, dataBR(x.data), x.valor ? dinheiro(x.valor) : '', x.obs])]));
    it.forEach(x => { const f = bytes(x.foto); if (f) add(['Patrimônio', 'Fotos', `${n3(x.numero)} ${nomeSeguro(x.nome)}.${f.ext}`], f.u); });
  }
  add(['Dados da igreja.html'], pagina(g.nome, `<h1>${e(g.nome)}</h1><p class="sub">${e(g.extensao)}</p>${linhas([['Fundação', g.desde], ['Endereço', `${g.endereco}, ${g.bairro}, ${g.cidade}, ${g.uf}, ${g.cep}`], ['Telefone', g.telefone], ['E-mail', g.email], ['Pastor', g.pastor], ['Pastora', g.pastora]])}`));
  // Cultos e eventos
  Object.keys(d.cultos).forEach(k => { (porMes[mes(k)] = porMes[mes(k)] || []).push(k); });
  new Set([...Object.keys(porMes), ...(indice.cultos || [])]).forEach(m => {
    const [a, n] = pMes(m);
    add(['Cultos', a, `${n}.csv`], csv([['Data', 'Culto', 'Dirigente', 'Pregador', 'Tema', 'Presentes', 'Visitantes', 'Observações'], ...(porMes[m] || []).sort().map(k => { const r = d.cultos[k]; return [dataBR(k.slice(0, 10)), d.nomeCulto(k) + (r.cancelado ? ' (não houve)' : ''), r.dirigente, r.pregador, r.tema, r.presentes, r.visitantes, r.obs || r.motivo]; })]));
  });
  indice.cultos = [...new Set([...Object.keys(porMes), ...(indice.cultos || [])])];
  add(['Eventos', 'Eventos.csv'], csv([['Data', 'Início', 'Término', 'Evento', 'Local', 'Responsável', 'Descrição'], ...[...d.eventos].sort((a, b) => a.data.localeCompare(b.data)).map(x => [dataBR(x.data), x.inicio, x.fim, x.titulo, x.local, x.responsavel, x.descricao])]));
  // Financeiro
  if (d.pode.financeiro) {
    const ms = new Set([...d.entradas, ...d.despesas].map(x => mes(x.data)).concat(indice.financeiro || []));
    indice.financeiro = [...ms];
    ms.forEach(m => {
      const [a, n] = pMes(m), en = d.entradas.filter(x => mes(x.data) === m).sort((x, y) => x.data.localeCompare(y.data)), de = d.despesas.filter(x => mes(x.data) === m).sort((x, y) => x.data.localeCompare(y.data));
      const s = l => l.reduce((t, x) => t + (Number(x.valor) || 0), 0), grupo = (l, k) => Object.entries(l.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + Number(x.valor); return o; }, {}));
      const tab = (l, k) => `<table>${grupo(l, k).map(([r, v]) => `<tr><th>${e(r)}</th><td class="n">R$ ${dinheiro(v)}</td></tr>`).join('')}<tr><th>Total</th><td class="n"><b>R$ ${dinheiro(s(l))}</b></td></tr></table>`;
      add(['Financeiro', a, n, 'Entradas.csv'], csv([['Recibo', 'Data', 'Tipo', 'Nome', 'Culto', 'Forma', 'Quantidade', 'Valor', 'Observação'], ...en.map(x => [x.numero ? String(x.numero).padStart(4, '0') : '', dataBR(x.data), x.tipo, x.nome, d.nomeCulto(x.cultoKey), x.forma, x.qtd || '', dinheiro(x.valor), x.obs])]));
      add(['Financeiro', a, n, 'Despesas.csv'], csv([['Data', 'Categoria', 'Descrição', 'Forma', 'Valor'], ...de.map(x => [dataBR(x.data), x.categoria, x.descricao, x.forma, dinheiro(x.valor)])]));
      add(['Financeiro', a, n, 'Resumo do mês.html'], pagina(`Financeiro ${n} ${a}`, `<h1>${n.slice(3)} de ${a}</h1><p class="sub">Resultado do mês: R$ ${dinheiro(s(en) - s(de))}</p><h2>Entradas</h2>${tab(en, 'tipo')}<h2>Saídas</h2>${tab(de, 'categoria')}`));
    });
  }
  if (d.backup) {
    const t = new Date(), dia = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][t.getDay()];
    add(['Backup', `Backup de ${dia}.json`], d.backup);
    add(['Backup', `Backup ${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}.json`], d.backup);
  }
  add(['LEIA-ME.txt'], '\ufeff' + ['PASTA DA IGREJA', '', 'O sistema cria e atualiza estes arquivos sozinho. Se você editar uma ficha,', 'uma planilha ou um resumo, a próxima atualização escreve por cima.', '', 'Para guardar papéis, fotos e certificados de um membro, use a pasta', 'Documentos que fica dentro da pasta dele. O sistema nunca apaga nada daqui.', '', 'Atenção: há dados pessoais nesta pasta. Não compartilhe com quem não', 'precisa e proteja o computador com senha.'].join('\r\n'));
  return { out, pastas };
}

const marca = c => { let h = 5381; const n = c.length; for (let i = 0; i < n; i++) h = ((h * 33) ^ (typeof c === 'string' ? c.charCodeAt(i) : c[i])) >>> 0; return n + ':' + h; };

async function lerIndice() {
  if (indice) return;
  let j = null; try { j = JSON.parse(await disco().ler(INDICE)); } catch (er) { /* índice novo */ }
  indice = { membros: {}, historia: {}, ...(j || {}) };
}
export async function atualizar(d, tudo = false) {
  if (estado.fase !== 'pronto' || !d) return;
  if (estado.gravando) { agendar(() => d, 1500); return; }
  mudar({ gravando: true, falhas: [] });
  const falhas = []; novas = [];
  try {
    await lerIndice(); if (tudo) vistos.clear();
    const primeira = !Object.keys(indice.membros).length, antes = JSON.stringify(indice);
    const { out, pastas } = montar(d), k = disco();
    for (const p of pastas) {
      try {
        if (Array.isArray(p)) { const c = 'dir:' + p.join('/'); if (!vistos.has(c)) { await k.criar(p); vistos.set(c, 1); } continue; }
        const atual = indice[p.tipo][p.id];
        if (atual && atual !== p.nome) {
          if (k.mover) { try { await k.mover([p.raiz, atual], [p.raiz, p.nome]); } catch (er) { if (!/ENOENT/.test(er.message)) throw er; } }
          else { out.forEach(([c]) => { if (c[0] === p.raiz && c[1] === p.nome) c[1] = atual; }); pastas.forEach(x => { if (Array.isArray(x) && x[0] === p.raiz && x[1] === p.nome) x[1] = atual; }); continue; }
        }
        if (!atual && p.tipo === 'membros' && !primeira) novas.push(p.nome);
        indice[p.tipo][p.id] = p.nome;
      } catch (er) { falhas.push([p.nome || p.join('/'), er.message]); }
    }
    for (const [p, c] of out) {
      const ch = p.join('/'), m = marca(c); if (vistos.get(ch) === m) continue;
      try { await k.gravar(p, c); vistos.set(ch, m); } catch (er) { falhas.push([ch, er.message]); if (er.name === 'NotAllowedError') { mudar({ fase: 'reconectar' }); break; } }
    }
    if (JSON.stringify(indice) !== antes) await k.gravar(INDICE, JSON.stringify(indice, null, 1));
  } catch (er) { falhas.push(['Pasta', er.message]); }
  mudar({ gravando: false, ultima: Date.now(), falhas, novas });
}
export function agendar(pegar, ms = 2500) { clearTimeout(fila); fila = setTimeout(() => atualizar(pegar()), ms); }

/* ---------- Usado pelas telas ---------- */
export async function pastaDoMembro(id) { if (estado.fase !== 'pronto') return null; await lerIndice(); return indice.membros[id] ? ['Membros', indice.membros[id]] : null; }
export const listar = p => disco().listar(p);
export const abrir = p => disco().abrir(p);
export async function guardar(p, file) {
  const nome = nomeSeguro(file.name, 'arquivo'), atuais = new Set((await listar(p)).map(x => x.nome.toLowerCase()));
  const pt = nome.lastIndexOf('.'), a = pt > 0 ? nome.slice(0, pt) : nome, b = pt > 0 ? nome.slice(pt) : '';
  let n = nome, i = 2; while (atuais.has(n.toLowerCase())) n = `${a} (${i++})${b}`;
  await disco().gravar([...p, n], new Uint8Array(await file.arrayBuffer()));
  return n;
}
