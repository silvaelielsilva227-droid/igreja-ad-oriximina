// Prepara uma versão nova: node ferramentas/versao.js 2.1.0 "O que mudou" "Outra mudança"
// Confere se versao.json bate com os arquivos: node ferramentas/versao.js --conferir
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const raiz = path.join(__dirname, '..'), ITENS = ['index.html', 'css', 'js', 'img', 'fonts'], arq = path.join(raiz, 'versao.json');
const listar = p => (fs.statSync(path.join(raiz, p)).isDirectory() ? fs.readdirSync(path.join(raiz, p)).sort().flatMap(f => listar(`${p}/${f}`)) : [p]);
// O texto é contado com fim de linha do repositório (LF), igual ao que o aplicativo baixa
const ler = p => { const b = fs.readFileSync(path.join(raiz, p)); return /\.(html|css|js)$/.test(p) ? Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')) : b; };
const arquivos = () => Object.fromEntries(ITENS.flatMap(listar).map(p => [p, crypto.createHash('sha256').update(ler(p)).digest('hex')]));
module.exports = { ITENS };
if (require.main === module) {
  const [v, ...novidades] = process.argv.slice(2), atual = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {};
  if (v === '--conferir') {
    if (JSON.stringify(atual.arquivos) !== JSON.stringify(arquivos())) { console.error('versao.json está desatualizado. Rode: node ferramentas/versao.js <versão> "novidades"'); process.exit(1); }
    console.log(atual.versao);
  } else if (/^\d+\.\d+\.\d+$/.test(v || '') && novidades.length) {
    fs.writeFileSync(arq, JSON.stringify({ versao: v, novidades, arquivos: arquivos() }, null, 1) + '\n'); console.log('Versão', v, 'pronta.');
  } else { console.error('Uso: node ferramentas/versao.js 2.1.0 "O que mudou"'); process.exit(1); }
}
