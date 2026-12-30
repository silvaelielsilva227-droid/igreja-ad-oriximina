# Igreja Assembleia de Deus · Extensão de Oriximiná

Sistema de gestão da igreja em Curuá – PA (Tv. Ten-Cel. Josino Cardoso Monteiro – Planalto).

- **Uso:** só pelos aplicativos instalados; o sistema vai dentro deles e os dados ficam no Firebase
- **Apps (Windows .exe e Android .apk):** aba [Releases](https://github.com/silvaelielsilva227-droid/igreja-ad-oriximina/releases/latest)

## Telas
- **Início:** próximo culto, atalhos, próximos sete dias, números da igreja, últimos cultos, caixa, eventos e aniversariantes
- **Agenda:** cultos e eventos
- **Membros:** cada pessoa tem uma pasta com dados, vida na igreja, contribuições, cultos e arquivos
- **Financeiro:** resumo, entradas, despesas e relatório do mês
- **Igreja:** informações, história (biografia e pastores) e patrimônio (utensílios e objetos)
- **Arquivos:** a pasta AD Oriximiná neste aparelho
- **Administração:** usuários, dados da igreja, caixa, backup e atividades

## Pasta AD Oriximiná
O programa do Windows cria a pasta em Documentos já na instalação, e o app do Android em Documentos do
celular. Cada aparelho recebe só o que o acesso da pessoa permite ver. O sistema atualiza os arquivos e
nunca apaga nada da pasta.

## Tecnologia
HTML, CSS e JavaScript puro · Firebase Authentication + Cloud Firestore ·
Electron (Windows) e Capacitor (Android) gerados pelo GitHub Actions.

## Publicar uma mudança
1. Rode `node ferramentas/versao.js 2.2.0 "O que mudou"`, sempre com um número maior que o anterior.
2. Envie para o GitHub. Os aplicativos são gerados e testados, e só então a versão é publicada.
3. Quem já tem o aplicativo vê a mensagem ao abrir e atualiza sem reinstalar nem perder dados.

Mudanças em `desktop/` ou `mobile/` (a "casca" do aplicativo) só chegam instalando de novo.
