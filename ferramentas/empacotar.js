// Copia o sistema para dentro de um aplicativo: node ferramentas/empacotar.js <pasta de destino>
const fs = require('fs'), path = require('path'), { ITENS } = require('./versao');
const raiz = path.join(__dirname, '..'), destino = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !destino.startsWith(path.resolve(raiz) + path.sep)) { console.error('Informe uma pasta dentro do projeto.'); process.exit(1); }
for (const item of [...ITENS, 'versao.json']) fs.cpSync(path.join(raiz, item), path.join(destino, item), { recursive: true });
console.log('Sistema copiado para', destino);
