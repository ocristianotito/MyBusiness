'use strict';
/* ===== Clientes =====
   Comissões de formatura, parceiros, avulsos e clientes de serviços de outras áreas (tipo "servico": área, plano com valor
   mensal/trimestral/semestral/anual/único, dia do pagamento). Comissões de formatura mantêm os campos de turma. Cada pedido (cartão) pode ser ligado a um cliente,
   e o contrato também. Usa as globais de app.js (clients, cards, contracts, modal, persist, render…). */
const CLI_SIT = { ativo: { n: 'Ativo', c: '#34D399' }, pausado: { n: 'Pausado', c: '#F0A53F' }, prospect: { n: 'Prospect', c: '#60A5FA' }, encerrado: { n: 'Encerrado', c: '#8B9BAE' } };
const CLI_TIPO = { servico: 'Cliente de serviços (outras áreas)', turma: 'Comissão de formatura', parceiro: 'Parceiro', avulso: 'Avulso' };
const CLI_SERV = ['Convite Luxo', 'Convite Simplificado', 'Foto mensagem', 'Foto família', 'Vegetal', 'Brasão', 'Convite digital', 'Caixa'];
/* clientes de outras áreas (mídia social, identidade visual…): serviços próprios e plano com valor recorrente */
const CLI_SERV_G = ['Gestão de Instagram', 'Criação de posts', 'Stories', 'Reels / vídeos', 'Identidade visual', 'Tráfego pago', 'Fotografia', 'Site', 'Material gráfico'];
const CLI_PER = { mensal: { n: 'Mensal', m: 1 }, trimestral: { n: 'Trimestral', m: 3 }, semestral: { n: 'Semestral', m: 6 }, anual: { n: 'Anual', m: 12 }, unico: { n: 'Pagamento único', m: 0 } };
const ehFormatura = (c) => (c.tipo || 'turma') === 'turma';
const porMes = (c) => { const p = CLI_PER[c.plano || 'mensal'] || CLI_PER.mensal, v = +c.valor || 0; return p.m ? v / p.m : 0; };
const planoTxt = (c) => { const v = +c.valor || 0; if (!v) return ''; const p = CLI_PER[c.plano || 'mensal'] || CLI_PER.mensal; return BRLc(v) + (p.m ? ' / ' + p.n.toLowerCase() : ' (único)'); };
const BRLc = (v) => 'R$ ' + (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CT_SIT = { rascunho: { n: 'Rascunho', c: '#F0A53F' }, enviado: { n: 'Enviado', c: '#60A5FA' }, assinado: { n: 'Assinado', c: '#34D399' } };
let cliFiltro = 'todos', cliBusca = '';

const AVC = ['#2DB5AE', '#60A5FA', '#A78BFA', '#F0A53F', '#E774BB', '#34D399', '#F87171'];
const avColor = (s) => { let h = 0; String(s || '').split('').forEach((ch) => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return AVC[h % AVC.length]; };
const ymLabel = (ym) => { if (!ym || !/^\d{4}-\d{2}/.test(ym)) return '—'; const [y, m] = ym.split('-').map(Number); return MES[m - 1].replace(/^./, (c) => c.toUpperCase()) + ' ' + y; };
const dLabel = (iso) => { const d = parseD(iso); return d ? d.getDate() + ' ' + MES[d.getMonth()] + ' ' + d.getFullYear() : '—'; };
function cliCards(id) { return [...cards.entries()].filter(([, c]) => c.clientId === id); }
function cliContract(id) {
  const l = [...contracts.entries()].filter(([, k]) => k.clientId === id);
  const rank = { assinado: 3, enviado: 2, rascunho: 1 };
  return l.sort((a, b) => (rank[b[1].status] || 0) - (rank[a[1].status] || 0))[0] || null;
}

function renderClientes() {
  const box = $('mod-clientes');
  const all = [...clients.entries()];
  const cnt = (s) => all.filter(([, c]) => (c.situacao || 'ativo') === s).length;
  const aberto = all.filter(([id]) => cliCards(id).some(([, c]) => !isDone(c))).length;
  const comCt = all.filter(([id]) => cliContract(id)).length;
  const assin = all.filter(([id]) => { const k = cliContract(id); return k && k[1].status === 'assinado'; }).length;
  const ativos = cnt('ativo');
  const q = cliBusca.trim().toLowerCase();
  const recorr = all.filter(([, c]) => !ehFormatura(c) && (c.situacao || 'ativo') === 'ativo').reduce((t, [, c]) => t + porMes(c), 0);
  const rows = all.filter(([, c]) => (cliFiltro === 'todos' || (c.situacao || 'ativo') === cliFiltro) && (!q || [c.nome, c.curso, c.instituicao, c.comissao, c.telefone, c.area].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => String(a[1].nome).localeCompare(String(b[1].nome), 'pt-BR'));
  const semVinculo = [...cards.values()].filter((c) => !c.clientId).length;
  const kpi = (ic, v, l, extra, col) => `<div class="ck"><span class="cki" style="--c:${col}">${ShellIcon(ic, 18)}</span><div><b>${v}${extra ? `<small>${extra}</small>` : ''}</b><span>${l}</span></div></div>`;
  box.innerHTML = `<header class="pagehead"><span class="phicon">${ShellIcon('clientes', 19)}</span><div><h1>Clientes</h1><small>${all.length} cadastrado(s) · ${aberto} com trabalho em aberto</small></div>
   <div class="cfilt seg">${['todos', 'ativo', 'pausado', 'prospect', 'encerrado'].map((s) => `<button data-clf="${s}" class="${cliFiltro === s ? 'on' : ''}">${s === 'todos' ? 'Todos' : `<i style="background:${CLI_SIT[s].c}"></i>${CLI_SIT[s].n}`} <em>${s === 'todos' ? all.length : cnt(s)}</em></button>`).join('')}</div>
   <span class="phsp"></span><input type="search" id="cliq" class="hsearch" placeholder="Buscar cliente" value="${esc(cliBusca)}">
   <button class="btn sm" data-cla="novo">+ Novo cliente</button></header>
  <div class="mbody"><div class="mwrap">
   <div class="ckpis">${kpi('clientes', all.length, 'Clientes cadastrados', '', '#A78BFA')}${kpi('clientes', ativos, 'Ativos na carteira', all.length ? Math.round(ativos / all.length * 100) + '%' : '', '#34D399')}${kpi('demandas', aberto, 'Com trabalho em aberto', '', '#F0A53F')}${kpi('contratos', assin, 'Contratos assinados', '', '#60A5FA')}${recorr ? kpi('financeiro', BRLc(recorr).replace('R$ ', ''), 'R$ por mês (clientes de serviços)', '', '#2DB5AE') : kpi('contratos', all.length - comCt, 'Sem contrato', '', '#F87171')}</div>
   ${all.length ? `<div class="ctable"><table class="tblc"><thead><tr><th>Cliente</th><th>Entrou</th><th>Colação / plano</th><th>Serviços</th><th>Entregas</th><th>Situação</th><th>Contrato</th></tr></thead><tbody>
   ${rows.map(([id, c]) => {
     const cc = cliCards(id), done = cc.filter(([, x]) => isDone(x)).length, sit = CLI_SIT[c.situacao || 'ativo'], k = cliContract(id);
     const sv = (c.servicos || []);
     return `<tr data-cli="${esc(id)}"><td><div class="cname"><span class="cav" style="--c:${avColor(c.nome)}">${esc(initials(c.nome))}</span><span><b>${esc(c.nome)}</b><small>${esc([c.tipo === 'servico' ? 'Serviços' : CLI_TIPO[c.tipo || 'turma'], ehFormatura(c) ? c.instituicao : c.area].filter(Boolean).join(' · '))}</small></span></div></td>
     <td class="mu">${ymLabel(c.entrou)}</td><td class="mu">${ehFormatura(c) ? dLabel(c.colacao) : (planoTxt(c) ? `<b class="cplan">${esc(planoTxt(c))}</b>` : '—')}</td>
     <td><div class="tags">${sv.slice(0, 2).map((x) => `<span class="tag2">${esc(x)}</span>`).join('')}${sv.length > 2 ? `<span class="tag2 more">+${sv.length - 2}</span>` : ''}${!sv.length ? '<span class="mu">—</span>' : ''}</div></td>
     <td>${cc.length ? `<div class="mini"><div class="bar"><i style="width:${done / cc.length * 100}%;background:var(--teal)"></i></div><span class="note">${done}/${cc.length}</span></div>` : '<span class="mu">—</span>'}</td>
     <td><span class="sit" style="--c:${sit.c}">${sit.n}</span></td>
     <td>${k ? `<button class="ctbtn" data-cla="ct" data-k="${esc(k[0])}" title="Abrir contrato"><span class="sit" style="--c:${CT_SIT[k[1].status || 'rascunho'].c}">${CT_SIT[k[1].status || 'rascunho'].n}</span></button>` : `<button class="ctbtn add" data-cla="novoct" data-id="${esc(id)}" title="Criar contrato">+ Contrato</button>`}</td></tr>`;
   }).join('') || `<tr><td colspan="7" class="note" style="text-align:center;padding:24px">Nenhum cliente com estes filtros.</td></tr>`}</tbody></table></div>` :
   `<div class="emptybox">${ShellIcon('clientes', 30)}<b>Nenhum cliente cadastrado</b><p>Cadastre as comissões de formatura e parceiros. Depois, ligue cada pedido e cada contrato ao seu cliente.</p>
    <div class="acts" style="justify-content:center"><button class="btn" data-cla="novo">+ Novo cliente</button>${semVinculo ? `<button class="btn ghost" data-cla="dospedidos">Criar a partir dos ${semVinculo} pedidos</button>` : ''}</div></div>`}
   ${all.length && semVinculo ? `<p class="note">${semVinculo} pedido(s) ainda sem cliente. <button class="linkbtn" data-cla="dospedidos">Criar clientes a partir deles</button> ou escolha o cliente na janela de cada pedido.</p>` : ''}
  </div></div>`;
}

/* cria um cliente por nome de pedido (sem a data no fim) e liga os pedidos a ele */
function clientesDosPedidos() {
  const limpa = (t) => String(t || '').replace(/[\s\-–·|]*\d{1,2}\/\d{1,2}(\/\d{2,4})?\s*$/, '').replace(/\s+-\s*$/, '').trim();
  const porNome = new Map([...clients.entries()].map(([id, c]) => [String(c.nome).toLowerCase(), id]));
  let novos = 0, ligados = 0;
  cards.forEach((c, cid) => {
    if (c.clientId) return;
    const nome = limpa(c.title); if (!nome) return;
    let id = porNome.get(nome.toLowerCase());
    if (!id) {
      id = newId(); novos++;
      clients.set(id, { nome, tipo: 'turma', situacao: isDone(c) ? 'encerrado' : 'ativo', instituicao: c.sub || '', servicos: lbls(c).map((l) => l.n).filter((n) => /CONVITE|FOTO|BRAS/i.test(n)).map((n) => n.replace(/^CONVITE /i, 'Convite ').replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())), entrou: c.criado ? new Date(c.criado).toISOString().slice(0, 7) : '', criado: Date.now() });
      porNome.set(nome.toLowerCase(), id);
    }
    cards.set(cid, Object.assign({}, c, { clientId: id })); ligados++;
  });
  persist(); render();
  toast(novos + ' cliente(s) criado(s) e ' + ligados + ' pedido(s) ligado(s). Revise os nomes clicando em cada cliente.');
}

/* ----- demandas da semana e posts importados (clientes de serviços: calendário de posts) -----
   Os posts colados da planilha viram pedidos nas Demandas (prazo = data do post, ligados ao cliente, etapa MÍDIA SOCIAL).
   A janela do cliente mostra os da semana; um clique abre o pedido. */
const cliIniSem = (off) => { const d = today(); const dw = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dw + 7 * (off || 0)); return d; };
const cliIso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function secSemana(c) {
  if (!modal.id) return '';
  const off = modal.sem || 0, a = cliIniSem(off), b = new Date(a); b.setDate(b.getDate() + 6);
  const ia = cliIso(a), ib = cliIso(b), dm = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  const l = cliCards(modal.id).filter(([, x]) => x.prazo && x.prazo >= ia && x.prazo <= ib).sort((x, y) => String(x[1].prazo).localeCompare(String(y[1].prazo)));
  const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  return `<div class="sect ksem">${off === 0 ? 'Esta semana' : off === 1 ? 'Próxima semana' : off === -1 ? 'Semana passada' : 'Semana'} <small class="note">${dm(a)} a ${dm(b)}</small><span class="sp"></span><button type="button" class="btn ghost sm" data-cla="sem" data-d="-1" title="Semana anterior">◂</button><button type="button" class="btn ghost sm" data-cla="sem" data-d="1" title="Próxima semana">▸</button></div>
  <div class="ksl">${l.map(([id, x]) => { const d = parseD(x.prazo), done = isDone(x); return `<button type="button" class="linkrow${done ? ' feito' : ''}" data-cla="pedido" data-id="${esc(id)}"><span class="kdia">${DS[d.getDay()]} ${dm(d)}</span><span class="kt">${esc(String(x.title || '').replace(new RegExp('^' + String(c.nome || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*·\\s*'), ''))}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span><em>${done ? '✓ entregue' : esc(colById(colOf(x)).name)}</em></button>`; }).join('') || '<p class="note" style="margin:0">Nenhuma demanda deste cliente nesta semana.</p>'}</div>
  <div class="kimp">${modal.imp ? `<textarea id="k-imp" placeholder="Cole aqui o bloco gerado no chat ou as linhas da planilha (com o cabeçalho: Data, Post, Formato…)"></textarea><label class="ksub"><input type="checkbox" id="k-subst" checked> <span><b>Substituir tudo do período</b> · os posts deste cliente entre a primeira e a última data coladas são trocados pelo que foi colado (os que saíram do texto são apagados; os entregues ficam)</span></label><div class="acts" style="margin:6px 0 0;justify-content:flex-start"><button type="button" class="btn sm" data-cla="impok">Criar demandas</button><button type="button" class="btn ghost sm" data-cla="impno">Cancelar</button></div>` : '<button type="button" class="btn ghost sm" data-cla="imp">Importar posts (colar da planilha)</button>'}</div>`;
}
function colPosts() {
  const cs = C().cols, achar = cs.find((x) => semAc(x.name) === 'MIDIA SOCIAL'); if (achar) return achar.id;
  const nova = { id: 'lmid' + Date.now().toString(36), name: 'MÍDIA SOCIAL', c: '#E774BB' }, l = cs.slice(), ie = l.findIndex((x) => x.id === colEnt());
  l.splice(ie < 0 ? l.length : ie, 0, nova); cfg = Object.assign({}, C(), { cols: l }); return nova.id;
}
function cliLerData(t) {
  t = String(t || '').trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); if (!m) return '';
  let a = m[3] ? +m[3] : today().getFullYear(); if (a < 100) a += 2000;
  return a + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
}
/* texto colado de planilha: colunas por tabulação (ou ; ou |), linhas por quebra de linha; um campo entre aspas
   pode ter várias linhas (roteiros), como as planilhas copiam */
function cliTabela(txt) {
  const t = String(txt || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), l1 = t.split('\n')[0] || '';
  const sep = l1.includes('\t') ? '\t' : l1.includes(';') ? ';' : '|';
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; continue; }
    if (ch === '"' && f === '') { q = true; continue; }
    if (ch === sep) { row.push(f.trim()); f = ''; continue; }
    if (ch === '\n') { row.push(f.trim()); if (row.some((x) => x)) out.push(row); row = []; f = ''; continue; }
    f += ch;
  }
  row.push(f.trim()); if (row.some((x) => x)) out.push(row);
  return out;
}
function importarPosts(cid, txt, substituir) {
  const cli = clients.get(cid) || modal.c;
  const ls = cliTabela(txt);
  const hi = ls.findIndex((r) => r.some((x) => semAc(x) === 'DATA') && r.some((x) => semAc(x) === 'POST'));
  if (hi < 0) return { erro: 'Não achei o cabeçalho com as colunas "Data" e "Post". Copie as linhas da planilha junto com o cabeçalho.' };
  const H = ls[hi].map(semAc), col = (n) => H.indexOf(n);
  const cD = col('DATA'), cP = col('POST'), cF = col('FORMATO'), cT = col('TELAS'), cPi = col('PILAR'), cS = col('STATUS'), cO = H.findIndex((x) => /^OBSERVA/.test(x)), cR = H.findIndex((x) => /^ROTEIRO/.test(x)), cPr = H.findIndex((x) => /^PROMPT/.test(x));
  let novos = 0, atual = 0, tirados = 0; const colM = colPosts(), vistos = new Set(), porDia = new Map(), novosIds = new Set(), movidos = new Set();
  ls.slice(hi + 1).forEach((r) => { const d = cliLerData(r[cD]); if (d && r[cP]) porDia.set(d, (porDia.get(d) || 0) + 1); });
  ls.slice(hi + 1).forEach((r) => {
    const data = cliLerData(r[cD]), post = r[cP] || ''; if (!data || !post) return;
    const fmt = cF >= 0 ? r[cF] : '', tel = cT >= 0 ? r[cT] : '', st = cS >= 0 ? semAc(r[cS]) : '';
    // o mesmo post: mesmo dia e mesmo nome; se o nome mudou (bloco gerado de novo), o post importado daquele dia
    const chave = data + '|' + post, doDia = [...cards.entries()].filter(([, x]) => x.clientId === cid && x.postKey && x.prazo === data);
    const umNoDia = (porDia.get(data) || 0) === 1;   // com dois posts no mesmo dia, só o nome exato diz qual é qual
    // mesmo post com a data mudada: o mesmo nome em outro dia (o mais perto) é movido, não duplicado
    const nomeP = semAc(post), mesmoNome = [...cards.entries()].filter(([k, x]) => x.clientId === cid && x.postKey && !vistos.has(k) && semAc(String(x.postKey).split('|').slice(1).join('|')) === nomeP)
      .sort((a, b) => Math.abs(new Date(a[1].prazo) - new Date(data)) - Math.abs(new Date(b[1].prazo) - new Date(data)))[0];
    const ja = doDia.find(([, x]) => x.postKey === chave) || mesmoNome || (umNoDia && doDia.length ? doDia.slice().sort((a, b) => (b[1].atualizado || 0) - (a[1].atualizado || 0))[0] : null);
    if (ja && ja[1].prazo && ja[1].prazo !== data) movidos.add(ja[1].prazo);
    // os outros posts importados do mesmo dia são repetidos (de importações com nomes diferentes): saem, menos os já entregues
    if (umNoDia) doDia.forEach(([k, x]) => { if (ja && k !== ja[0] && !isDone(x) && !vistos.has(k)) { cards.delete(k); tirados++; } });
    if (ja) vistos.add(ja[0]);
    const base = { title: cli.nome + ' · ' + post, sub: [fmt, tel && /\d/.test(tel) ? tel + ' telas' : ''].filter(Boolean).join(' · '), prazo: data, clientId: cid, postKey: chave,
      notas: [[cPi >= 0 && r[cPi] ? 'Pilar: ' + r[cPi] : '', cO >= 0 ? r[cO] : ''].filter(Boolean).join('\n'),
        cR >= 0 && r[cR] ? 'ROTEIRO\n' + r[cR] : '', cPr >= 0 && r[cPr] ? 'PROMPTS\n' + r[cPr] : ''].filter(Boolean).join('\n\n'), atualizado: Date.now() };
    const pub = st === 'PUBLICADO';
    if (ja) { const x = Object.assign({}, ja[1], base); if (pub && !isDone(x)) { x.col = colEnt(); x.entregueEm = Date.now(); } cards.set(ja[0], x); atual++; }
    else { const col2 = pub ? colEnt() : colM, nid = newId(); novosIds.add(nid); cards.set(nid, Object.assign({ col: col2, ord: endOrd(col2), labels: [], check: [], prio: 'media', criado: Date.now(), luxo: '', simp: '', foto: '', modelo: '', resp: '', colacao: '' }, base, pub ? { entregueEm: Date.now() } : {})); novos++; }
  });
  // substituir: o que era deste cliente no período colado e não veio no texto sai (menos os entregues)
  if (substituir && porDia.size) {
    const ds = [...porDia.keys(), ...movidos].sort(), ini = ds[0], fim = ds[ds.length - 1];
    [...cards.entries()].forEach(([k, x]) => { if (x.clientId === cid && x.postKey && !isDone(x) && x.prazo >= ini && x.prazo <= fim && !vistos.has(k) && !novosIds.has(k)) { cards.delete(k); tirados++; } });
  }
  persist(); return { novos, atual, tirados };
}

/* ----- pedidos do cliente: lista compacta por mês, editar, excluir um, vários ou os repetidos ----- */
const semNomeCli = (t, nome) => { const a = String(t || ''), n = String(nome || '').trim(); return n && a.toLowerCase().startsWith(n.toLowerCase()) ? a.slice(n.length).replace(/^\s*[·\-–:]\s*/, '') : a; };
const MESN = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// repetidos: mesmo título (sem acento/maiúsculas); fica o mais completo (mais notas) ou, empatando, o mais recente
function cliRepetidos(cc) {
  const g = new Map(); cc.forEach(([id, x]) => { const k = semAc(semNomeCli(x.title, '')); if (!g.has(k)) g.set(k, []); g.get(k).push([id, x]); });
  const tirar = []; g.forEach((l) => { if (l.length < 2) return; l.sort((a, b) => String(b[1].notas || '').length - String(a[1].notas || '').length || (b[1].atualizado || 0) - (a[1].atualizado || 0)); l.slice(1).forEach(([id, x]) => { if (!isDone(x)) tirar.push(id); }); });
  return tirar;
}
function secPedidos(c, cc) {
  if (!cc.length) return '<div class="sect">Pedidos (0)</div><p class="note">Nenhum pedido ligado. Escolha este cliente na janela do pedido.</p>';
  const sel = modal.selPed || (modal.selPed = new Set()), rep = cliRepetidos(cc), repSet = new Set(rep);
  const ord = cc.slice().sort((a, b) => String(a[1].prazo || '9999').localeCompare(String(b[1].prazo || '9999')));
  const grupos = new Map(); ord.forEach(([id, x]) => { const k = x.prazo ? x.prazo.slice(0, 7) : 'sem'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push([id, x]); });
  const atual = cliIso(today()).slice(0, 7), aberto = modal.pedAbertos || (modal.pedAbertos = new Set([...grupos.keys()].filter((k) => k >= atual).slice(0, 1).concat(grupos.has(atual) ? [atual] : [])));
  const linha = ([id, x]) => { const d = parseD(x.prazo), done = isDone(x);
    return `<div class="kpr${done ? ' feito' : ''}${repSet.has(id) ? ' rep' : ''}"><input type="checkbox" data-cla="selped" data-id="${esc(id)}"${sel.has(id) ? ' checked' : ''} title="Selecionar">
      <button type="button" class="kprt" data-cla="pedido" data-id="${esc(id)}" title="Abrir para editar"><span class="kprd">${d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '—'}</span><span class="kprn">${esc(semNomeCli(x.title, c.nome))}${repSet.has(id) ? ' <i class="kprep">repetido</i>' : ''}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>
      <span class="kpre">${done ? '✓' : ''}</span><button type="button" class="kprx" data-cla="delped" data-id="${esc(id)}" title="Excluir esta demanda">✕</button></div>`; };
  return `<div class="sect kpsect">Pedidos (${cc.length})<span class="sp"></span>${rep.length ? `<button type="button" class="btn ghost sm" data-cla="delrep" title="Fica a versão mais completa de cada post">Remover ${rep.length} repetido(s)</button>` : ''}${sel.size ? `<button type="button" class="btn danger sm" data-cla="delsel">Excluir ${sel.size} selecionado(s)</button>` : ''}</div>
  <div class="kpedl">${[...grupos.entries()].map(([k, l]) => { const ab = aberto.has(k), [y, m] = k.split('-');
    return `<div class="kpg"><button type="button" class="kpgh" data-cla="pedmes" data-k="${k}"><span>${ab ? '▾' : '▸'}</span>${k === 'sem' ? 'Sem data' : MESN[+m - 1] + ' ' + y}<em>${l.length}</em></button>${ab ? l.map(linha).join('') : ''}</div>`; }).join('')}</div>`;
}

/* ----- janela do cliente ----- */
function openCli(id) {
  const base = id ? clients.get(id) : null;
  const c = base ? JSON.parse(JSON.stringify(base)) : { nome: '', tipo: 'servico', plano: 'mensal', valor: 0, curso: '', instituicao: '', periodo: '', colacao: '', comissao: '', telefone: '', email: '', situacao: 'ativo', entrou: new Date().toISOString().slice(0, 7), servicos: [], qtd: '', notas: '' };
  if (!Array.isArray(c.servicos)) c.servicos = [];
  modal = { t: 'cli', id, c, confirm: false }; renderModal();
}
function renderCli() {
  const c = modal.c, cc = modal.id ? cliCards(modal.id) : [], kk = modal.id ? [...contracts.entries()].filter(([, k]) => k.clientId === modal.id) : [];
  $('modal').innerHTML = `<div class="ov"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="clt">
  <h2 id="clt">${modal.id ? esc(c.nome || 'Cliente') : 'Novo cliente'}</h2><div class="sub">${ehFormatura(c) ? 'Dados da comissão de formatura.' : 'Dados do cliente e do plano contratado.'} Salve com Ctrl+Enter.</div>
  <div class="dlgcols"><div>
  <div class="fg">
   <label class="full">Nome<input id="k-nome" value="${esc(c.nome)}" placeholder="${ehFormatura(c) ? 'Ex.: Direito UNEX 2027.1' : 'Ex.: Clínica Bem-Estar'}"></label>
   <label>Tipo<select id="k-tipo">${Object.entries(CLI_TIPO).map(([k, n]) => `<option value="${k}"${c.tipo === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
   <label>Situação<select id="k-sit">${Object.entries(CLI_SIT).map(([k, s]) => `<option value="${k}"${(c.situacao || 'ativo') === k ? ' selected' : ''}>${s.n}</option>`).join('')}</select></label>
   ${ehFormatura(c) ? `<label>Curso<input id="k-curso" value="${esc(c.curso)}" placeholder="Ex.: Direito"></label>
   <label>Instituição<input id="k-inst" value="${esc(c.instituicao)}" placeholder="Ex.: UNEX"></label>
   <label>Turma / período<input id="k-per" value="${esc(c.periodo)}" placeholder="Ex.: 2027.1"></label>
   <label>Data da colação<input id="k-col" type="date" value="${esc(c.colacao)}"></label>
   <label>Cliente desde<input id="k-entrou" type="month" value="${esc(c.entrou)}"></label>
   <label>Quantidade de convites<input id="k-qtd" inputmode="numeric" value="${esc(c.qtd || '')}"></label>
   <label class="full">Comissão / contatos<input id="k-com" value="${esc(c.comissao)}" placeholder="Nomes de quem representa a turma"></label>` : `<label>Área / segmento<input id="k-area" value="${esc(c.area || '')}" placeholder="Ex.: Mídia social, clínica, loja"></label>
   <label>Cliente desde<input id="k-entrou" type="month" value="${esc(c.entrou)}"></label>
   <label class="full">Responsável / contato<input id="k-com" value="${esc(c.comissao)}" placeholder="Quem fala pelo cliente"></label>
   <div class="full kplano"><b>Plano e valor</b>
    <div class="kpl"><label>Valor (R$)<input id="k-valor" inputmode="decimal" value="${+c.valor ? (+c.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}" placeholder="Ex.: 900,00"></label>
    <label>Cobrança<select id="k-plano">${Object.entries(CLI_PER).map(([k, p]) => `<option value="${k}"${(c.plano || 'mensal') === k ? ' selected' : ''}>${p.n}</option>`).join('')}</select></label>
    <label>Dia do pagamento<input id="k-dia" inputmode="numeric" value="${esc(c.diaPg || '')}" placeholder="1 a 31"></label>
    <label>Início do plano<input id="k-ini" type="month" value="${esc(c.inicio || c.entrou || '')}"></label></div>
    <small class="note" id="k-eq">${porMes(c) ? 'Equivale a ' + BRLc(porMes(c)) + ' por mês.' : (+c.valor && c.plano === 'unico' ? 'Pagamento único.' : 'Ex.: R$ 900,00 trimestral = R$ 300,00 por mês.')}</small></div>`}
   <label>Telefone<input id="k-tel" value="${esc(c.telefone)}"></label>
   <label>E-mail<input id="k-email" value="${esc(c.email)}"></label>
  </div>
  <div class="sect">Serviços</div>
  <div class="tipos">${(ehFormatura(c) ? CLI_SERV : CLI_SERV_G.concat(c.servicos.filter((x) => !CLI_SERV_G.includes(x)))).map((s) => `<button type="button" class="tp sv${c.servicos.includes(s) ? ' on' : ''}" data-sv="${esc(s)}" style="--c:#2DB5AE">${esc(s)}</button>`).join('')}</div>
  </div><div>
  ${secSemana(c)}
  <div class="sect">Materiais</div>
  <div class="kmat">${(c.links || []).map((l, i) => `<div class="kml"><button type="button" class="linkrow" data-cla="link" data-i="${i}" title="${esc(l.u)}">🔗 ${esc(l.n || l.u)}</button><button type="button" class="xdel s" data-cla="dellink" data-i="${i}" title="Tirar">✕</button></div>`).join('') || '<p class="note" style="margin:0">Nenhum material ainda.</p>'}
   <div class="kmadd"><input id="k-ln" placeholder="Nome (ex.: Calendário de dezembro)"><input id="k-lu" placeholder="Link (https://…)"><button type="button" class="btn ghost sm" data-cla="addlink">Adicionar</button></div></div>
  <div class="sect">Observações</div>
  <textarea id="k-notas" style="min-height:150px" placeholder="${ehFormatura(c) ? 'Preferências da turma, fotógrafo, cerimonial…' : 'Combinados, metas, acessos, datas de postagem…'}">${esc(c.notas)}</textarea>
  ${modal.id ? secPedidos(c, cc) : ''}${modal.id ? `
  <div class="sect">Contratos (${kk.length})</div>${kk.map(([id, k]) => `<button class="linkrow" data-cla="ct" data-k="${esc(id)}"><span class="sdot" style="background:${CT_SIT[k.status || 'rascunho'].c}"></span>${esc(k.produto || 'Contrato')} · ${Extenso.brl((+k.qtd || 0) * (+k.unit || 0))}<em>${CT_SIT[k.status || 'rascunho'].n}</em></button>`).join('')}
  <button class="btn ghost sm" data-cla="novoct" data-id="${esc(modal.id)}" style="margin-top:6px">+ Novo contrato para este cliente</button>` : ''}
  </div></div>
  <p class="pwerr" id="k-err" role="alert"></p>
  <div class="acts">${modal.id ? (modal.confirm ? '<button class="btn danger" data-cla="delok">Confirmar exclusão</button><button class="btn ghost" data-cla="delno">Manter</button>' : '<button class="btn danger" data-cla="del">Excluir</button>') : ''}
   <span class="meta"></span><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-cla="salvar">Salvar</button></div></div></div>`;
  if (!modal.id) setTimeout(() => { const e = $('k-nome'); if (e) e.focus(); }, 30);
}
function readCli() {
  const c = modal.c, v = (id, old) => { const e = $(id); return e ? e.value : (old == null ? '' : String(old)); };
  c.nome = v('k-nome', c.nome).trim(); c.tipo = v('k-tipo', c.tipo); c.situacao = v('k-sit', c.situacao); c.curso = v('k-curso', c.curso).trim(); c.instituicao = v('k-inst', c.instituicao).trim(); c.periodo = v('k-per', c.periodo).trim();
  c.colacao = v('k-col', c.colacao); c.entrou = v('k-entrou', c.entrou); c.qtd = n0(v('k-qtd', c.qtd)) || ''; c.comissao = v('k-com', c.comissao).trim(); c.telefone = v('k-tel', c.telefone).trim(); c.email = v('k-email', c.email).trim(); c.notas = v('k-notas', c.notas);
  c.area = v('k-area', c.area).trim(); c.plano = v('k-plano', c.plano || 'mensal'); c.diaPg = v('k-dia', c.diaPg).trim(); c.inicio = v('k-ini', c.inicio);
  if ($('k-valor')) { const x = parseFloat(String($('k-valor').value).replace(/R\$|\s/g, '').replace(/\./g, '').replace(',', '.')); c.valor = isNaN(x) || x < 0 ? 0 : Math.round(x * 100) / 100; }
  if (document.querySelector('.tp.sv')) c.servicos = [...document.querySelectorAll('.tp.sv.on')].map((b) => b.dataset.sv);
}
function saveCli() {
  readCli(); const c = modal.c;
  if (!c.nome) { $('k-err').textContent = 'Dê um nome ao cliente.'; return $('k-nome').focus(); }
  const id = modal.id || newId(); if (!c.criado) c.criado = Date.now(); c.atualizado = Date.now();
  clients.set(id, c); const novo = !modal.id; modal = null; renderModal(); persist(); render();
  toast(novo ? 'Cliente cadastrado' : 'Cliente salvo');
  return id;
}
function clientesModalClick(t, act) {
  const sv = t.closest('.tp.sv'); if (sv) { sv.classList.toggle('on'); return; }
  const b = t.closest('[data-cla]'); const a = b && b.dataset.cla;
  if (a === 'salvar') return saveCli();
  if (a === 'del') { readCli(); modal.confirm = true; return renderCli(); }
  if (a === 'delno') { readCli(); modal.confirm = false; return renderCli(); }
  if (a === 'delok') {
    const id = modal.id; modal = null; renderModal(); clients.delete(id);
    cards.forEach((c, cid) => { if (c.clientId === id) cards.set(cid, Object.assign({}, c, { clientId: '' })); });
    persist(); render(); return toast('Cliente excluído. Os pedidos ficaram sem cliente.');
  }
  if (a === 'pedido') { const id = b.dataset.id; modal = null; renderModal(); return openCard(id); }
  if (a === 'pedmes') { readCli(); const k = b.dataset.k, s2 = modal.pedAbertos || new Set(); if (s2.has(k)) s2.delete(k); else s2.add(k); modal.pedAbertos = s2; return renderCli(); }
  if (a === 'selped') { readCli(); const s2 = modal.selPed || new Set(), id = b.dataset.id; if (b.checked) s2.add(id); else s2.delete(id); modal.selPed = s2; return renderCli(); }
  if (a === 'delped') { readCli(); const id = b.dataset.id, x = cards.get(id); if (!x) return;
    if (modal.confDel !== id) { modal.confDel = id; renderCli(); toast('Clique de novo no ✕ para excluir "' + semNomeCli(x.title, modal.c.nome) + '"'); return; }
    modal.confDel = null; cards.delete(id); (modal.selPed || new Set()).delete(id); persist(); renderCli(); render(); return toast('Demanda excluída'); }
  if (a === 'delsel') { readCli(); const ids = [...(modal.selPed || [])]; if (!ids.length) return; if (!confirm('Excluir ' + ids.length + ' demanda(s) selecionada(s)?')) return;
    ids.forEach((id) => cards.delete(id)); modal.selPed = new Set(); persist(); renderCli(); render(); return toast(ids.length + ' demanda(s) excluída(s)'); }
  if (a === 'delrep') { readCli(); const ids = cliRepetidos(cliCards(modal.id)); if (!ids.length) return; if (!confirm('Remover ' + ids.length + ' demanda(s) repetida(s)? Fica a versão mais completa de cada post.')) return;
    ids.forEach((id) => cards.delete(id)); persist(); renderCli(); render(); return toast(ids.length + ' repetida(s) removida(s)'); }
  if (a === 'link') { const l = (modal.c.links || [])[+b.dataset.i]; if (l && l.u) window.api.abrirLink(l.u); return; }
  if (a === 'addlink') { readCli(); let u = ($('k-lu').value || '').trim(); const n = ($('k-ln').value || '').trim(); if (!u) return $('k-lu').focus(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u; modal.c.links = (modal.c.links || []).concat([{ n: n || u, u }]); return renderCli(); }
  if (a === 'dellink') { readCli(); modal.c.links = (modal.c.links || []).filter((_, i) => i !== +b.dataset.i); return renderCli(); }
  if (a === 'sem') { readCli(); modal.sem = (modal.sem || 0) + +b.dataset.d; return renderCli(); }
  if (a === 'imp') { readCli(); modal.imp = true; renderCli(); const t = $('k-imp'); if (t) t.focus(); return; }
  if (a === 'impno') { readCli(); modal.imp = false; return renderCli(); }
  if (a === 'impok') {
    const txt = ($('k-imp') || {}).value || ''; readCli();
    const cid = modal.id; clients.set(cid, Object.assign({}, clients.get(cid) || {}, modal.c));
    const sub = !!($('k-subst') || {}).checked; const r = importarPosts(cid, txt, sub); if (r.erro) { $('k-err').textContent = r.erro; return; }
    modal.imp = false; renderCli(); render();
    return toast(r.novos + ' demanda(s) criada(s)' + (r.atual ? ', ' + r.atual + ' atualizada(s)' : '') + (r.tirados ? ', ' + r.tirados + ' removida(s)' : '') + ' nas Demandas (etapa MÍDIA SOCIAL).');
  }
  if (a === 'ct') { const k = b.dataset.k; modal = null; renderModal(); goModule('contratos'); return openCt(k); }
  if (a === 'novoct') { readCli(); const id = modal.id; modal = null; renderModal(); goModule('contratos'); return openCt(null, id); }
}
$('mod-clientes').addEventListener('click', (e) => {
  if (modal) return;
  const f = e.target.closest('[data-clf]'); if (f) { cliFiltro = f.dataset.clf; return renderClientes(); }
  const b = e.target.closest('[data-cla]');
  if (b) {
    const a = b.dataset.cla;
    if (a === 'novo') return openCli(null);
    if (a === 'dospedidos') return clientesDosPedidos();
    if (a === 'ct') { goModule('contratos'); return openCt(b.dataset.k); }
    if (a === 'novoct') { goModule('contratos'); return openCt(null, b.dataset.id); }
    return;
  }
  const r = e.target.closest('[data-cli]'); if (r) openCli(r.dataset.cli);
});
$('mod-clientes').addEventListener('input', (e) => {
  if (e.target.id !== 'cliq') return;
  cliBusca = e.target.value; const pos = e.target.selectionStart; renderClientes();
  const n = $('cliq'); n.focus(); n.setSelectionRange(pos, pos);
});
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && modal && modal.t === 'cli') { e.preventDefault(); saveCli(); } });
document.addEventListener('change', (e) => { if (!modal || modal.t !== 'cli') return; if (e.target.id === 'k-tipo') { readCli(); renderCli(); } else if (e.target.id === 'k-plano') { readCli(); const q = $('k-eq'); if (q) q.textContent = porMes(modal.c) ? 'Equivale a ' + BRLc(porMes(modal.c)) + ' por mês.' : 'Pagamento único.'; } });
document.addEventListener('input', (e) => { if (!modal || modal.t !== 'cli' || e.target.id !== 'k-valor') return; readCli(); const q = $('k-eq'); if (q) q.textContent = porMes(modal.c) ? 'Equivale a ' + BRLc(porMes(modal.c)) + ' por mês.' : ((+modal.c.valor && modal.c.plano === 'unico') ? 'Pagamento único.' : ''); });
