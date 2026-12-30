// Ponte segura: o sistema só enxerga estas funções, nada mais do computador.
const { contextBridge, ipcRenderer } = require('electron');
const chamar = (acao, ...args) => ipcRenderer.invoke('pasta', acao, ...args);
contextBridge.exposeInMainWorld('adPasta', {
  local: () => chamar('local'),
  escolher: () => chamar('escolher'),
  criar: p => chamar('criar', p),
  gravar: (p, dados) => chamar('gravar', p, dados),
  ler: p => chamar('ler', p),
  mover: (de, para) => chamar('mover', de, para),
  listar: p => chamar('listar', p),
  abrir: p => chamar('abrir', p),
});

const atualiza = (acao, ...args) => ipcRenderer.invoke('atualiza', acao, ...args);
contextBridge.exposeInMainWorld('adAtualiza', {
  gravar: (versao, p, dados) => atualiza('gravar', versao, p, dados),
  ativar: versao => atualiza('ativar', versao),
  abriu: () => atualiza('abriu'),
});
