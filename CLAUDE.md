# Cristiano Convites (MyBusiness)

Programa Electron para Windows com menu lateral: Dashboard, Demandas (produção), Produtividade, Financeiro (com senha), Contratos e Clientes.
Textos da interface e mensagens em português do Brasil.

## Estrutura
- `src/main.js`: processo principal (janela, arquivo de dados, backups, atualização automática)
- `src/preload.js`: ponte `window.api` entre as páginas e o processo principal
- `src/tema.css`: **tema único** (cores, fonte, cantos, botões, campos, tabelas, janelas), carregado por último nas duas páginas;
  mudanças de visual vão aqui. No Financeiro, as regras antigas são ajustadas por `body.fin`.
- `src/shell.js` + `shell.css`: menu lateral compartilhado pelas duas páginas (`window.__shellNav(modulo)`)
- `src/index.html` + `app.js` + `styles.css`: página principal; `app.js` tem os dados, a navegação entre módulos e as Demandas
- `src/dashboard.js`, `src/clientes.js`, `src/contratos.js` (+ `extenso.js`): os outros módulos da página principal
- `src/fluxo.js`: abas "Visão do mês" (fluxo de caixa, dados em `fin.cx`) e "Turmas e parceiros" (`v3x`) do Financeiro.
  O Financeiro mostra só 3 abas (Visão do mês, Turmas e parceiros, Orçamentos); as outras do Dashboard antigo
  repetiam os mesmos números e ficam escondidas (`[6,3,1]` em `tools/build-financeiro.py`).
- `src/financeiro.html`: Financeiro, gerado por `tools/build-financeiro.py` a partir de
  `tools/dashboard-de-convites.html` (fora do git, porque contém dados de clientes).
  Se essa fonte não existir, edite `src/financeiro.html` direto. **Desde dezembro de 2026 a fonte não está mais disponível:
  edite `src/financeiro.html` direto** (o `build-financeiro.py` guarda o histórico das mudanças antigas, mas não roda sem a fonte).
- `src/update.js`: contagem regressiva da atualização automática, usada nas duas páginas
- `src/agenda-core.js`: regras da agenda (repetição, lembretes), usadas pela tela e pelo processo principal
- `src/agenda.js`: calendário da Produção (Mês/Semana, compromissos, arrastar, próximos 14 dias)
- `src/produtividade.js`: módulo Produtividade (menu lateral): quadro das fases de trabalho (fotos, textos, criação, aprovação…),
  separado do quadro por mês. Fase no pedido (`c.fase`, `c.faseEm`, `c.fOrd`); fases em `cfg.fases` (nome, cor, responsável).

## Revisão 1.2.28 (andamento e cadastros num lugar só)
- Andamento: fica nas fases da Produtividade. As etapas REVISÃO/APROVADO saíram do quadro (migração `semRevAprov1228`);
  os botões Correção/Aprovado do cartão mudam a fase (`window.moverFase`), Entregue leva para a etapa ENTREGUE (`colEnt`).
- Etapas com nome de mês seguem a colação (`colMes`, `colDoMes`, `mesErrado`): ao salvar a colação o pedido muda de etapa;
  divergências antigas mostram o chip "⚠ colação em …".
- Responsável: o da fase (`respC`). Visão geral e Calendário usam o prazo ou, sem prazo, a colação.
- Financeiro: custo da turma = soma das saídas ligadas (`ref` 't:id'/'p:id', `recalcCusto`); turma ligada ao pedido
  (`t.pedido`/`p.pedido`); despesas antigas (`S.lanc`) migradas para Entradas e saídas (`cx.lancMig1228`);
  abas antigas e relatório em jsPDF removidos pelo `tools/build-financeiro.py`.
- Antes de cada versão nova abrir, o programa copia `dados.json` para `backups/antes-da-versao-X.json`.

## Nuvem (Firebase: sincronização entre Windows, Mac e iPhone)
- `src/nuvem.js` (processo principal): partes `cfg, cards, events, clients, contracts, fin` em
  `usuarios/{uid}/partes/{parte}` (meta `{ts, n, dev, tam}`) + pedaços `{parte}__{i}` com o JSON (até 700 mil caracteres cada).
  Vale a parte com `ts` mais recente; `dados.json` guarda `_sync.ts` e continua sendo a cópia local (funciona sem internet).
- `src/nuvem-ui.js`: indicador no rodapé do menu e janela de entrar/desconectar (nas duas páginas).
- `src/nuvem-config.js`: configuração pública do projeto `cristiano-convites` (não é senha).
- Login: e-mail/senha do Firebase Auth; a senha fica criptografada com `safeStorage` em `nuvem.json`. Registro em `nuvem.log`.
- Regras do Firestore (no console): só `request.auth.uid == uid` lê/grava `usuarios/{uid}/**`.
- Testar com o simulador: `firebase emulators:start --only auth,firestore` e abrir o programa com
  `CC_NUVEM_EMULADOR=1` (e `CC_DATA_DIR=<pasta>` para simular outro computador).

## Senha de acesso (abre o programa)
- `src/acesso.html` + `acesso.js`: tela pedida ao abrir e ao reabrir a janela pela bandeja (fechar no X tranca).
  O processo principal só deixa ir para `index.html`/`financeiro.html` com `liberado = true` (`app:goto`), e `data:save` recusa sem ele.
- A senha (só o resumo scrypt `{salt, hash, em}`) fica em `cfg.acesso` e viaja pela Nuvem: é a mesma em todos os aparelhos.
  Cópia local em `acesso.json`; vale a mais recente. Senha criada num aparelho sem Nuvem é `prov` e perde para a da nuvem
  (`oficializarAcesso` a torna oficial se a nuvem não tiver outra). `data:load` não manda `cfg.acesso` para a tela e
  `data:save` preserva a do processo principal.
- Esqueceu: "Esqueci a senha" confirma com a senha da conta da Nuvem (`nuvem.confirmarSenha`) ou com a do Financeiro deste computador.
- Trocar: menu Backup → "Trocar senha de acesso…". A senha do Financeiro continua separada (`seguranca.json`, por computador).

## Dados
- Ficam em `%APPDATA%\Producao Cristiano Convites\dados.json` (`{v, cfg, cards, events, clients, contracts, fin}`), com backup diário em `backups/`.
  O programa se chama "Cristiano Convites" desde a 1.2.3, mas a pasta de dados mantém o nome antigo: não renomeie.
  O `name` do package.json (`producao-cristiano-convites`) também fica, porque define a pasta de cache da atualização.
- **O repositório é público. Nunca commitar dados de clientes** (nomes, CPF, RG, telefones, backups `.json`).
  `src/seed.json` deve continuar sem cartões e com `fin: null`.

## Publicar uma versão nova (atualização automática)
**Só publique quando o dono pedir.** Ele prefere juntar várias alterações numa versão só.
Até lá, faça commits e push na `main` **sem mudar `version`** no `package.json` (sem essa mudança o workflow não roda).
Na hora de publicar, mude qualquer coisa no `package.json` (ex.: `version`, se for subir para 1.2.8) ou rode
o workflow à mão (Actions → Publicar versão → Run workflow); versões já publicadas são ignoradas.
1. Aumente `version` no `package.json` no mesmo commit da mudança. O dono prefere subir o último número
   (1.2.1 → 1.2.2), não o do meio.
2. Faça push na `main`. O workflow `.github/workflows/release.yml` gera o instalador num Windows
   e cria a Release `vX.Y.Z` com `latest.yml`; os programas instalados baixam sozinhos.
3. Esta sessão não pode criar Releases nem enviar tags: sempre use esse fluxo.

## Mac
- O workflow também tem o job `mac` (macos-latest): gera o `.dmg` universal (Intel + Apple Silicon), assina ad-hoc
  (`codesign --sign -`, sem conta Apple) e anexa à mesma Release `vX.Y.Z`, se ainda não houver `.dmg` nela.
- Sem assinatura da Apple não há instalação automática: no Mac, `checkMac()` (main.js) consulta a última Release
  e a barra do `update.js` oferece "Baixar" o `.dmg` (o usuário arrasta para Aplicativos, substituindo).
- Primeira abertura no Mac: Ajustes do Sistema → Privacidade e Segurança → "Abrir Mesmo Assim".
- No Mac há menu do topo (`menuMac()`), obrigatório para Cmd+C/V/Z/Q; Cmd+Q passa por `quitApp` (salva e envia à nuvem).
  Os dados ficam em `~/Library/Application Support/Producao Cristiano Convites/`.

## Testar localmente
- `npm start` abre o programa (a atualização automática só roda no programa instalado).
- `npm run dist` gera o instalador em `dist/` (no Linux, precisa do Wine).

## Comportamento do programa instalado
- Fechar a janela deixa o programa na bandeja (lembretes continuam); sair: ícone da bandeja → Sair.
- Atualização: procura ao abrir, a cada 30 min e ao focar a janela; ao baixar, contagem de 30 s,
  salva, reinicia e instala em silêncio. Registro em `%APPDATA%\Producao Cristiano Convites\atualizacao.log`.
- Dados em `dados.json`: `{v, cfg, cards, events, clients, contracts, fin}`. `cfg.empresa` = dados da CONTRATADA nos contratos.
- O Electron não tem `prompt()`: o Financeiro usa `window.api.perguntar` (caixinha do processo principal).
