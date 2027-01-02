'use strict';
/* ===== Financeiro → Visão do mês (fluxo de caixa) =====
   Carregado no financeiro.html ANTES do script do Dashboard de Convites; usa as globais dele em tempo de
   execução (S, BRL, esc, save, render, tot). Os dados ficam em S.cx (dentro dos dados protegidos do Financeiro):
   cx = { saldoBase, saldoMes, mov:[lançamento do mês], rec:[lançamento que repete todo mês], recSt:{"recId|AAAA-MM":{pago,valor}} } */
(function () {
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const GRUPOS = {
    e: [['turmas', 'Recebimentos de turmas', 'parcelas e entradas das comissões'], ['parceiros', 'Convites com parceiros', 'fechamentos em parceria'], ['outras', 'Outras entradas', 'vendas avulsas e extras']],
    s: [['fixas', 'Saídas fixas', 'todo mês, valor previsível'], ['graficas', 'Gráfica e fornecedores', 'impressão, papel, acabamento'], ['variaveis', 'Saídas variáveis', 'muda de mês para mês']]
  };
  const CAT = { turmas: 'Turma', parceiros: 'Parceiro', outras: 'Avulso', fixas: 'Fixa', graficas: 'Fornecedor', variaveis: 'Variável' };
  const ymNow = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const ymNome = (ym) => { const [y, m] = ym.split('-').map(Number); return MESES[m - 1].replace(/^./, (c) => c.toUpperCase()) + ' de ' + y; };
  const ymCurto = (ym) => MESES[+ym.split('-')[1] - 1].slice(0, 3);
  const parseV = (s) => { if (typeof num === 'function') { const v = num(s); return isNaN(v) ? null : Math.round(v * 100) / 100; } s = String(s == null ? '' : s).replace(/R\$|\s/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = parseFloat(s); return isNaN(v) ? null : Math.round(v * 100) / 100; };
  const fmtV = (v) => v == null ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let mes = ymNow(), aberto = { fixas: true, turmas: true }, ov = null;

  function cx() {
    if (!S.cx || typeof S.cx !== 'object') S.cx = {};
    const c = S.cx;
    if (!Array.isArray(c.mov)) c.mov = []; if (!Array.isArray(c.rec)) c.rec = [];
    if (!c.recSt || typeof c.recSt !== 'object') c.recSt = {};
    if (typeof c.saldoBase !== 'number') c.saldoBase = 0; if (!c.saldoMes) c.saldoMes = ymNow();
    return c;
  }
  function itens(m) {
    const c = cx(), out = [];
    c.mov.filter((x) => x.mes === m).forEach((x) => out.push({ src: 'mov', id: x.id, tipo: x.tipo, grupo: x.grupo, desc: x.desc, valor: x.valor, dia: x.dia, pago: !!x.pago, turmaId: x.turmaId, para: x.para || '', cat: x.cat || '', ref: x.ref || '' }));
    c.rec.filter((r) => (r.desde || '0000-00') <= m && (!r.ate || m <= r.ate)).forEach((r) => {
      const st = c.recSt[r.id + '|' + m] || {};
      out.push({ src: 'rec', id: r.id, tipo: r.tipo, grupo: r.grupo, desc: r.desc, valor: st.valor != null ? st.valor : r.valor, dia: r.dia, pago: !!st.pago, rec: true, turmaId: r.turmaId, para: r.para || '', cat: r.cat || '' });
    });
    return out.sort((a, b) => (a.dia || 99) - (b.dia || 99) || String(a.desc).localeCompare(String(b.desc), 'pt-BR'));
  }
  const soma = (l) => l.reduce((s, x) => s + (x.valor || 0), 0);
  function resumo(m) {
    const l = itens(m), e = l.filter((x) => x.tipo === 'e'), s = l.filter((x) => x.tipo === 's');
    return { l, ePago: soma(e.filter((x) => x.pago)), sPago: soma(s.filter((x) => x.pago)), ePrev: soma(e), sPrev: soma(s), semValor: l.filter((x) => x.valor == null).length };
  }
  function saldo(ate) {
    const c = cx(); let v = c.saldoBase, m = c.saldoMes, guard = 0;
    while (m <= ate && guard++ < 240) { const r = resumo(m); v += r.ePago - r.sPago; m = ymAdd(m, 1); }
    return v;
  }

  /* ----- gráfico de fluxo (6 meses) ----- */
  function curva(pts) {
    const n = pts.length; if (n < 3) return 'M' + pts.map((p) => p.join(',')).join(' L');
    const dx = [], dy = [], mm = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
    mm[0] = dy[0]; mm[n - 1] = dy[n - 2];
    for (let i = 1; i < n - 1; i++) mm[i] = dy[i - 1] * dy[i] <= 0 ? 0 : (dy[i - 1] + dy[i]) / 2;
    let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += ` C${pts[i][0] + h},${(pts[i][1] + mm[i] * h).toFixed(1)} ${pts[i + 1][0] - h},${(pts[i + 1][1] - mm[i + 1] * h).toFixed(1)} ${pts[i + 1][0]},${pts[i + 1][1].toFixed(1)}`; }
    return d;
  }
  function grafico() {
    const ms = [5, 4, 3, 2, 1, 0].map((k) => ymAdd(mes, -k)), rs = ms.map(resumo);
    const E = rs.map((r) => r.ePago), Sd = rs.map((r) => r.sPago);
    const W = 640, H = 220, L = 54, R = 10, T = 12, Bt = 28, max = Math.max(100, ...E, ...Sd);
    const pot = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / pot) * pot, step = top / 4;
    const x = (i) => L + i * (W - L - R) / 5, y = (v) => T + (H - T - Bt) * (1 - v / top);
    const k = (v) => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' : 'R$ ' + Math.round(v);
    const grid = [0, 1, 2, 3, 4].map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g * step)}" y2="${y(g * step)}" class="gl"/><text x="${L - 8}" y="${y(g * step) + 4}" text-anchor="end" class="ax">${k(g * step)}</text>`).join('');
    const ser = (v, cls) => { const p = v.map((val, i) => [x(i), y(val)]); const d = curva(p); return `<path d="${d} L${x(5)},${y(0)} L${x(0)},${y(0)} Z" class="ar ${cls}"/><path d="${d}" class="ln ${cls}"/>`; };
    const lbl = ms.map((m, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ax">${ymCurto(m)}</text>`).join('');
    const hit = ms.map((m, i) => `<rect x="${x(i) - 50}" y="${T}" width="100" height="${H - T - Bt}" fill="transparent"><title>${ymNome(m)}\nEntradas: ${BRL(E[i])}\nSaídas: ${BRL(Sd[i])}</title></rect>`).join('');
    return { svg: `<svg viewBox="0 0 ${W} ${H}" class="vmchart" role="img" aria-label="Fluxo de caixa dos últimos 6 meses">${grid}${ser(E, 'en')}${ser(Sd, 'sa')}${lbl}${hit}</svg>`, saldo: E.reduce((a, b) => a + b, 0) - Sd.reduce((a, b) => a + b, 0) };
  }
  function gauge(p) {
    const r = 78, cxp = 100, cyp = 96, a = Math.PI * Math.min(1, Math.max(0, p));
    const ex = cxp - r * Math.cos(a), ey = cyp - r * Math.sin(a);
    return `<svg viewBox="0 0 200 110" class="vmgauge" aria-hidden="true"><path d="M${cxp - r},${cyp} A${r},${r} 0 0 1 ${cxp + r},${cyp}" class="gbg"/>${p > 0 ? `<path d="M${cxp - r},${cyp} A${r},${r} 0 0 1 ${ex.toFixed(1)},${ey.toFixed(1)}" class="gfg"/>` : ''}</svg>`;
  }

  /* ----- a tela ----- */
  window.v6 = function v6() {
    const c = cx(), r = resumo(mes), lucro = r.ePago - r.sPago, meta = +S.meta || 0, pm = meta ? r.ePago / meta : 0, sal = saldo(mes), g = grafico();
    const linha = (x) => `<div class="vmrow${x.pago ? ' pago' : ''}"><button class="vmck${x.pago ? ' on' : ''}" data-vm="tog" data-src="${x.src}" data-id="${x.id}" title="${x.pago ? 'Marcar como não pago' : 'Marcar como pago'}" aria-pressed="${x.pago}"></button>
      <span class="vmd">${esc(x.desc)}${x.rec ? ' <i class="vmrep" title="Repete todo mês">↻</i>' : ''}</span><span class="vmcat ${x.grupo}">${esc(x.cat || CAT[x.grupo] || '')}</span><span class="vmdia">${x.dia ? String(x.dia).padStart(2, '0') : '—'}</span>
      <span class="vmv ${x.tipo}">${x.valor == null ? `<button class="vmdef" data-vm="edit" data-src="${x.src}" data-id="${x.id}">definir</button>` : BRL(x.valor)}</span>
      <span class="vmact"><button data-vm="edit" data-src="${x.src}" data-id="${x.id}" title="Editar">Editar</button><button data-vm="del" data-src="${x.src}" data-id="${x.id}" title="Excluir">Excluir</button></span></div>`;
    const painel = (tipo) => {
      const l = r.l.filter((x) => x.tipo === tipo), total = soma(l);
      return `<div class="vmpanel"><div class="vmph"><span class="vmpi ${tipo}">${tipo === 'e' ? '↘' : '↗'}</span><b>${tipo === 'e' ? 'Entradas' : 'Saídas'}</b><em>${l.length}</em><span class="sp"></span><b class="${tipo === 'e' ? 'g' : 'r'}">${BRL(total)}</b><button class="btn sm" data-vm="add" data-tipo="${tipo}" style="margin:0 0 0 10px">+ Adicionar</button></div>
      ${GRUPOS[tipo].map(([gk, gn, gd]) => { const gl = l.filter((x) => x.grupo === gk), op = aberto[gk] !== undefined ? aberto[gk] : gl.length > 0; return `<div class="vmg"><button class="vmgh" data-vm="grp" data-g="${gk}"><span>${op ? '▾' : '▸'}</span><b>${gn}</b><em>${gl.length}</em><small>· ${gd}</small><span class="sp"></span><b class="${tipo === 'e' ? 'g' : 'r'}">${BRL(soma(gl))}</b></button>
        ${op ? (gl.length ? gl.map(linha).join('') : `<div class="vmempty">Nada aqui em ${ymNome(mes).split(' de ')[0].toLowerCase()}. <button class="linkb" data-vm="add" data-tipo="${tipo}" data-g="${gk}">Adicionar</button></div>`) : ''}</div>`; }).join('')}</div>`;
    };
    return `<div class="vm">
    <div class="vmtop"><button class="btn ghost sm" data-vm="mes" data-d="-1" title="Mês anterior">◂</button><button class="btn ghost sm" data-vm="mes" data-d="1" title="Próximo mês">▸</button><h2>${ymNome(mes)}</h2><span class="note">Fechamento do mês</span>${mes !== ymNow() ? '<button class="btn ghost sm" data-vm="hoje">Mês atual</button>' : ''}<span class="sp" style="flex:1"></span><button class="btn ghost sm" data-vmrel title="Relatório deste mês em PDF">📄 Relatório</button><button class="btn sm vozbtn" data-voz title="Lançar um pagamento falando ou escrevendo (Win+H liga o ditado do Windows)">🎤 Lançar pagamento</button></div>
    <div class="vmcards">
     <div class="vmc lucro"><div class="vmcl"><span class="vmci">↗</span>Lucro do mês</div><b class="${lucro >= 0 ? 'g' : 'r'}">${BRL(lucro)}</b>
      ${meta ? `<div class="vmmeta"><span>${r.ePago >= meta ? 'meta do mês batida' : 'faltam <b>' + BRL(meta - r.ePago) + '</b> pra meta'}</span><span>${Math.round(pm * 100)}%</span></div><div class="vmbar"><i style="width:${Math.min(100, pm * 100)}%"></i></div>` : '<div class="vmmeta"><button class="linkb" data-vm="meta">Definir a meta do mês</button></div>'}</div>
     <div class="vmc"><div class="vmcl"><span class="vmci">⇄</span>Movimento do mês</div>
      <div class="vmmv"><span class="vmpi e">↘</span>Recebido<b>${BRL(r.ePago)}</b></div><div class="vmmv"><span class="vmpi s">↗</span>Despesas<b>${BRL(r.sPago)}</b></div></div>
     <div class="vmc"><div class="vmcl"><span class="vmci">◎</span>Saldo em caixa</div><b>${BRL(sal)}</b><div class="note">base ${BRL(c.saldoBase)} em ${ymNome(c.saldoMes).toLowerCase()} · ajustado pelo que entra e sai <button class="linkb" data-vm="saldo">editar</button></div></div>
    </div>
    <div class="vmrow2">
     <div class="vmc"><div class="vmcl">Fluxo de caixa <small>últimos 6 meses</small><span class="sp"></span><span class="lg"><i class="en"></i>Entradas</span><span class="lg"><i class="sa"></i>Saídas</span></div>${g.svg}
      <div class="vmfoot"><span>Saldo do período (entradas − saídas)</span><b class="${g.saldo >= 0 ? 'g' : 'r'}">${BRL(g.saldo)}</b></div></div>
     <div class="vmc vmgc"><div class="vmcl">Meta do mês<span class="sp"></span><button class="linkb" data-vm="meta">editar</button></div>
      ${gauge(pm)}<div class="vmgp"><b>${meta ? Math.round(pm * 100) + '%' : '—'}</b><small>da meta</small></div>
      <div class="vmgf"><small>Faltam para a meta</small><b>${meta ? BRL(Math.max(0, meta - r.ePago)) : 'defina a meta'}</b></div>
      <div class="vmfoot"><span>Recebido</span><b>${BRL(r.ePago)} <small>${meta ? 'de ' + BRL(meta) : '· meta não definida'}</small></b></div></div>
    </div>
    ${r.semValor ? `<div class="vmwarn">⚠ ${r.semValor} lançamento(s) ainda sem valor: clique em "definir" para preencher.</div>` : ''}
    <div class="vmcols">${painel('e')}${painel('s')}</div>
    <p class="note">Marque o círculo quando o dinheiro entrar ou sair. O lucro, o movimento, o saldo e o gráfico contam só o que está marcado como pago. Lançamentos com ↻ se repetem todo mês.</p>
    </div>`;
  };

  /* ----- janelas (próprias, para não mexer no modal do Dashboard) ----- */
  function dialog(html, onClick) {
    if (ov) ov.remove();
    ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="dlg vmdlg">' + html + '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-x]')) { ov.remove(); ov = null; return; } onClick(e); });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { ov.remove(); ov = null; } if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const ok = ov.querySelector('[data-ok]'); if (ok) ok.click(); } });
    const f = ov.querySelector('input'); if (f) setTimeout(() => f.focus(), 30);
    return ov;
  }
  const fechar = () => { if (ov) { ov.remove(); ov = null; } };
  const salvar = () => { save(); render(); };
  function editar(tipo, src, id, grupo) {
    const c = cx();
    let it = null;
    if (src === 'mov') it = c.mov.find((x) => x.id === id);
    if (src === 'rec') { const r = c.rec.find((x) => x.id === id); const st = c.recSt[id + '|' + mes] || {}; it = r && Object.assign({}, r, { valor: st.valor != null ? st.valor : r.valor, pago: !!st.pago }); }
    const novo = !it;
    it = it || { tipo, grupo: grupo || GRUPOS[tipo][0][0], desc: '', valor: null, dia: '', pago: false, cat: grupo ? ({ turmas: 'Turma', parceiros: 'Parceiro', graficas: 'Gráfica', fixas: '', variaveis: '', outras: '' })[grupo] || '' : '' };
    tipo = it.tipo;
    const turmas = (S.turmas || []).map((t) => [t.id, t.curso + ' ' + t.per + (t.lista ? ' · ' + t.lista : '')]);
    dialog(`<h2>${novo ? (tipo === 'e' ? 'Nova entrada' : 'Nova saída') : 'Editar lançamento'}</h2><div class="sub">${ymNome(mes)}${src === 'rec' ? ' · repete todo mês: o valor e o pago valem para este mês' : ''}</div>
      <div class="fg"><label class="full">Descrição<input id="vm-desc" value="${esc(it.desc)}" placeholder="${tipo === 'e' ? 'Ex.: Parcela comissão Direito UNEX' : 'Ex.: Gráfica, aluguel, internet'}"></label>
      <label>${tipo === 'e' ? 'De quem (pessoa ou empresa)' : 'Para quem (empresa ou pessoa)'}<input id="vm-para" list="vm-paras" value="${esc(it.para || '')}" placeholder="${tipo === 'e' ? 'Ex.: Comissão Direito UNEX' : 'Ex.: Gráfica Silva, Papelaria Central'}"><datalist id="vm-paras">${parasUsados().map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <label>Categoria<input id="vm-cat" list="vm-cats" value="${esc(it.cat || '')}" placeholder="${tipo === 'e' ? 'Ex.: Turma, Venda avulsa' : 'Ex.: Material, Gráfica, Aluguel'}"><datalist id="vm-cats">${catsDe(tipo).map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <input type="hidden" id="vm-grp" value="${esc(it.grupo)}">
      <label>Valor (R$)<input id="vm-val" inputmode="decimal" value="${fmtV(it.valor)}" placeholder="deixe vazio para definir depois"></label>
      <label>Dia do mês<input id="vm-dia" inputmode="numeric" value="${it.dia || ''}" placeholder="1 a 31"></label>
      ${tipo === 's' && src !== 'rec' && opcoesRef().length ? `<label class="full">Turma desta saída (opcional)<select id="vm-ref"><option value="">— nenhuma —</option>${refGrupos().map(([g, l]) => `<optgroup label="${g}">${l.map(([k, n]) => `<option value="${k}"${it.ref === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select><small class="vmrefinfo" id="vm-refinfo"></small></label>` : ''}
      ${tipo === 'e' && turmas.length ? `<label>Turma (opcional)<select id="vm-tur"><option value="">—</option>${turmas.map(([i, n]) => `<option value="${i}"${it.turmaId == i ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
      <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="vm-pago" style="width:auto"${it.pago ? ' checked' : ''}> Já foi ${tipo === 'e' ? 'recebido' : 'pago'} neste mês</label>
      ${novo || src === 'rec' ? `<label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="vm-rec" style="width:auto"${src === 'rec' ? ' checked disabled' : ''}> Repetir todo mês a partir de ${ymNome(mes).toLowerCase()}</label>` : ''}</div>
      <p id="vm-err" style="color:var(--r);min-height:16px;margin:8px 0 0"></p>
      <div class="acts">${src === 'rec' ? '<button class="btn danger sp" data-act2="parar">Parar de repetir a partir deste mês</button>' : ''}<button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Salvar</button></div>`, (e) => {
      if (e.target.closest('[data-act2="parar"]')) { const r = c.rec.find((x) => x.id === id); if (r) { r.ate = ymAdd(mes, -1); if (r.ate < (r.desde || '')) c.rec = c.rec.filter((x) => x.id !== id); } fechar(); return salvar(); }
      if (!e.target.closest('[data-ok]')) return;
      const g = (i) => { const el = document.getElementById(i); return el ? el.value : ''; };
      const desc = g('vm-desc').trim(); if (!desc) { document.getElementById('vm-err').textContent = 'Escreva uma descrição.'; return; }
      const valor = parseV(g('vm-val')), dia = Math.min(31, Math.max(0, parseInt(g('vm-dia'), 10) || 0)) || '', pago = document.getElementById('vm-pago').checked;
      const para = g('vm-para').trim(), cat = g('vm-cat').trim(), ref = g('vm-ref'), ref0 = (it && it.ref) || '';
      const grp = (cat && grupoDaCat(tipo, cat)) || g('vm-grp'), tur = g('vm-tur'), repetir = document.getElementById('vm-rec') && document.getElementById('vm-rec').checked;
      if (src === 'rec') {
        const r = c.rec.find((x) => x.id === id); Object.assign(r, { desc, grupo: grp, dia, turmaId: tur || '', para, cat });
        const k = id + '|' + mes; c.recSt[k] = Object.assign({}, c.recSt[k] || {}, { pago, valor: valor });
        if (r.valor == null && valor != null) r.valor = valor;
      } else if (novo && repetir) {
        const nid = uid(); c.rec.push({ id: nid, tipo, grupo: grp, desc, valor, dia, desde: mes, turmaId: tur || '', para, cat });
        if (pago) c.recSt[nid + '|' + mes] = { pago: true, valor };
      } else if (novo) {
        c.mov.push({ id: uid(), tipo, grupo: grp, desc, valor, dia, pago, mes, turmaId: tur || '', para, cat, ref });
      } else Object.assign(it, { desc, grupo: grp, valor, dia, pago, turmaId: tur || '', para, cat, ref });
      if (src !== 'rec') { recalcCusto(ref); if (ref0 !== ref) recalcCusto(ref0); }
      aberto[grp] = true; fechar(); salvar();
    });
    // a categoria escolhe o grupo da Visão do mês (se você não tiver mudado o grupo à mão)
    const rs = ov && ov.querySelector('#vm-ref'), ri = ov && ov.querySelector('#vm-refinfo');
    if (rs && ri) { const info = () => { const k = rs.value; if (!k) { ri.textContent = ''; return; } const l = ligadas(k).filter((x) => x.id !== id), t = l.reduce((a, x) => a + (+x.valor || 0), 0);
        ri.innerHTML = l.length ? `Esta turma já tem <b>${BRL(t)}</b> em ${l.length} saída(s): ${l.map((x) => esc(x.cat || x.desc)).slice(0, 4).join(', ')}${l.length > 4 ? '…' : ''}. O valor desta saída soma no custo da turma.` : 'Primeira saída desta turma: o valor vira o custo dela em Turmas e parceiros.'; };
      rs.addEventListener('change', info); info(); }
  }
  function grupoDaCat(tipo, cat) {
    const c = String(cat || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!c) return '';
    if (tipo === 'e') return /turma|comiss/.test(c) ? 'turmas' : /parceir/.test(c) ? 'parceiros' : 'outras';
    if (/grafic|material|fornecedor|papel|impress|foto|acril/.test(c)) return 'graficas';
    if (/aluguel|conta|luz|agua|internet|funcionari|salari|imposto|taxa/.test(c)) return 'fixas';
    return 'variaveis';
  }
  function excluir(src, id) {
    const c = cx(), x = src === 'mov' ? c.mov.find((m) => m.id === id) : c.rec.find((m) => m.id === id); if (!x) return;
    dialog(`<h2>Excluir lançamento</h2><p>${src === 'rec' ? `"${esc(x.desc)}" se repete todo mês. Excluir remove <b>todas</b> as repetições, inclusive dos meses anteriores. Para manter o histórico, use "Parar de repetir" na janela de edição.` : `Excluir "${esc(x.desc)}" de ${ymNome(mes).toLowerCase()}?`}</p>
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn danger" data-ok>Excluir</button></div>`, (e) => {
      if (!e.target.closest('[data-ok]')) return;
      if (src === 'mov') { c.mov = c.mov.filter((m) => m.id !== id); if (x.ref) recalcCusto(x.ref); }
      else { c.rec = c.rec.filter((m) => m.id !== id); Object.keys(c.recSt).forEach((k) => { if (k.indexOf(id + '|') === 0) delete c.recSt[k]; }); }
      fechar(); salvar();
    });
  }
  function editarMeta() {
    dialog(`<h2>Meta do mês</h2><div class="sub">Quanto você quer receber por mês. O progresso conta as entradas marcadas como pagas.</div>
      <label>Meta (R$)<input id="vm-meta" inputmode="decimal" value="${fmtV(+S.meta || null)}"></label>
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Salvar</button></div>`, (e) => {
      if (!e.target.closest('[data-ok]')) return; S.meta = parseV(document.getElementById('vm-meta').value) || 0; fechar(); salvar();
    });
  }
  function editarSaldo() {
    const c = cx();
    dialog(`<h2>Saldo em caixa</h2><div class="sub">Informe quanto havia em caixa no início de um mês. A partir dele, o programa soma o que entra e subtrai o que sai (só o que está marcado como pago).</div>
      <div class="fg"><label>Saldo inicial (R$)<input id="vm-sb" inputmode="decimal" value="${fmtV(c.saldoBase)}"></label><label>No início de<input id="vm-sm" type="month" value="${c.saldoMes}"></label></div>
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Salvar</button></div>`, (e) => {
      if (!e.target.closest('[data-ok]')) return; c.saldoBase = parseV(document.getElementById('vm-sb').value) || 0; c.saldoMes = document.getElementById('vm-sm').value || ymNow(); fechar(); salvar();
    });
  }
  /* ===== aba "Entradas e saídas": todos os lançamentos (os mesmos da Visão do mês) numa lista, com
     para quem / de quem saiu ou entrou o dinheiro e a categoria (material, gráfica, aluguel…) ===== */
  const CATS = { s: ['Material', 'Gráfica', 'Fotografia', 'Acrílico', 'Fornecedor', 'Pagamento de funcionário', 'Aluguel', 'Contas (luz, água, internet)', 'Impostos e taxas', 'Transporte e entrega', 'Marketing', 'Equipamentos', 'Outros'],
    e: ['Turma', 'Parceiro', 'Venda avulsa', 'Outros'] };
  const turmaNome = (id) => { const t = (S.turmas || []).find((x) => x.id == id); return t ? (String(t.curso || '') + ' ' + String(t.per || '')).trim() : ''; };
  const catDe = (x) => x.cat || CAT[x.grupo] || (x.tipo === 'e' ? 'Entrada' : 'Saída');
  const paraDe = (x) => x.para || (x.turmaId ? turmaNome(x.turmaId) : '');
  function parasUsados() { const c = cx(); return [...new Set(c.mov.concat(c.rec).map((x) => String(x.para || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')); }
  function catsDe(tipo) { const c = cx(); return [...new Set(CATS[tipo].concat(c.mov.concat(c.rec).filter((x) => x.tipo === tipo).map((x) => String(x.cat || '').trim()).filter(Boolean)))]; }
  let esModo = 'mes', esTipo = '', esCat = '', esBusca = '', esRef = '';
  try { const o = JSON.parse(localStorage.getItem('cc.es') || '{}'); esModo = o.modo || 'mes'; esTipo = o.tipo || ''; } catch (er) {}
  const esGuardar = () => { try { localStorage.setItem('cc.es', JSON.stringify({ modo: esModo, tipo: esTipo })); } catch (er) {} };
  function esItens() {
    const ano = mes.slice(0, 4), ms = esModo === 'ano' ? Array.from({ length: 12 }, (_, i) => ano + '-' + String(i + 1).padStart(2, '0')) : [mes];
    const l = []; ms.forEach((m) => itens(m).forEach((x) => l.push(Object.assign({ m }, x))));
    return l.sort((a, b) => (a.m < b.m ? -1 : a.m > b.m ? 1 : 0) || (a.dia || 99) - (b.dia || 99));
  }
  function barras(l, chave, cls) {
    const g = {}; l.forEach((x) => { const k = chave(x) || '—'; g[k] = (g[k] || 0) + (x.valor || 0); });
    const ord = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 8), max = ord.length ? ord[0][1] : 0;
    return ord.length ? ord.map(([k, v]) => `<div class="esb"><span title="${esc(k)}">${esc(k)}</span><i><b class="${cls}" style="width:${max ? Math.max(2, v / max * 100) : 0}%"></b></i><em>${BRL(v)}</em></div>`).join('') : '<div class="vmempty">Nada no período.</div>';
  }
  window.v7 = function v7() {
    const todos = esItens(), q = esBusca.trim().toLowerCase();
    const l = todos.filter((x) => (!esTipo || x.tipo === esTipo) && (!esCat || catDe(x) === esCat) && (!esRef || x.ref === esRef) && (!q || [x.desc, paraDe(x), catDe(x), nomeRef(x.ref)].some((t) => String(t || '').toLowerCase().includes(q))));
    const pg = (x) => x.pago, eP = soma(l.filter((x) => x.tipo === 'e' && pg(x))), sP = soma(l.filter((x) => x.tipo === 's' && pg(x)));
    const eA = soma(l.filter((x) => x.tipo === 'e' && !pg(x))), sA = soma(l.filter((x) => x.tipo === 's' && !pg(x)));
    const cats = [...new Set(todos.map(catDe))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const per = esModo === 'ano' ? 'Ano de ' + mes.slice(0, 4) : ymNome(mes);
    const dt = (x) => (x.dia ? String(x.dia).padStart(2, '0') : '—') + '/' + x.m.slice(5);
    const linha = (x) => `<tr class="${x.tipo}${x.pago ? '' : ' pend'}"><td class="esd">${dt(x)}</td>
      <td><span class="estp ${x.tipo}">${x.tipo === 'e' ? '↘ Entrada' : '↗ Saída'}</span></td>
      <td class="esdesc">${esc(x.desc)}${x.rec ? ' <i class="vmrep" title="Repete todo mês">↻</i>' : ''}${x.ref && nomeRef(x.ref) ? `<small class="estur">🎓 ${esc(nomeRef(x.ref))}</small>` : ''}</td>
      <td>${paraDe(x) ? esc(paraDe(x)) : '<span class="mu">—</span>'}</td>
      <td><span class="escat">${esc(catDe(x))}</span></td>
      <td class="n esv ${x.tipo}">${x.valor == null ? '<span class="mu">sem valor</span>' : (x.tipo === 's' ? '− ' : '+ ') + BRL(x.valor)}</td>
      <td><button class="espg${x.pago ? ' on' : ''}" data-es="tog" data-src="${x.src}" data-id="${x.id}" data-m="${x.m}" title="${x.pago ? 'Marcar como não pago' : 'Marcar como pago'}">${x.pago ? (x.tipo === 'e' ? '✓ Recebido' : '✓ Pago') : (x.tipo === 'e' ? 'A receber' : 'A pagar')}</button></td>
      <td class="esact"><button data-es="edit" data-src="${x.src}" data-id="${x.id}" data-m="${x.m}">Editar</button><button data-es="del" data-src="${x.src}" data-id="${x.id}" data-m="${x.m}">Excluir</button></td></tr>`;
    const sai = l.filter((x) => x.tipo === 's'), ent = l.filter((x) => x.tipo === 'e');
    return `<div class="vm es">
    <div class="vmtop"><button class="btn ghost sm" data-es="mes" data-d="-1" title="Anterior">◂</button><button class="btn ghost sm" data-es="mes" data-d="1" title="Próximo">▸</button><h2>${per}</h2>
      <div class="esseg"><button class="${esModo === 'mes' ? 'on' : ''}" data-es="modo" data-v="mes">Mês</button><button class="${esModo === 'ano' ? 'on' : ''}" data-es="modo" data-v="ano">Ano</button></div>
      ${mes !== ymNow() ? '<button class="btn ghost sm" data-es="hoje">Hoje</button>' : ''}<span class="sp" style="flex:1"></span>
      <button class="btn ghost sm" data-es="rel" title="Relatório deste período em PDF">📄 Relatório</button><button class="btn ghost sm" data-es="add" data-tipo="e">+ Entrada</button><button class="btn sm" data-es="add" data-tipo="s">+ Saída</button></div>
    <div class="vmcards es4">
      <div class="vmc"><div class="vmcl"><span class="vmpi e">↘</span>Entradas recebidas</div><b class="g">${BRL(eP)}</b><div class="note">${eA ? 'a receber: ' + BRL(eA) : 'nada a receber'}</div></div>
      <div class="vmc"><div class="vmcl"><span class="vmpi s">↗</span>Saídas pagas</div><b class="r">${BRL(sP)}</b><div class="note">${sA ? 'a pagar: ' + BRL(sA) : 'nada a pagar'}</div></div>
      <div class="vmc lucro"><div class="vmcl"><span class="vmci">⇄</span>Saldo do período</div><b class="${eP - sP >= 0 ? 'g' : 'r'}">${BRL(eP - sP)}</b><div class="note">recebido − pago</div></div>
    </div>
    <div class="vmrow2 es2">
      <div class="vmc"><div class="vmcl">Para onde foi o dinheiro <small>saídas por categoria</small></div>${barras(sai, catDe, 'r')}</div>
      <div class="vmc"><div class="vmcl">Para quem foi <small>saídas por empresa ou pessoa</small></div>${barras(sai.filter((x) => paraDe(x)), paraDe, 'r')}</div>
      <div class="vmc"><div class="vmcl">Custo por turma <small>saídas ligadas a cada turma</small></div>${barras(sai.filter((x) => x.ref && nomeRef(x.ref)), (x) => nomeRef(x.ref), 'r')}</div>
    </div>
    <div class="vmpanel"><div class="esfil"><input type="search" id="es-q" placeholder="Buscar por descrição, empresa ou categoria" value="${esc(esBusca)}">
      <select id="es-tipo"><option value="">Entradas e saídas</option><option value="e"${esTipo === 'e' ? ' selected' : ''}>Só entradas</option><option value="s"${esTipo === 's' ? ' selected' : ''}>Só saídas</option></select>
      <select id="es-cat"><option value="">Todas as categorias</option>${cats.map((c) => `<option${c === esCat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
      ${opcoesRef().length ? `<select id="es-ref"><option value="">Todas as turmas</option>${refGrupos().map(([g, ls]) => `<optgroup label="${g}">${ls.map(([k, n]) => `<option value="${k}"${k === esRef ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>` : ''}
      <span class="note">${l.length} lançamento(s)</span></div>
      ${esRef ? `<div class="esrefsum">🎓 <b>${esc(nomeRef(esRef))}</b>: custo total <b class="r">${BRL(ligadas(esRef).reduce((t, m) => t + (+m.valor || 0), 0))}</b> em ${ligadas(esRef).length} saída(s), somando todos os meses · é o custo da turma em Turmas e parceiros</div>` : ''}
      <div class="eswrap"><table class="estab"><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Para quem / De quem</th><th>Categoria</th><th class="n">Valor</th><th>Situação</th><th></th></tr></thead>
      <tbody>${l.map(linha).join('') || `<tr><td colspan="8"><div class="vmempty">Nenhum lançamento ${esModo === 'ano' ? 'neste ano' : 'neste mês'}${esTipo || esCat || q ? ' com esse filtro' : ''}. Use "+ Saída" para registrar um gasto: material, gráfica, pagamento…</div></td></tr>`}</tbody>
      ${l.length ? `<tfoot><tr><td colspan="5">Total ${esTipo === 'e' ? 'das entradas' : esTipo === 's' ? 'das saídas' : '(entradas − saídas)'}</td><td class="n">${BRL(soma(ent) - soma(sai))}</td><td colspan="2"></td></tr></tfoot>` : ''}</table></div></div>
    <p class="note">Os lançamentos são os mesmos da Visão do mês: o que você registra aqui aparece lá também. Clique em "A pagar" / "A receber" quando o dinheiro sair ou entrar.</p>
    </div>`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-es]'); if (!b || !b.closest('.es')) return;
    const a = b.dataset.es, c = cx();
    if (a === 'mes') { mes = ymAdd(mes, esModo === 'ano' ? 12 * +b.dataset.d : +b.dataset.d); return render(); }
    if (a === 'hoje') { mes = ymNow(); return render(); }
    if (a === 'modo') { esModo = b.dataset.v; esGuardar(); return render(); }
    if (a === 'rel') return relatorioFin(esModo, b);
    if (a === 'add') { if (esModo === 'ano' && mes.slice(0, 4) !== ymNow().slice(0, 4)) mes = mes.slice(0, 4) + '-01'; else if (esModo === 'ano') mes = ymNow(); return editar(b.dataset.tipo); }
    if (b.dataset.m) mes = b.dataset.m;   // edição/pago valem para o mês do lançamento
    if (a === 'edit') return editar(null, b.dataset.src, b.dataset.id);
    if (a === 'del') return excluir(b.dataset.src, b.dataset.id);
    if (a === 'tog') {
      if (b.dataset.src === 'mov') { const x = c.mov.find((m) => m.id === b.dataset.id); if (x) x.pago = !x.pago; }
      else { const k = b.dataset.id + '|' + mes; c.recSt[k] = Object.assign({}, c.recSt[k] || {}); c.recSt[k].pago = !c.recSt[k].pago; }
      return salvar();
    }
  });
  document.addEventListener('change', (e) => { const t = e.target; if (!t.closest || !t.closest('.es')) return;
    if (t.id === 'es-tipo') { esTipo = t.value; esGuardar(); render(); } else if (t.id === 'es-cat') { esCat = t.value; render(); } else if (t.id === 'es-ref') { esRef = t.value; if (esRef) { esModo = 'ano'; } render(); } });
  document.addEventListener('input', (e) => { const t = e.target; if (t.id !== 'es-q' || !t.closest('.es')) return;
    esBusca = t.value; const p = t.selectionStart; render(); const i = document.getElementById('es-q'); if (i) { i.focus(); i.setSelectionRange(p, p); } });
  /* ===== relatório do Financeiro em PDF (mês ou ano): resumo, categorias, turmas e lançamentos ===== */
  async function relatorioFin(modo, btn) {
    const ano = mes.slice(0, 4), ms = modo === 'ano' ? Array.from({ length: 12 }, (_, i) => ano + '-' + String(i + 1).padStart(2, '0')) : [mes];
    const l = []; ms.forEach((m) => itens(m).forEach((x) => l.push(Object.assign({ m }, x))));
    l.sort((a, b) => (a.m < b.m ? -1 : a.m > b.m ? 1 : 0) || (a.dia || 99) - (b.dia || 99));
    const per = modo === 'ano' ? 'Ano de ' + ano : ymNome(mes), hoje = new Date().toLocaleDateString('pt-BR');
    const somaF = (f) => l.filter(f).reduce((t, x) => t + (+x.valor || 0), 0);
    const eP = somaF((x) => x.tipo === 'e' && x.pago), sP = somaF((x) => x.tipo === 's' && x.pago), eA = somaF((x) => x.tipo === 'e' && !x.pago), sA = somaF((x) => x.tipo === 's' && !x.pago);
    const porCat = (tipo) => { const g = {}; l.filter((x) => x.tipo === tipo).forEach((x) => { const k = catDe(x); g[k] = (g[k] || 0) + (+x.valor || 0); }); const tot = Object.values(g).reduce((a, b) => a + b, 0);
      return Object.entries(g).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${BRL(v)}</td><td class="n">${tot ? (v / tot * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'}</td></tr>`).join('') || '<tr><td colspan="3" class="mu">Nada no período.</td></tr>'; };
    // turmas (situação de hoje, não só do período)
    const lt = (S.turmas || []).map((t) => ({ n: nomeT(t), o: 'Direta', f: +t.total || 0, r: +t.rec || 0, c: +t.custo || 0 }))
      .concat((S.parc || []).map((p) => ({ n: p.nome || 'Turma de parceiro', o: String(p.parceiro || 'Parceiro').trim(), f: +p.total || 0, r: +p.rec || 0, c: +p.custo || 0 })))
      .filter((x) => x.f || x.r || x.c).sort((a, b) => (b.f - b.r) - (a.f - a.r));
    const tF = lt.reduce((t, x) => t + x.f, 0), tR = lt.reduce((t, x) => t + x.r, 0), tC = lt.reduce((t, x) => t + x.c, 0);
    const pct = (a, b) => b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—';
    const dt = (x) => (x.dia ? String(x.dia).padStart(2, '0') : '—') + '/' + x.m.slice(5);
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório financeiro</title><style>
      @page{size:A4;margin:12mm 12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font:10.5px/1.4 "Segoe UI",Helvetica,Arial,sans-serif;color:#1c2b33;margin:0;font-feature-settings:"calt" 0}
      ${CAB_CSS}
      .top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2DB5AE;padding-bottom:8px;margin-bottom:12px}
      .top b{font-size:17px}.top span{color:#6b7f88;text-align:right}
      .res{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:12px}.res div{border:1px solid #dbe5e7;border-radius:8px;padding:8px 10px}
      .res small{display:block;color:#6b7f88;font-size:9px;text-transform:uppercase;letter-spacing:.7px}.res b{font-size:14px}
      .g{color:#0f8a5f}.r{color:#c2410c}.o{color:#b45309}
      .sec{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#147a74;font-weight:700;margin:14px 0 5px}
      .dois{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{page-break-inside:avoid}
      th{background:#eef4f5;color:#40565f;font-size:9px;text-transform:uppercase;letter-spacing:.5px;text-align:left;padding:5px 6px;border-bottom:2px solid #c9d8db}
      td{padding:4px 6px;border-bottom:1px solid #e3eaec}.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.mu{color:#8a9aa2}
      tfoot td{font-weight:700;background:#eef4f5;border-top:2px solid #c9d8db}
      tr.pend td{color:#6b7f88}.rod{margin-top:12px;color:#8a9aa2;font-size:9px;display:flex;justify-content:space-between}
    </style></head><body>
      ${cabHtml()}
      <div class="top"><div><b>Relatório financeiro</b><br><span style="color:#6b7f88">${esc(per)}</span></div><span>emitido em ${hoje}</span></div>
      <div class="res"><div><small>Entradas recebidas</small><b class="g">${BRL(eP)}</b></div><div><small>Saídas pagas</small><b class="r">${BRL(sP)}</b></div><div><small>Saldo do período</small><b class="${eP - sP >= 0 ? 'g' : 'r'}">${BRL(eP - sP)}</b></div><div><small>A receber</small><b class="o">${BRL(eA)}</b></div><div><small>A pagar</small><b class="o">${BRL(sA)}</b></div></div>
      <div class="dois"><div><div class="sec">Saídas por categoria</div><table><thead><tr><th>Categoria</th><th class="n">Valor</th><th class="n">%</th></tr></thead><tbody>${porCat('s')}</tbody></table></div>
      <div><div class="sec">Entradas por categoria</div><table><thead><tr><th>Categoria</th><th class="n">Valor</th><th class="n">%</th></tr></thead><tbody>${porCat('e')}</tbody></table></div></div>
      <div class="sec">Situação das turmas e parceiros (hoje)</div>
      <table><thead><tr><th>Turma</th><th>Origem</th><th class="n">Fechado</th><th class="n">Recebido</th><th class="n">A receber</th><th class="n">Custo</th><th class="n">Lucro previsto</th><th class="n">Margem</th></tr></thead>
      <tbody>${lt.map((x) => `<tr><td>${esc(x.n)}</td><td>${esc(x.o)}</td><td class="n">${BRL(x.f)}</td><td class="n">${BRL(x.r)}</td><td class="n">${BRL(Math.max(0, x.f - x.r))}</td><td class="n">${x.c ? BRL(x.c) : '—'}</td><td class="n">${x.c ? BRL(x.f - x.c) : '—'}</td><td class="n">${x.c ? pct(x.f - x.c, x.f) : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="mu">Nenhuma turma.</td></tr>'}</tbody>
      ${lt.length ? `<tfoot><tr><td colspan="2">Total</td><td class="n">${BRL(tF)}</td><td class="n">${BRL(tR)}</td><td class="n">${BRL(Math.max(0, tF - tR))}</td><td class="n">${BRL(tC)}</td><td class="n">${BRL(tF - tC)}</td><td class="n">${pct(tF - tC, tF)}</td></tr></tfoot>` : ''}</table>
      <div class="sec">Lançamentos do período (${l.length})</div>
      <table><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Para quem / de quem</th><th>Categoria</th><th class="n">Valor</th><th>Situação</th></tr></thead>
      <tbody>${l.map((x) => `<tr class="${x.pago ? '' : 'pend'}"><td>${dt(x)}</td><td>${x.tipo === 'e' ? 'Entrada' : 'Saída'}</td><td>${esc(x.desc)}${x.ref && nomeRef(x.ref) ? ` <span class="mu">· ${esc(nomeRef(x.ref))}</span>` : ''}</td><td>${esc(paraDe(x)) || '<span class="mu">—</span>'}</td><td>${esc(catDe(x))}</td><td class="n ${x.tipo === 'e' ? 'g' : 'r'}">${x.valor == null ? '—' : (x.tipo === 's' ? '− ' : '+ ') + BRL(x.valor)}</td><td>${x.pago ? (x.tipo === 'e' ? 'Recebido' : 'Pago') : (x.tipo === 'e' ? 'A receber' : 'A pagar')}</td></tr>`).join('') || '<tr><td colspan="7" class="mu">Nenhum lançamento no período.</td></tr>'}</tbody></table>
      <div class="rod"><span>Cristiano Convites</span><span>Relatório financeiro · ${esc(per)} · ${hoje}</span></div>
    </body></html>`;
    const arq = 'Relatório financeiro ' + per.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf';
    const txt = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Gerando…'; }
    try { const r = await window.api.gerarPdf(html, arq, 'Salvar relatório financeiro em PDF'); if (r && !r.ok && !r.canceled) alert(r.error || 'Não foi possível gerar o relatório.'); }
    finally { if (btn) { btn.disabled = false; btn.textContent = txt; } }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-vmrel]'); if (b) { e.stopPropagation(); relatorioFin('mes', b); } }, true);
  window.__vmAdd = (tipo) => { S.tab = 6; render(); editar(tipo || 's'); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vm]'); if (!b || !b.closest('.vm')) return;
    const a = b.dataset.vm, c = cx();
    if (a === 'mes') { mes = ymAdd(mes, +b.dataset.d); return render(); }
    if (a === 'hoje') { mes = ymNow(); return render(); }
    if (a === 'grp') { const g = b.dataset.g; aberto[g] = !(aberto[g] !== undefined ? aberto[g] : itens(mes).some((x) => x.grupo === g)); return render(); }
    if (a === 'add') return editar(b.dataset.tipo, null, null, b.dataset.g);
    if (a === 'edit') return editar(null, b.dataset.src, b.dataset.id);
    if (a === 'del') return excluir(b.dataset.src, b.dataset.id);
    if (a === 'meta') return editarMeta();
    if (a === 'saldo') return editarSaldo();
    if (a === 'turmas') { S.tab = 0; render(); return window.scrollTo(0, 0); }
    if (a === 'fxog') { const og = b.dataset.og; fxFech[og] = !fxFech[og]; try { localStorage.setItem('cc.fxFech', JSON.stringify(fxFech)); } catch (er) {} return render(); }
    if (a === 'vermes') { S.tab = 6; render(); return window.scrollTo(0, 0); }
    if (a === 'tog') {
      if (b.dataset.src === 'mov') { const x = c.mov.find((m) => m.id === b.dataset.id); if (x) x.pago = !x.pago; }
      else { const k = b.dataset.id + '|' + mes; c.recSt[k] = Object.assign({}, c.recSt[k] || {}); c.recSt[k].pago = !c.recSt[k].pago; }
      return salvar();
    }
  });

  /* ===== revisão 1.2.28 (item 1): turma do Financeiro ligada ao pedido das Demandas =====
     t.pedido / p.pedido = id do pedido. A colação vem do pedido (um lugar só). Os pedidos são lidos do arquivo de dados. */
  let pedidos = new Map();
  const normT = (t) => String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  async function lerPedidos() {
    try { const d = await window.api.load(); const cs = (d && d.cards) || {}; pedidos = new Map(Object.entries(cs).map(([id, c]) => [id, c])); } catch (er) {}
    return pedidos;
  }
  const colDe = (c) => c && c.colacao ? c.colacao.split('-').reverse().join('/') : '';
  function pedInfo(x) { const c = x && x.pedido ? pedidos.get(x.pedido) : null; if (!c) return ''; const d = colDe(c); return d ? 'Colação ' + d : 'Pedido ligado'; }
  window.__pedidoCampo = (x, idCampo) => {
    const ls = [...pedidos.entries()].sort((a, b) => String(a[1].title || '').localeCompare(String(b[1].title || ''), 'pt-BR'));
    return `<label class="full">Pedido nas Demandas<select id="${idCampo}"><option value="">— não ligado —</option>${ls.map(([id, c]) => `<option value="${esc(id)}"${x.pedido === id ? ' selected' : ''}>${esc(c.title || 'Sem título')}${c.colacao ? ' · colação ' + colDe(c) : ''}</option>`).join('')}</select><small class="note">Ligando a turma ao pedido, a data da colação vem do pedido e aparece aqui no Financeiro.</small></label>`;
  };
  // liga sozinho quando o nome é igual (turma "Curso Período" ou parceiro = título do pedido); só uma vez por turma
  function ligarPedidos() {
    if (!pedidos.size) return false;
    const porNome = new Map(); pedidos.forEach((c, id) => { const k = normT(c.title); if (k && !porNome.has(k)) porNome.set(k, id); });
    let mud = false;
    (S.turmas || []).forEach((t) => { if (t.pedido || t.pedTentou) return; t.pedTentou = 1; const id = porNome.get(normT(t.curso + ' ' + t.per)) || porNome.get(normT(t.curso)); if (id) t.pedido = id; mud = true; });
    (S.parc || []).forEach((p) => { if (p.pedido || p.pedTentou) return; p.pedTentou = 1; const id = porNome.get(normT(p.nome)); if (id) p.pedido = id; mud = true; });
    return mud;
  }
  // sem redesenhar a tela se uma janela estiver aberta (o que estava sendo digitado nela se perderia)
  document.addEventListener('DOMContentLoaded', () => { lerPedidos().then(() => { try { if (ligarPedidos()) save(); } catch (er) {} if (typeof render === 'function' && !document.querySelector('.ov')) render(); }); });

  /* ===== saídas por item da turma (pedido do dono): luxo, simplificado, fotos, vegetal, foto família, acrílico =====
     Cada valor preenchido na janela da turma vira uma saída ligada a ela (auto 'si:<ref>:<item>', categoria = item),
     editável também em Entradas e saídas. O custo da turma é a soma das saídas ligadas (recalcCusto). */
  const ITENS_S = [['luxo', 'Convites luxo'], ['simp', 'Convites simplificado'], ['foto', 'Fotos'], ['veg', 'Vegetal'], ['fam', 'Foto família'], ['acril', 'Acrílico']];
  const qtdItem = (x, k) => k === 'luxo' ? +x.luxo || 0 : k === 'simp' ? +x.simp || 0 : k === 'foto' ? +x.foto || 0 : (+x.qtd || 0) || ((+x.luxo || 0) + (+x.simp || 0));
  window.__saidasCampo = (x, kind) => {
    const ref = x && x.id != null ? kind + ':' + x.id : '', c = cx();
    const val = (k) => { const m = ref && c.mov.find((v) => v.auto === 'si:' + ref + ':' + k); return m ? +m.valor || 0 : 0; };
    const ck = (kind === 't' ? 'ct:' : 'cp:') + (x && x.id), antes = ref ? c.mov.find((v) => v.auto === ck) : null;
    const outras = ref ? ligadas(ref).filter((m) => !/^si:/.test(m.auto || '') && m !== antes).reduce((t, m) => t + (+m.valor || 0), 0) : 0;
    return `<div class="full sitens" data-sioutras="${outras}"><b>Saídas desta turma</b><small class="note">Quanto saiu (valor total) para cada item. Cada valor vira uma saída em <b>Entradas e saídas</b>, ligada a esta turma, e entra no custo.</small>
      <div class="sigrid">${ITENS_S.map(([k, n]) => { const q = qtdItem(x, k), v = val(k); return `<label>${n}${q ? ` <small>· ${q} un.</small>` : ''}<input type="text" id="si-${k}" data-siq="${q}" inputmode="decimal" autocomplete="off" value="${v ? fmtV(v) : ''}" placeholder="R$ 0,00"><small class="siun">${v && q ? BRL(v / q) + ' por unidade' : ''}</small></label>`; }).join('')}${antes ? `<label class="siantes">Custo informado antes <small>(sem detalhe · zere se for detalhar nos itens)</small><input type="text" id="si-antes" inputmode="decimal" autocomplete="off" value="${fmtV(+antes.valor || 0)}"></label>` : ''}</div>
      <div class="sitot">Custo da turma depois de salvar: <b id="si-tot">${BRL(outras + (antes ? +antes.valor || 0 : 0) + ITENS_S.reduce((t, [k]) => t + val(k), 0))}</b>${outras ? ` <small>(inclui ${BRL(outras)} de outras saídas desta turma)</small>` : ''}</div></div>`;
  };
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.id || t.id.indexOf('si-') !== 0) return;
    const box = t.closest('.sitens'); if (!box) return;
    const v = parseV(t.value) || 0, q = +t.dataset.siq || 0, un = t.parentElement.querySelector('.siun'); if (un) un.textContent = v && q ? BRL(v / q) + ' por unidade' : '';
    const tot = (+box.dataset.sioutras || 0) + [...box.querySelectorAll('input[id^="si-"]')].reduce((s2, i) => s2 + (parseV(i.value) || 0), 0);
    const el = box.querySelector('#si-tot'); if (el) el.textContent = BRL(tot);
  });
  window.__saidasSalvar = (kind, x) => {
    if (!x || x.id == null || !document.getElementById('si-luxo')) return;
    const ref = kind + ':' + x.id, c = cx(), nome = kind === 't' ? nomeT(x) : (x.nome || 'Turma de parceiro');
    ITENS_S.forEach(([k, n]) => {
      const el = document.getElementById('si-' + k); if (!el) return;
      const v = parseV(el.value) || 0, chave = 'si:' + ref + ':' + k, m = c.mov.find((y) => y.auto === chave);
      if (m) { if (v > 0) { m.valor = v; m.desc = n + ' · ' + nome; } else c.mov.splice(c.mov.indexOf(m), 1); }
      else if (v > 0) c.mov.push({ id: uid(), tipo: 's', grupo: 'graficas', desc: n + ' · ' + nome, valor: v, dia: new Date().getDate(), mes: ymNow(), pago: false, turmaId: '', para: '', cat: n, ref, auto: chave });
    });
    const ea = document.getElementById('si-antes'), ck = (kind === 't' ? 'ct:' : 'cp:') + x.id, ma = c.mov.find((y) => y.auto === ck);
    if (ea && ma) { const v = parseV(ea.value) || 0; if (v > 0) ma.valor = v; else c.mov.splice(c.mov.indexOf(ma), 1); }
    recalcCusto(ref);
  };

  /* ===== lançar pagamento por voz ou texto, sem custo =====
     O ditado do Windows (Win+H) ou do Mac (Fn duas vezes) escreve a frase; o programa a entende por regras
     ("Ana Karolina pagou 250 hoje", "Rebeca da turma Sistema pagou 1.200,50 dia 2") e pede confirmação antes de gravar:
     soma no Valor pago do formando (ou no recebido da turma de parceiro), anota a data no comentário e cria a entrada. */
  const semAcV = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const PAL_VAZIAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'a', 'o', 'turma', 'pagou', 'pago', 'pagamento', 'reais', 'real', 'hoje', 'ontem', 'dia', 'lista', 'para', 'na', 'no', 'em', 'com', 'mais', 'valor', 'foi', 'fez', 'um', 'uma']);
  const MESES_V = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const isoV = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function entenderFrase(frase) {
    let t = ' ' + semAcV(frase).replace(/[“”"!?]/g, ' ') + ' ';
    // data
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0); let data = new Date(hoje), m;
    if (/\banteontem\b/.test(t)) data.setDate(data.getDate() - 2);
    else if (/\bontem\b/.test(t)) data.setDate(data.getDate() - 1);
    if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) { const a = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : hoje.getFullYear(); data = new Date(a, +m[2] - 1, +m[1]); t = t.replace(m[0], ' '); }
    else if ((m = t.match(/\bdia (\d{1,2})(?: de (\w+))?/))) { const mi = m[2] ? MESES_V.indexOf(m[2]) : -1; data = new Date(hoje.getFullYear(), mi >= 0 ? mi : hoje.getMonth(), +m[1]); if (data > hoje && mi < 0) data.setMonth(data.getMonth() - 1); t = t.replace(m[0], ' '); }
    // valor: "1.200,50", "250", "250 reais", "R$ 250", "2 mil", "2 mil e 500"
    let valor = 0;
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*mil(?:\s*e\s*(\d+(?:,\d{1,2})?))?/))) { valor = parseFloat(m[1].replace(',', '.')) * 1000 + (m[2] ? parseFloat(m[2].replace(',', '.')) : 0); t = t.replace(m[0], ' '); }
    else if ((m = t.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?|\d+\.\d{1,2})(?!\d)/))) { valor = parseFloat(m[1].includes(',') ? m[1].replace(/\./g, '').replace(',', '.') : (/\.\d{3}$/.test(m[1]) ? m[1].replace(/\./g, '') : m[1])); t = t.replace(m[0], ' '); }
    const pal = t.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !PAL_VAZIAS.has(w));
    // turma citada (melhora a busca do formando)
    const nota = (txt) => { const ws = semAcV(txt).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !PAL_VAZIAS.has(w)); return ws.filter((w) => pal.includes(w)).length; };
    const turmas = (S.turmas || []).map((T) => ({ T, n: nota(nomeT(T) + ' ' + (T.lista || '')) })).sort((a, b) => b.n - a.n);
    const turmaDita = turmas.length && turmas[0].n > 0 && (turmas.length < 2 || turmas[0].n > turmas[1].n) ? turmas[0].T : null;
    // candidatos: formandos (todas as turmas ou a citada) e turmas de parceiro
    const cands = [];
    (S.turmas || []).forEach((T) => (T.alunos || []).forEach((a) => { if (!String(a.nome || '').trim()) return; const n = nota(a.nome); if (n) cands.push({ k: 'a', T, a, n: n + (turmaDita && turmaDita.id === T.id ? 0.5 : 0), nome: String(a.nome).trim() }); }));
    (S.parc || []).forEach((p) => { const n = nota(p.nome || ''); if (n) cands.push({ k: 'p', p, n, nome: String(p.nome || '').trim() }); });
    cands.sort((x, y) => y.n - x.n);
    return { valor: Math.round(valor * 100) / 100, data: isoV(data), cands: cands.slice(0, 8), turmaDita };
  }
  function janelaVoz() {
    dialog(`<h2>🎤 Lançar pagamento</h2><div class="sub">Fale ou escreva. No Windows, aperte <b>Win + H</b> para ligar o ditado (no Mac, aperte <b>Fn</b> duas vezes).
        Para lançar <b>vários de uma vez</b>, cole um pagamento por linha (ex.: <i>Bruna Laranjeira 480 12/12/2026</i>).</div>
      <textarea id="voz-t" rows="3" placeholder="Ex.: Ana Karolina pagou 250 hoje · Rebeca da turma Sistema pagou 124,69 ontem · Heder pagou 300 dia 2"></textarea>
      <div class="vozbtns"><button class="btn" data-vz="ok">Entender</button></div>
      <div id="voz-r"></div>
      <div class="acts"><button class="btn ghost" data-x>Fechar</button></div>`, (e) => {
      const b = e.target.closest('[data-vz]'); if (!b) return;
      if (b.dataset.vz === 'ok') return mostrar();
      if (b.dataset.vz === 'grava') return gravar();
      if (b.dataset.vz === 'gravatodos') return gravarTodos();
    });
    const caixa = ov && ov.querySelector('#voz-t'); if (caixa) { setTimeout(() => caixa.focus(), 40); caixa.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); mostrar(); } }); }
    let achado = null, varios = null;
    function mostrar() {
      const linhas = String((ov.querySelector('#voz-t') || {}).value || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (linhas.length > 1) return mostrarVarios(linhas);
      varios = null;
      const r = entenderFrase((ov.querySelector('#voz-t') || {}).value || ''), box = ov.querySelector('#voz-r'); achado = r;
      const opt = (c, i) => `<option value="${i}">${esc(c.nome)} · ${c.k === 'a' ? esc(nomeT(c.T)) + (c.T.lista ? ' (' + esc(c.T.lista) + ')' : '') : 'turma de parceiro'}</option>`;
      box.innerHTML = `<div class="vozres">${r.cands.length ? '' : '<p class="err">Não achei o formando. Escreva o nome como está na lista (ex.: "Ana Karolina pagou 250").</p>'}
        <label>Quem pagou<select id="voz-q">${r.cands.map(opt).join('')}</select></label>
        <div class="vozg"><label>Valor (R$)<input id="voz-v" inputmode="decimal" value="${r.valor ? fmtV(r.valor) : ''}"></label><label>Data do pagamento<input id="voz-d" type="date" value="${r.data}"></label></div>
        <p class="note" id="voz-info"></p>
        <div class="vozbtns"><button class="btn" data-vz="grava"${r.cands.length ? '' : ' disabled'}>Confirmar e registrar</button></div></div>`;
      const info = () => { const c = r.cands[+(ov.querySelector('#voz-q') || {}).value]; const el = ov.querySelector('#voz-info'); if (!c || !el) return;
        if (c.k === 'a') { const l = lcalc(c.T, c.a); el.innerHTML = `Já pago: <b>${BRL(l.pago)}</b> de ${BRL(l.vf)} · falta ${BRL(Math.max(0, l.rest))}`; } else el.innerHTML = `Já recebido: <b>${BRL(+c.p.rec || 0)}</b> de ${BRL(+c.p.total || 0)}`; };
      const sel = ov.querySelector('#voz-q'); if (sel) sel.addEventListener('change', info); info();
    }
    // várias linhas: uma prévia com quem pagou, valor e data de cada uma; "Registrar todos" grava de uma vez
    const jaLancado = (c, v, d) => { if (!c || c.k !== 'a' || !d) return false; const [, am, ad] = d.split('-'), fmt = v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return String((c.a.cm && c.a.cm.pago) || '').split('\n').some((l) => l.trim() === ad + '/' + am + ' - ' + fmt); };
    function mostrarVarios(linhas) {
      varios = linhas.map((l) => ({ l, r: entenderFrase(l) }));
      const opt = (c, i) => `<option value="${i}">${esc(c.nome)} · ${c.k === 'a' ? esc(nomeT(c.T)) : 'parceiro'}</option>`;
      ov.querySelector('#voz-r').innerHTML = `<div class="vozres vozlote"><table><thead><tr><th>Linha colada</th><th>Quem pagou</th><th class="n">Valor (R$)</th><th>Data</th><th></th></tr></thead><tbody>${varios.map(({ l, r }, i) => {
        const dup = r.cands.length && jaLancado(r.cands[0], r.valor, r.data);
        return `<tr data-vl="${i}"><td class="vl">${esc(l)}</td><td><select data-vq>${r.cands.map(opt).join('')}<option value="-1"${r.cands.length && !dup ? '' : ' selected'}>— não lançar —</option></select></td>
          <td><input data-vv inputmode="decimal" value="${r.valor ? fmtV(r.valor) : ''}"></td><td><input data-vd type="date" value="${r.data}"></td>
          <td>${!r.cands.length ? '<span class="cltag nv">não achei</span>' : dup ? '<span class="cltag at" title="Já existe um pagamento com esse valor e data na observação do formando">já lançado?</span>' : ''}</td></tr>`; }).join('')}</tbody></table>
        <p class="note">Confira quem pagou em cada linha. Linhas em "— não lançar —" ficam de fora.</p>
        <div class="vozbtns"><button class="btn" data-vz="gravatodos">Registrar todos</button></div></div>`;
    }
    function gravarTodos() {
      if (!varios) return; let n = 0, tot = 0; const faltam = [];
      ov.querySelectorAll('[data-vl]').forEach((tr) => { const it = varios[+tr.dataset.vl], q = +tr.querySelector('[data-vq]').value; if (q < 0) return;
        const c = it.r.cands[q], v = parseV(tr.querySelector('[data-vv]').value), d = tr.querySelector('[data-vd]').value;
        if (!c || !(v > 0) || !d) { faltam.push(it.l); return; } registrar(c, v, d); n++; tot += v; });
      save(); render();
      ov.querySelector('#voz-r').innerHTML = `<p class="vozok">✓ ${n} pagamento(s) registrado(s), total de <b>${BRL(r2(tot))}</b>.</p>${faltam.length ? `<p class="err">Sem valor ou data (não lançados): ${faltam.map(esc).join(' · ')}</p>` : ''}`;
      varios = null; const t = ov.querySelector('#voz-t'); if (t) t.value = '';
    }
    function gravar() {
      const c = achado && achado.cands[+(ov.querySelector('#voz-q') || {}).value]; const v = parseV((ov.querySelector('#voz-v') || {}).value), d = (ov.querySelector('#voz-d') || {}).value;
      if (!c) return; if (!(v > 0)) { alert('Informe o valor.'); return; } if (!d) { alert('Informe a data.'); return; }
      const dm = registrar(c, v, d);
      save(); render();
      ov.querySelector('#voz-r').innerHTML = `<p class="vozok">✓ Registrado: <b>${BRL(v)}</b> de <b>${esc(c.nome)}</b> em ${dm}.</p>`;
      const t = ov.querySelector('#voz-t'); if (t) { t.value = ''; t.focus(); }
    }
    function registrar(c, v, d) {
      const [ay, am, ad] = d.split('-').map(Number), mesD = ay + '-' + String(am).padStart(2, '0'), dm = String(ad).padStart(2, '0') + '/' + String(am).padStart(2, '0'), cxx = cx();
      const fmt = v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      let chave, grupo, desc;
      if (c.k === 'a') {
        c.a.pago = r2((+c.a.pago || 0) + v);
        c.a.cm = c.a.cm || {}; c.a.cm.pago = ((c.a.cm.pago ? c.a.cm.pago + '\n' : '') + dm + ' - ' + fmt).trim();
        if (typeof syncT === 'function') syncT(c.T);
        chave = 'al:' + c.T.id + ':' + c.a.id; grupo = 'turmas'; desc = c.nome + ' · ' + nomeT(c.T);
      } else {
        c.p.rec = r2((+c.p.rec || 0) + v);
        chave = 'pc:' + c.p.id; grupo = 'parceiros'; desc = c.nome + ' · ' + String(c.p.parceiro || 'parceiro').trim();
      }
      // entrada na data do pagamento (a mesma chave das entradas automáticas: não duplica)
      const ja = cxx.mov.find((x) => x.auto === chave && x.mes === mesD && x.dia === ad);
      if (ja) ja.valor = r2((+ja.valor || 0) + v);
      else cxx.mov.push({ id: uid(), tipo: 'e', grupo, desc, valor: v, dia: ad, mes: mesD, pago: true, turmaId: c.k === 'a' ? c.T.id : '', cat: c.k === 'a' ? 'Turma' : 'Parceiro', auto: chave });
      if (foto) foto = tirar();   // já lançado aqui: a comparação automática não lança de novo
      return dm;
    }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-voz]'); if (b) { e.stopPropagation(); janelaVoz(); } }, true);

  /* ===== janela da turma de parceiro, simplificada =====
     Os mesmos campos (os ids não mudam, o Salvar do Financeiro continua igual), organizados em blocos:
     Turma · Convites · Valores (com "registrar pagamento" com data) · Custos · Mais opções (recolhido). */
  let pgPend = [];   // pagamentos registrados na janela aberta, gravados ao Salvar
  let parcLista = [], parcListaMudou = false;   // lista de formandos da turma de parceiro aberta
  function arrumarParc(dlg) {
    if (!dlg || dlg.dataset.arr) return; dlg.dataset.arr = '1'; pgPend = [];
    const fg = dlg.querySelector('.fg'); if (!fg) return;
    const lab = (id) => { const e = dlg.querySelector('#' + id); return e ? e.closest('label') : null; };
    const sec = (titulo, cls) => { const d = document.createElement('div'); d.className = 'psec ' + (cls || ''); d.innerHTML = `<div class="psech">${titulo}</div><div class="psecg"></div>`; return d; };
    const pon = (box, els) => els.filter(Boolean).forEach((e) => box.querySelector('.psecg').appendChild(e));
    const ren = (id, t) => { const l = lab(id); if (l && l.firstChild && l.firstChild.nodeType === 3) l.firstChild.textContent = t; };
    ren('p-nome', 'Nome da turma'); ren('p-data', 'Data do fechamento'); ren('p-qtd', 'Quantidade total (se não usar luxo + simplificado)');
    ren('p-total', 'Valor total do contrato (R$)'); ren('p-rec', 'Total já recebido (R$)'); ren('p-ano', 'Ano'); ren('p-mes', 'Mês');
    const calc = dlg.querySelector('[data-act="calcparc"]'), calcBox = calc ? calc.parentElement : null;
    const s1 = sec('1 · Turma'), s2 = sec('2 · Convites'), s3 = sec('3 · Valores e pagamentos', 'pval'), s4 = sec('4 · Custos'), s5 = document.createElement('details');
    s5.className = 'psec pmais'; s5.innerHTML = '<summary>Mais opções <small>valor unitário, entrada combinada</small></summary><div class="psecg"></div>';
    pon(s1, [lab('p-nome'), lab('p-parc'), lab('p-data'), lab('p-ano'), lab('p-mes'), lab('p-ped')]);
    pon(s2, [lab('p-modelo'), lab('p-form'), lab('p-luxo'), lab('p-simp'), lab('p-foto'), lab('p-qtd'), calcBox]);
    // lista de formandos da turma de parceiro (colada), guardada em p.listaQ; os totais vão para os campos acima
    const pl = document.createElement('div'); pl.className = 'plista'; s2.querySelector('.psecg').appendChild(pl);
    const pAtual = (S.parc || []).find((x) => modal && x.id === modal.id); parcLista = pAtual && Array.isArray(pAtual.listaQ) ? pAtual.listaQ.map((r) => Object.assign({}, r)) : []; parcListaMudou = false;
    const pintaLista = () => { const n = parcLista.length;
      pl.innerHTML = `<div class="plh"><b>Lista de formandos</b><small>${n ? n + ' formando(s)' + (parcListaMudou ? ' · grava ao Salvar' : '') : 'nenhuma lista ainda'}</small><span class="sp"></span>${n ? '<button type="button" class="btn ghost sm" data-pl="pdf">📄 Quantidades (PDF)</button>' : ''}<button type="button" class="btn sm" data-pl="colar">📋 Colar lista</button></div>
        ${n ? `<details class="pld"><summary>Ver a lista</summary><table><thead><tr><th>Formando</th>${QCAMPOS.filter(([k]) => parcLista.some((r) => +r[k] > 0)).map(([, t]) => `<th class="n">${t}</th>`).join('')}<th></th></tr></thead><tbody>${parcLista.map((r, i) => `<tr><td>${esc(r.nome)}</td>${QCAMPOS.filter(([k]) => parcLista.some((x) => +x[k] > 0)).map(([k]) => `<td class="n">${+r[k] || ''}</td>`).join('')}<td><button type="button" class="kprx" data-pl="del" data-i="${i}" title="Tirar da lista">✕</button></td></tr>`).join('')}</tbody></table></details>` : ''}`; };
    const totaisLista = () => { const set = (id, v) => { const e = dlg.querySelector('#' + id); if (e) e.value = v ? fmtV(v).replace(/,00$/, '') : ''; };
      set('p-form', parcLista.length); ['luxo', 'simp', 'foto'].forEach((k) => set('p-' + k, parcLista.reduce((t, r) => t + (+r[k] || 0), 0))); };
    pl.addEventListener('click', (e) => { const b = e.target.closest('[data-pl]'); if (!b) return; e.stopPropagation();
      if (b.dataset.pl === 'del') { parcLista.splice(+b.dataset.i, 1); parcListaMudou = true; totaisLista(); return pintaLista(); }
      if (b.dataset.pl === 'pdf') return pdfQtdLista((dlg.querySelector('#p-nome') || {}).value || 'Turma de parceiro', (dlg.querySelector('#p-parc') || {}).value || '', parcLista, b);
      colarNaParc(() => { parcListaMudou = true; totaisLista(); pintaLista(); }); });
    pintaLista();
    pon(s3, [lab('p-total'), lab('p-rec')]);
    const res = document.createElement('div'); res.className = 'pres'; s3.querySelector('.psecg').appendChild(res);
    const pg = document.createElement('div'); pg.className = 'ppg';
    const hoje = new Date(), iso = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
    pg.innerHTML = `<b>Registrar pagamento</b><div class="ppgr"><input id="pg-v" inputmode="decimal" placeholder="Valor (R$)"><input id="pg-d" type="date" value="${iso}"><button type="button" class="btn sm" id="pg-add">Somar ao recebido</button></div><div class="ppgl" id="pg-l"></div>`;
    s3.querySelector('.psecg').appendChild(pg);
    pon(s4, [lab('p-custo'), dlg.querySelector('.sitens')]);
    pon(s5, [lab('p-unit'), lab('p-ent'), lab('p-entv')]);
    [s1, s2, s3, s4, s5].forEach((x) => fg.appendChild(x));
    [...fg.children].forEach((ch) => { if (!ch.classList.contains('psec')) s5.querySelector('.psecg').appendChild(ch); });
    fg.classList.add('pfg');
    const nota = dlg.querySelector('.fg + p.note'); if (nota) nota.classList.add('pnota');
    // histórico de pagamentos já registrados
    const p = (S.parc || []).find((x) => modal && x.id === modal.id), hist = (p && p.pgts) || [];
    const vv = (id) => parseV((dlg.querySelector('#' + id) || {}).value) || 0;
    const pinta = () => {
      const tot = vv('p-total'), rec = vv('p-rec'), falta = Math.max(0, tot - rec), pc = tot ? Math.min(100, rec / tot * 100) : 0;
      res.innerHTML = tot ? `<div class="presb"><i style="width:${pc}%"></i></div><span>Recebido <b>${BRL(rec)}</b> · falta <b class="${falta > 0.005 ? 'o' : 'g'}">${BRL(falta)}</b> · ${Math.round(pc)}%</span>` : '<span class="note">Preencha o valor total para ver quanto falta.</span>';
      const l = dlg.querySelector('#pg-l');
      if (l) l.innerHTML = hist.concat(pgPend.map((x) => Object.assign({ novo: 1 }, x))).slice(-8).map((x) => `<span class="${x.novo ? 'novo' : ''}">${x.d.split('-').reverse().slice(0, 2).join('/')} · ${BRL(x.v)}${x.novo ? ' (ao salvar)' : ''}</span>`).join('') || '<span class="note">Nenhum pagamento registrado por aqui ainda.</span>';
    };
    dlg.addEventListener('input', (e) => { if (e.target.id === 'p-total' || e.target.id === 'p-rec') pinta(); });
    dlg.querySelector('#pg-add').addEventListener('click', () => {
      const v = vv('pg-v'), d = (dlg.querySelector('#pg-d') || {}).value; if (!(v > 0) || !d) { const i = dlg.querySelector('#pg-v'); if (i) i.focus(); return; }
      const r = dlg.querySelector('#p-rec'); r.value = fmtV(r2(vv('p-rec') + v)); pgPend.push({ v, d }); dlg.querySelector('#pg-v').value = ''; pinta();
    });
    pinta();
  }
  new MutationObserver(() => { const d = document.querySelector('.ov .dlg.pt'); if (d) arrumarParc(d); }).observe(document.body, { childList: true, subtree: true });
  // ao Salvar: cada pagamento vira entrada no dia dele (e não de novo pela comparação automática)
  window.__pgtoSalvar = (p) => {
    if (p && parcListaMudou) { p.listaQ = parcLista.map((r) => ({ nome: r.nome, luxo: +r.luxo || 0, simp: +r.simp || 0, foto: +r.foto || 0, qv: +r.qv || 0, qf: +r.qf || 0 })); parcListaMudou = false; }
    if (!p || !pgPend.length) return;
    const c = cx(), chave = 'pc:' + p.id, desc = (p.nome || 'Turma de parceiro') + ' · ' + String(p.parceiro || 'parceiro').trim();
    p.pgts = (p.pgts || []).concat(pgPend.map((x) => ({ v: x.v, d: x.d })));
    pgPend.forEach((x) => { const [y, m, d] = x.d.split('-').map(Number), mes = y + '-' + String(m).padStart(2, '0');
      const ja = c.mov.find((e) => e.auto === chave && e.mes === mes && e.dia === d);
      if (ja) ja.valor = r2((+ja.valor || 0) + x.v); else c.mov.push({ id: uid(), tipo: 'e', grupo: 'parceiros', desc, valor: x.v, dia: d, mes, pago: true, turmaId: '', cat: 'Parceiro', auto: chave }); });
    pgPend = [];
    if (foto) foto = tirar();
  };

  /* ===== colar lista de formandos com quantidades ("Ana 10 luxos e 10 simples") na turma aberta =====
     Entende luxo, simples/simplificado, foto, vegetal e foto família; nome numa linha e quantidades na de baixo também.
     Mostra a prévia: quem já está na turma só tem as quantidades atualizadas, quem não está é acrescentado. */
  const QCAMPOS = [['luxo', 'Luxo'], ['simp', 'Simples'], ['foto', 'Foto'], ['qv', 'Vegetal'], ['qf', 'Foto família']];
  function lerListaQtd(txt) {
    const sa = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let ls = String(txt || '').split(/\r?\n/).map((l) => l.replace(/^\s*[-•*\d]+[.)]\s+/, '').trim()).filter(Boolean);
    // nome sozinho numa linha e as quantidades na seguinte: junta as duas
    const junt = []; ls.forEach((l) => { if (junt.length && /^\d/.test(l) && !/\d/.test(junt[junt.length - 1])) junt[junt.length - 1] += ' ' + l; else junt.push(l); });
    return junt.map((l) => {
      const m = l.match(/\d/); const nome = (m ? l.slice(0, m.index) : l).replace(/[\s,;:–-]+$/, '').trim(); const resto = m ? sa(l.slice(m.index)) : '';
      const q = { luxo: 0, simp: 0, foto: 0, qv: 0, qf: 0 }; let achou = false; const soltos = [];
      const re = /(\d+)\s*(?:de\s+)?(fotos?\s*(?:de\s*)?familia|familia|vegeta(?:l|is)|luxos?|simples|simplificados?|simp|fotos?)?/g; let x;
      while ((x = re.exec(resto))) { const n = +x[1], k = x[2] || ''; if (!k) { soltos.push(n); continue; } achou = true;
        if (/familia/.test(k)) q.qf += n; else if (/vegeta/.test(k)) q.qv += n; else if (/^lux/.test(k)) q.luxo += n; else if (/^simp/.test(k)) q.simp += n; else if (/^foto/.test(k)) q.foto += n; }
      if (!achou && soltos.length) { q.luxo = soltos[0] || 0; q.simp = soltos[1] || 0; }   // "Ana 10 e 10": luxo e simples
      return { nome, q };
    }).filter((r) => r.nome);
  }
  function achaAluno(T, nome) {
    const sa = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(), n = sa(nome);
    const al = T.alunos || [], ex = al.filter((a) => sa(a.nome) === n); if (ex.length === 1) return ex[0];
    const com = al.filter((a) => sa(a.nome).startsWith(n + ' ')); return com.length === 1 ? com[0] : null;
  }
  function janelaColarLista() {
    const T = typeof turmaLista === 'function' ? turmaLista() : null; if (!T) return;
    dialog(`<h2>📋 Colar lista de formandos</h2><div class="sub">${esc(nomeT(T))}${T.lista ? ' · ' + esc(T.lista) : ''}. Um formando por linha, com as quantidades: <i>Ana 10 luxos e 10 simples</i>. Também entende foto, vegetal e foto família.</div>
      <textarea id="cl-t" rows="8" placeholder="Alba 10 luxos e 10 simples&#10;Daniel Lamartine&#10;10 luxos 0 simples&#10;Enzo 4 luxos 0 simples"></textarea>
      <label class="relop" style="margin-top:8px"><input type="checkbox" id="cl-soma"> Somar às quantidades que já estão na lista <small>(desmarcado: substitui)</small></label>
      <div id="cl-prev"></div>
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-cl="ok" disabled>Aplicar na turma</button></div>`, (e) => {
      if (!e.target.closest('[data-cl="ok"]')) return;
      const linhas = lerListaQtd(ov.querySelector('#cl-t').value), soma = ov.querySelector('#cl-soma').checked; if (!linhas.length) return;
      let novos = 0, atual = 0;
      linhas.forEach((r, i) => { let a = achaAluno(T, r.nome);
        if (!a) { a = { id: Date.now() + i, nome: r.nome, rg: '', cpf: '', tel: '', luxo: 0, simp: 0, foto: 0, veg: 0, qv: 0, qf: 0, vf: null, ent: 0, pago: 0, forma: '' }; T.alunos.push(a); novos++; } else atual++;
        QCAMPOS.forEach(([k]) => { if (soma) a[k] = (+a[k] || 0) + r.q[k]; else if (r.q[k] || k === 'luxo' || k === 'simp') a[k] = r.q[k]; }); });
      if (typeof syncT === 'function') syncT(T);
      if (ov) { ov.remove(); ov = null; } save(); render();
      alert(novos + ' formando(s) acrescentado(s) e ' + atual + ' atualizado(s) na turma ' + nomeT(T) + '.');
    });
    const t = ov && ov.querySelector('#cl-t'); if (!t) return; setTimeout(() => t.focus(), 40);
    const prev = () => { const linhas = lerListaQtd(t.value), box = ov.querySelector('#cl-prev'), ok = ov.querySelector('[data-cl="ok"]');
      ok.disabled = !linhas.length;
      if (!linhas.length) { box.innerHTML = ''; return; }
      const tot = {}; QCAMPOS.forEach(([k]) => { tot[k] = linhas.reduce((s2, r) => s2 + r.q[k], 0); });
      const usadas = QCAMPOS.filter(([k]) => tot[k] > 0);
      box.innerHTML = `<div class="clprev"><table><thead><tr><th>Formando</th>${usadas.map(([, n]) => `<th class="n">${n}</th>`).join('')}<th></th></tr></thead><tbody>
        ${linhas.map((r) => { const a = achaAluno(T, r.nome); return `<tr><td>${esc(r.nome)}${a && a.nome.trim() !== r.nome ? ` <small>→ ${esc(a.nome)}</small>` : ''}</td>${usadas.map(([k]) => `<td class="n">${r.q[k] || ''}</td>`).join('')}<td><span class="cltag ${a ? 'at' : 'nv'}">${a ? 'atualiza' : 'novo'}</span></td></tr>`; }).join('')}</tbody>
        <tfoot><tr><td>${linhas.length} formando(s)</td>${usadas.map(([k]) => `<td class="n">${tot[k]}</td>`).join('')}<td></td></tr></tfoot></table></div>`; };
    t.addEventListener('input', prev);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-colarlista]'); if (b) { e.stopPropagation(); janelaColarLista(); } }, true);
  // turma de parceiro: a mesma leitura; quem já está na lista (pelo nome) é atualizado, os outros entram
  function colarNaParc(pronto) {
    const sa = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    const acha = (nome) => { const n = sa(nome), ex = parcLista.filter((r) => sa(r.nome) === n); if (ex.length === 1) return ex[0]; const c = parcLista.filter((r) => sa(r.nome).startsWith(n + ' ')); return c.length === 1 ? c[0] : null; };
    const fundo = document.createElement('div'); fundo.className = 'ov'; fundo.style.zIndex = 80;
    fundo.innerHTML = `<div class="dlg vmdlg"><h2>📋 Colar lista de formandos</h2><div class="sub">Um formando por linha, com as quantidades: <i>Ana 10 luxos e 10 simples</i>. Também entende foto, vegetal e foto família.</div>
      <textarea id="clp-t" rows="8" placeholder="Alba 10 luxos e 10 simples&#10;Enzo 4 luxos 0 simples"></textarea>
      <label class="relop" style="margin-top:8px"><input type="checkbox" id="clp-soma"> Somar às quantidades de quem já está na lista <small>(desmarcado: substitui)</small></label>
      <div id="clp-prev"></div><div class="acts"><button class="btn ghost" data-clp="x">Cancelar</button><button class="btn" data-clp="ok" disabled>Aplicar na lista</button></div></div>`;
    document.body.appendChild(fundo);
    const t = fundo.querySelector('#clp-t'); setTimeout(() => t.focus(), 40);
    t.addEventListener('input', () => { const ls = lerListaQtd(t.value), box = fundo.querySelector('#clp-prev'); fundo.querySelector('[data-clp="ok"]').disabled = !ls.length;
      if (!ls.length) { box.innerHTML = ''; return; } const us = QCAMPOS.filter(([k]) => ls.some((r) => r.q[k] > 0));
      box.innerHTML = `<div class="clprev"><table><thead><tr><th>Formando</th>${us.map(([, n]) => `<th class="n">${n}</th>`).join('')}<th></th></tr></thead><tbody>${ls.map((r) => `<tr><td>${esc(r.nome)}</td>${us.map(([k]) => `<td class="n">${r.q[k] || ''}</td>`).join('')}<td><span class="cltag ${acha(r.nome) ? 'at' : 'nv'}">${acha(r.nome) ? 'atualiza' : 'novo'}</span></td></tr>`).join('')}</tbody>
        <tfoot><tr><td>${ls.length} formando(s)</td>${us.map(([k]) => `<td class="n">${ls.reduce((s2, r) => s2 + r.q[k], 0)}</td>`).join('')}<td></td></tr></tfoot></table></div>`; });
    fundo.addEventListener('click', (e) => { const b = e.target.closest('[data-clp]'); if (e.target === fundo || (b && b.dataset.clp === 'x')) { fundo.remove(); return; } if (!b || b.dataset.clp !== 'ok') return;
      const soma = fundo.querySelector('#clp-soma').checked;
      lerListaQtd(t.value).forEach((r) => { let a = acha(r.nome); if (!a) { a = { nome: r.nome, luxo: 0, simp: 0, foto: 0, qv: 0, qf: 0 }; parcLista.push(a); }
        QCAMPOS.forEach(([k]) => { if (soma) a[k] = (+a[k] || 0) + r.q[k]; else if (r.q[k] || k === 'luxo' || k === 'simp') a[k] = r.q[k]; }); });
      parcLista.sort((x, y) => String(x.nome).localeCompare(String(y.nome), 'pt-BR', { sensitivity: 'base' }));
      fundo.remove(); pronto(); });
  }
  // PDF só com as quantidades de uma lista (turma de parceiro)
  async function pdfQtdLista(nome, parceiro, rows, btn) {
    const cols = QCAMPOS.filter(([k]) => rows.some((r) => +r[k] > 0)), soma = (k) => rows.reduce((t, r) => t + (+r[k] || 0), 0), hoje = new Date().toLocaleDateString('pt-BR');
    const lista = rows.slice().sort((x, y) => String(x.nome).localeCompare(String(y.nome), 'pt-BR', { sensitivity: 'base' }));
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(nome)}</title><style>
      @page{size:A4;margin:14mm 12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11px/1.35 "Segoe UI",Helvetica,Arial,sans-serif;color:#1c2b33;margin:0}
      ${CAB_CSS}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2DB5AE;padding-bottom:10px;margin-bottom:14px}
      .marca{font-size:18px;font-weight:800;color:#147a74}.marca small{display:block;font-size:10px;font-weight:600;color:#6b7f88;letter-spacing:1.4px;text-transform:uppercase}.tt{text-align:right}.tt b{display:block;font-size:16px}.tt span{color:#6b7f88}
      .res{display:grid;grid-template-columns:repeat(${Math.min(6, cols.length + 1)},1fr);gap:8px;margin-bottom:14px}.res div{border:1px solid #dbe5e7;border-radius:8px;padding:8px 10px}.res small{display:block;color:#6b7f88;font-size:9.5px;text-transform:uppercase;letter-spacing:.8px}.res b{font-size:14px}
      table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{page-break-inside:avoid}th{background:#eef4f5;color:#40565f;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;text-align:left;padding:6px;border-bottom:2px solid #c9d8db}
      td{padding:5px 6px;border-bottom:1px solid #e3eaec}td.i{color:#8a9aa2;width:24px}.c{text-align:center}tfoot td{font-weight:700;background:#eef4f5;border-top:2px solid #c9d8db}.rod{margin-top:14px;color:#8a9aa2;font-size:9.5px;display:flex;justify-content:space-between}
    </style></head><body>${cabHtml()}<div class="top"><div class="marca">${S.pdfCab ? '<small>Quantidades da turma</small>' : 'Cristiano Convites<small>Quantidades da turma</small>'}</div><div class="tt"><b>${esc(nome)}</b><span>${parceiro ? esc(parceiro) + ' · ' : ''}emitido em ${hoje}</span></div></div>
      <div class="res"><div><small>Formandos</small><b>${lista.length}</b></div>${cols.map(([k, t]) => `<div><small>${t}</small><b>${soma(k)}</b></div>`).join('')}</div>
      <table><thead><tr><th>#</th><th>Formando</th>${cols.map(([, t]) => `<th class="c">${t}</th>`).join('')}</tr></thead><tbody>${lista.map((r, i) => `<tr><td class="i">${i + 1}</td><td>${esc(r.nome)}</td>${cols.map(([k]) => `<td class="c">${+r[k] || ''}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>Total</td>${cols.map(([k]) => `<td class="c">${soma(k)}</td>`).join('')}</tr></tfoot></table>
      <div class="rod"><span>Cristiano Convites</span><span>${esc(nome)} · ${hoje}</span></div></body></html>`;
    const txt = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Gerando…'; }
    try { const r = await window.api.gerarPdf(html, 'Quantidades ' + String(nome).replace(/[\\/:*?"<>|]+/g, '-') + ' ' + hoje.replace(/\//g, '-') + '.pdf', 'Salvar quantidades em PDF'); if (r && !r.ok && !r.canceled) alert(r.error || 'Não foi possível gerar o PDF.'); }
    finally { if (btn) { btn.disabled = false; btn.textContent = txt; } }
  }

  /* ===== aba Financeiro (resultado das turmas e parceiros), no mesmo estilo da Visão do mês ===== */
  /* parceiro padrão: na Cristiano Convites, as turmas de parceiro vêm do cerimonial OLIMPO */
  function parceiroPadrao() {
    if (S.__parcPadrao || !(S.parc || []).length) return;   // sem parceiros ainda (ex.: computador novo): não grava nada
    (S.parc || []).forEach((p) => { if (!String(p.parceiro || '').trim()) p.parceiro = 'OLIMPO'; });
    S.__parcPadrao = 1; save();
  }
  /* ===== aba Financeiro: resultado separado entre turmas diretas e turmas de parceiro ===== */
  let fxFech = {}; try { fxFech = JSON.parse(localStorage.getItem('cc.fxFech') || '{}') || {}; } catch (er) {}
  let v3xLinhas = [];
  window.v3x = function v3x() {
    parceiroPadrao();
    const t = tot();
    const linhas = []
      .concat((S.turmas || []).map((x) => ({ k: 't', og: 'direta', id: x.id, nome: x.curso + ' ' + x.per, sub: [x.lista, pedInfo(x)].filter(Boolean).join(' · '), ano: yT(x), total: x.total, rec: x.rec, custo: +x.custo || 0 })))
      .concat((S.parc || []).map((x) => ({ k: 'p', og: 'p:' + String(x.parceiro || 'Parceiro').trim().toUpperCase(), id: x.id, nome: x.nome, sub: ['Fechamento ' + (x.data || '—'), pedInfo(x)].filter(Boolean).join(' · '), ano: yP(x), total: x.total, rec: x.rec, custo: +x.custo || 0 })));
    v3xLinhas = linhas;
    const origens = ['direta'].concat([...new Set(linhas.filter((l) => l.k === 'p').map((l) => l.og))].sort());
    const nomeOg = (og) => og === 'direta' ? 'Turmas diretas' : 'Parceiro ' + og.slice(2);
    const subOg = (og) => og === 'direta' ? 'fechadas pela Cristiano Convites' : 'turmas vindas do cerimonial';
    const corOg = (og) => og === 'direta' ? 'var(--teal)' : 'var(--p)';
    const resumoOg = (ls) => { const f = ls.reduce((s, l) => s + l.total, 0), r = ls.reduce((s, l) => s + l.rec, 0), c = ls.reduce((s, l) => s + l.custo, 0); return { n: ls.length, f, r, a: f - r, c, l: f - c, m: f ? (f - c) / f : 0, pr: f ? r / f : 0 }; };
    const G = linhas.length ? resumoOg(linhas) : resumoOg([]);
    const porOg = origens.map((og) => [og, resumoOg(linhas.filter((l) => l.og === og))]);

    const ogCard = ([og, x]) => `<div class="vmc fxog" style="--oc:${corOg(og)}"><div class="vmcl"><span class="fxdot"></span>${esc(nomeOg(og))}<small>${x.n} turma(s) · ${subOg(og)}</small></div>
      <div class="fxogk"><div><small>Fechado</small><b class="vx" data-vx="f|${og}">${BRL(x.f)}</b></div><div><small>Recebido</small><b class="g vx" data-vx="r|${og}">${BRL(x.r)}</b></div><div><small>A receber</small><b class="o vx" data-vx="a|${og}">${BRL(x.a)}</b></div>
       <div><small>Custo</small><b class="r vx" data-vx="c|${og}">${BRL(x.c)}</b></div><div><small>Lucro previsto</small><b class="${x.l >= 0 ? 'g' : 'r'} vx" data-vx="l|${og}">${BRL(x.l)}</b></div><div><small>Margem</small><b class="vx" data-vx="m|${og}">${x.c ? PCT(x.m) : '—'}</b></div></div>
      <div class="vmmeta" style="margin-top:12px"><span>${PCT(x.pr)} recebido</span><span>${G.f ? PCT(x.f / G.f) + ' do total fechado' : ''}</span></div><div class="vmbar"><i style="width:${Math.min(100, x.pr * 100)}%;background:${corOg(og)}"></i></div></div>`;

    const maxT = Math.max(1, ...linhas.map((l) => l.total));
    const barra = (l) => `<button class="fxbar" data-act="${l.k === 't' ? 'lista' : 'parc'}" data-id="${l.id}" title="${esc(l.nome)}: recebido ${BRL(l.rec)} de ${BRL(l.total)}">
        <span class="fxn"><b>${esc(l.nome)}</b><small>${l.ano}${l.sub ? ' · ' + esc(l.sub) : ''}</small></span>
        <span class="fxtrack"><span class="fxfill" style="width:${l.total / maxT * 100}%"><i style="width:${l.total ? l.rec / l.total * 100 : 0}%"></i></span></span>
        <span class="fxv"><b class="o">${BRL(l.total - l.rec)}</b><small>de ${BRL(l.total)}</small></span></button>`;
    const barras = porOg.map(([og, x]) => { const ls = linhas.filter((l) => l.og === og && l.total > 0).sort((a, b) => (b.total - b.rec) - (a.total - a.rec));   // barras só de quem já tem valor
      const fe = !!fxFech['b:' + og];
      return ls.length ? `<button type="button" class="fxsec${fe ? ' fech' : ''}" style="--oc:${corOg(og)}" data-vm="fxog" data-og="b:${esc(og)}" title="${fe ? 'Expandir' : 'Retrair'}"><span class="fxar">${fe ? '▸' : '▾'}</span><span class="fxdot"></span>${esc(nomeOg(og))}<small>${fe ? ls.length + ' turma(s) · ' : ''}a receber ${BRL(x.a)}</small></button>` + (fe ? '' : ls.map(barra).join('')) : ''; }).join('');

    const linhaT = (l) => { const p = l.total ? l.rec / l.total : 0, lu = l.total - l.custo;
      return `<tr><td><b>${esc(l.nome)}</b><small>${esc(l.sub || '')}</small></td><td class="mu">${l.ano}</td>
          <td class="n">${BRL(l.total)}</td><td class="n g">${BRL(l.rec)}</td><td class="n o">${BRL(l.total - l.rec)}</td>
          <td><div class="fxp"><div class="vmbar"><i style="width:${Math.min(100, p * 100)}%;${p >= 0.9999 ? 'background:var(--g)' : ''}"></i></div><span>${PCT(p)}</span></div></td>
          <td class="n">${l.custo ? `<b class="${lu >= 0 ? 'g' : 'r'}">${PCT(dv(lu, l.total))}</b>` : '<span class="mu">sem custo</span>'}</td>
          <td class="n fxacts"><button class="btn ghost sm" data-act="${l.k === 't' ? 'lista' : 'parc'}" data-id="${l.id}" style="margin:0">${l.k === 't' ? 'Abrir lista' : 'Editar'}</button><button class="ib del" data-act="${l.k === 't' ? 'delt' : 'delpc'}" data-id="${l.id}" title="Excluir">Excluir</button></td></tr>`; };
    const tabela = porOg.map(([og, x]) => { const ls = linhas.filter((l) => l.og === og).sort((a, b) => a.ano - b.ano || String(a.nome).localeCompare(String(b.nome), 'pt-BR')); if (!ls.length) return '';
      const fe = !!fxFech[og];
      return `<tr class="fxy${fe ? ' fech' : ''}" style="--oc:${corOg(og)}" data-vm="fxog" data-og="${esc(og)}" title="${fe ? 'Expandir' : 'Retrair'}"><td colspan="8"><span class="fxar">${fe ? '▸' : '▾'}</span><span class="fxdot"></span>${esc(nomeOg(og))}<small>${x.n} turma(s) · fechado ${BRL(x.f)} · recebido ${BRL(x.r)} · a receber ${BRL(x.a)}${x.c ? ' · margem ' + PCT(x.m) : ''}</small></td></tr>` + (fe ? '' : ls.map(linhaT).join('')); }).join('');

    const lanc = S.lanc || [], pend = lanc.filter((l) => !l.pago), pago = lanc.filter((l) => l.pago);
    const desp = (l) => `<div class="vmrow${l.pago ? ' pago' : ''}" style="grid-template-columns:22px minmax(0,1fr) 120px auto"><button class="vmck${l.pago ? ' on' : ''}" data-act="tog" data-id="${l.id}" title="${l.pago ? 'Voltar para a pagar' : 'Marcar como paga'}"></button><span class="vmd">${esc(l.desc)}</span><span class="vmv s">${BRL(l.valor)}</span><span class="vmact"><button data-act="del" data-id="${l.id}">Excluir</button></span></div>`;
    const dir = (porOg[0] || [])[1] || resumoOg([]), par = porOg.slice(1).reduce((a, [, x]) => ({ f: a.f + x.f, l: a.l + x.l }), { f: 0, l: 0 });
    return `<div class="vm">
    <div class="vmtop"><h2>Turmas e parceiros</h2><span class="note">diretas e de parceiro, tudo o que já foi fechado</span><span class="sp" style="flex:1"></span><button class="btn sm vozbtn" data-voz title="Lançar um pagamento falando ou escrevendo (Win+H liga o ditado do Windows)">🎤 Lançar pagamento</button><button class="btn ghost sm" data-act="parc">+ turma de parceiro</button><button class="btn sm" data-act="addt">+ nova turma</button></div>
    <div class="vmcards">
     <div class="vmc lucro"><div class="vmcl"><span class="vmci">↗</span>Lucro previsto · total</div><b class="${G.l >= 0 ? 'g' : 'r'} vx" data-vx="l|*">${BRL(G.l)}</b>
      <div class="vmmeta"><span>diretas <b class="vx" data-vx="l|direta">${BRL(dir.l)}</b> · parceiro <b class="vx" data-vx="l|par">${BRL(par.l)}</b></span><span>margem ${G.c ? PCT(G.m) : '—'}</span></div><div class="vmbar fxsplit"><i style="width:${G.f ? dir.f / G.f * 100 : 0}%;background:var(--teal)"></i><i style="width:${G.f ? par.f / G.f * 100 : 0}%;background:var(--p)"></i></div></div>
     <div class="vmc"><div class="vmcl"><span class="vmci">⇄</span>Movimento · total</div>
      <div class="vmmv"><span class="vmpi e">↘</span>Recebido<b class="g vx" data-vx="r|*">${BRL(G.r)}</b></div><div class="vmmv"><span class="vmpi" style="background:#3a2c14;color:var(--o)">◷</span>A receber<b class="o vx" data-vx="a|*">${BRL(G.a)}</b></div></div>
     <div class="vmc"><div class="vmcl"><span class="vmci">◎</span>Custo informado · total</div>
      <div class="vmmv"><span class="vmpi" style="background:#13262a;color:var(--teal)">●</span>Diretas<b class="r vx" data-vx="c|direta">${BRL(dir.c)}</b></div><div class="vmmv"><span class="vmpi" style="background:#1d1a33;color:var(--p)">●</span>Parceiro<b class="r vx" data-vx="c|par">${BRL(G.c - dir.c)}</b></div></div>
    </div>
    <div class="fxogs">${porOg.map(ogCard).join('')}</div>
    <div class="vmrow2">
     <div class="vmc"><div class="vmcl">Recebido × a receber por turma <small>maior saldo primeiro · clique para abrir</small><span class="sp"></span><span class="lg"><i class="en"></i>Recebido</span><span class="lg"><i style="background:var(--o)"></i>A receber</span></div>
      <div class="fxbars">${barras || '<p class="note">Nenhuma turma com valor preenchido.</p>'}</div></div>
     <div class="vmc vmgc"><div class="vmcl">Margem geral<span class="sp"></span></div>
      ${gauge(Math.max(0, G.m))}<div class="vmgp"><b>${G.c ? PCT(G.m) : '—'}</b><small>de margem</small></div>
      <div class="fxmg">${porOg.map(([og, x]) => `<div style="--oc:${corOg(og)}"><span class="fxdot"></span>${esc(nomeOg(og))}<b>${x.c ? PCT(x.m) : '—'}</b></div>`).join('')}</div>
      <div class="vmfoot"><span>Fechado no total</span><b>${BRL(G.f)}</b></div></div>
    </div>
    <div class="vmpanel" style="margin-bottom:16px"><div class="vmph"><span class="vmpi e">↘</span><b>Turmas por origem</b><em>${linhas.length}</em><span class="sp"></span></div>
     <div class="fxtw"><table class="fxt"><thead><tr><th>Turma</th><th>Ano</th><th class="n">Fechado</th><th class="n">Recebido</th><th class="n">A receber</th><th>Progresso</th><th class="n">Margem</th><th></th></tr></thead><tbody>${tabela || '<tr><td colspan="8" class="mu" style="padding:16px">Nada fechado ainda.</td></tr>'}</tbody></table></div></div>
    ${lanc.length && !(S.cx && S.cx.lancMig1228) ? `<div class="vmcols">
     <div class="vmpanel"><div class="vmph"><span class="vmpi s">↗</span><b>Despesas a pagar</b><em>${pend.length}</em><span class="sp"></span><b class="r">${BRL(t.pend)}</b></div>
      ${pend.map(desp).join('') || '<div class="vmempty">Nenhuma despesa pendente.</div>'}</div>
     <div class="vmpanel"><div class="vmph"><span class="vmpi e">✓</span><b>Despesas pagas</b><em>${pago.length}</em><span class="sp"></span><b>${BRL(t.desp)}</b></div>
      ${pago.map(desp).join('') || '<div class="vmempty">Nenhuma despesa paga.</div>'}</div>
    </div><p class="note">Despesas lançadas na versão antiga. As novas ficam nas saídas da <button class="linkb" data-vm="vermes">Visão do mês</button>.</p>` : ''}
    </div></div>`;
  };
  /* ===== relatório da turma (PDF para a comissão: sem custos, margem nem documentos dos formandos) ===== */
  /* ===== Cabeçalho dos PDFs (imagem do dono: logo + contatos) =====
     Fica nos dados do Financeiro (S.pdfCab), não no código: o repositório é público. Vale para o orçamento e o relatório da turma. */
  function cortarCab(arq) {   // lê a imagem, corta as sobras brancas e reduz para até 2000 px de largura
    return new Promise((ok, erro) => {
      const fr = new FileReader();
      fr.onerror = () => erro(new Error('Não foi possível ler a imagem.'));
      fr.onload = () => { const im = new Image(); im.onerror = () => erro(new Error('Arquivo não é uma imagem.')); im.onload = () => {
        const c0 = document.createElement('canvas'); c0.width = im.width; c0.height = im.height;
        const g0 = c0.getContext('2d'); g0.fillStyle = '#fff'; g0.fillRect(0, 0, im.width, im.height); g0.drawImage(im, 0, 0);
        const px = g0.getImageData(0, 0, im.width, im.height).data, W = im.width, H = im.height;
        let x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (px[i] < 238 || px[i + 1] < 238 || px[i + 2] < 238) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        if (x1 < 0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
        const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.012); x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
        const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, 2000 / w), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(c0, x0, y0, w, h, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.92)); }; im.src = fr.result; };
      fr.readAsDataURL(arq);
    });
  }
  const cabHtml = () => S.pdfCab ? `<div class="cab"><img src="${S.pdfCab}" alt=""></div>` : '';
  const CAB_CSS = '.cab{margin:0 0 8px;padding-bottom:8px;border-bottom:1px solid #e2d6bd}.cab img{display:block;width:100%;max-height:30mm;object-fit:contain;object-position:left center}';
  function cabCampo() {
    return `<div class="opcab"><div class="opcabh"><b>Cabeçalho dos PDFs</b><small>sua logo e contatos no topo do orçamento e do relatório da turma</small></div>
      ${S.pdfCab ? `<img src="${S.pdfCab}" alt="Cabeçalho">` : '<div class="opcabv">Nenhuma imagem: o PDF usa o nome da empresa.</div>'}
      <div class="opcabb"><button type="button" class="btn ghost sm" data-cab="trocar">${S.pdfCab ? 'Trocar imagem' : 'Escolher imagem'}</button>${S.pdfCab ? '<button type="button" class="btn ghost sm" data-cab="tirar">Remover</button>' : ''}</div></div>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cab]'); if (!b) return; e.stopPropagation();
    const box = b.closest('.opcab'), pintar = () => { if (box) box.outerHTML = cabCampo(); };
    if (b.dataset.cab === 'tirar') { if (!confirm('Remover o cabeçalho dos PDFs?')) return; delete S.pdfCab; save(); return pintar(); }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { if (!inp.files[0]) return; try { S.pdfCab = await cortarCab(inp.files[0]); save(); pintar(); } catch (er) { alert(er.message || er); } };
    inp.click();
  }, true);
  // um tom por tamanho de convite (pela posição do modelo na lista): o mesmo tom no comparativo e nas páginas do modelo
  const TONS = [['#2DB5AE', '#0f5e59', '#e9f7f6', '#c6ebe8'], ['#C9962B', '#7a5410', '#fbf3e2', '#efdcb4'], ['#3B82F6', '#1e40af', '#eaf1fe', '#c7d9fb'],
    ['#8B5CF6', '#5b21b6', '#f1ebfe', '#dccdfb'], ['#E11D48', '#9f1239', '#fdecef', '#f8c6d1'], ['#16A34A', '#14532d', '#e8f7ee', '#bfe6cd'],
    ['#EA580C', '#9a3412', '#fdeee4', '#f8cfb3'], ['#64748B', '#334155', '#eef1f5', '#cfd6e0']];
  const tomDe = (mid) => { const i = Math.max(0, ((S.orc && S.orc.models) || []).findIndex((x) => x.id === mid)); const t = TONS[i % TONS.length]; return `--c:${t[0]};--cd:${t[1]};--cl:${t[2]};--cb:${t[3]}`; };

  // opt: { obs: observações dos valores, valores: false = só quantidades, cols: colunas de quantidade escolhidas }
  const COLS_REL = [['luxo', 'Luxo'], ['simp', 'Simples'], ['foto', 'Foto'], ['qv', 'Vegetal'], ['qf', 'Foto família']];
  async function relatorioTurma(btn, opt) {
    opt = typeof opt === 'object' && opt ? opt : { obs: !!opt, valores: true };
    const comObs = opt.valores !== false && opt.obs, soQtd = opt.valores === false;
    const T = typeof turmaLista === 'function' ? turmaLista() : null; if (!T) return;
    const CMN = { vf: 'Valor', ent: 'Entrada', pago: 'Pago' };
    const obs = (a) => comObs && a.cm ? ['vf', 'ent', 'pago'].filter((f) => String(a.cm[f] || '').trim()).map((f) => `<span><b>${CMN[f]}:</b> ${String(a.cm[f]).trim().split(/\n+/).map((t) => esc(t).replace(/(^|[^\d/])(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?![\d/])/g, '$1<b class="dt">$2</b>')).join(' · ')}</span>`).join('') : '';   // datas em negrito
    const SITN = { ok: 'Quitado', w: 'Pendente', x: 'Pago a mais', '': '—' };
    const linhas = (T.alunos || []).filter((a) => String(a.nome || '').trim())
      .sort((x, y) => String(x.nome).trim().localeCompare(String(y.nome).trim(), 'pt-BR', { sensitivity: 'base' })).map((a) => ({ a, c: lcalc(T, a) }));
    let tv = 0, tp = 0, tf = 0, nOk = 0, nW = 0, nX = 0;
    linhas.forEach(({ c }) => { tv += c.vf; tp += c.pago; if (c.rest > 0.005) tf += c.rest; if (c.sit === 'ok') nOk++; else if (c.sit === 'w') nW++; else if (c.sit === 'x') nX++; });
    const q = (n) => (+n || 0) ? String(+n) : '';
    // colunas de quantidade (luxo, simples, foto, vegetal, foto família) entram no relatório se algum formando tiver quantidade, mesmo com as colunas ocultas na tela
    // colunas escolhidas na janela (sem escolha: as que algum formando tem)
    const cols = COLS_REL.filter(([k]) => (opt.cols ? opt.cols.includes(k) : linhas.some(({ a }) => +a[k] > 0)));
    const somaQ = (k) => linhas.reduce((t, { a }) => t + (+a[k] || 0), 0);
    const nc = (soQtd ? 2 : 6) + cols.length;
    const nome = (String(T.curso || '') + ' ' + String(T.per || '')).trim() || 'Turma';
    const hoje = new Date().toLocaleDateString('pt-BR');
    const tr = soQtd ? linhas.map(({ a }, i) => `<tr><td class="i">${i + 1}</td><td class="nm">${esc(a.nome)}</td>${cols.map(([k]) => `<td class="c">${q(a[k])}</td>`).join('')}</tr>`).join('')
      : linhas.map(({ a, c }, i) => `<tr class="${c.sit}"><td class="i">${i + 1}</td><td class="nm">${esc(a.nome)}</td>${cols.map(([k]) => `<td class="c">${q(a[k])}</td>`).join('')}
      <td class="n">${BRL(c.vf)}</td><td class="n">${BRL(c.pago)}</td><td class="n">${c.rest > 0.005 ? BRL(c.rest) : c.rest < -0.005 ? '+ ' + BRL(-c.rest) : '—'}</td><td><span class="st ${c.sit}">${SITN[c.sit] || '—'}</span></td></tr>${obs(a) ? `<tr class="ob ${c.sit}"><td></td><td colspan="${nc - 1}"><div class="obs">${obs(a)}</div></td></tr>` : ''}`).join('');
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(nome)}</title><style>
      @page{size:A4;margin:14mm 12mm}
      *{box-sizing:border-box}body{font:11px/1.35 "Segoe UI",Helvetica,Arial,sans-serif;color:#1c2b33;margin:0}
      .top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2DB5AE;padding-bottom:10px;margin-bottom:14px}
      .marca{font-size:18px;font-weight:800;color:#147a74;letter-spacing:.3px}.marca small{display:block;font-size:10px;font-weight:600;color:#6b7f88;letter-spacing:1.4px;text-transform:uppercase}
      .tt{text-align:right}.tt b{display:block;font-size:16px}.tt span{color:#6b7f88}
      .res{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}.res div{border:1px solid #dbe5e7;border-radius:8px;padding:8px 10px}
      .res small{display:block;color:#6b7f88;font-size:9.5px;text-transform:uppercase;letter-spacing:.8px}.res b{font-size:14px}
      .g{color:#0f8a5f}.o{color:#b45309}.bl{color:#1d4ed8}
      table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{page-break-inside:avoid}
      th{background:#eef4f5;color:#40565f;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;text-align:left;padding:6px;border-bottom:2px solid #c9d8db}
      td{padding:5px 6px;border-bottom:1px solid #e3eaec}td.i{color:#8a9aa2;width:24px}td.c,th.c{text-align:center;white-space:nowrap;padding-left:4px;padding-right:4px}td.n,th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      tr.ok td{background:#c9f2df}tr.x td{background:#d6e6fd}tr.ok td:first-child{box-shadow:inset 4px 0 0 #059669}tr.x td:first-child{box-shadow:inset 4px 0 0 #2563eb}tr.ok td.nm{color:#064e3b;font-weight:600}tr.x td.nm{color:#1e3a8a;font-weight:600}tr.ob.ok .obs{background:#e9faf1;border-left-color:#059669}tr.ob.x .obs{background:#edf3fe;border-left-color:#2563eb}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .st{display:inline-block;padding:1px 8px;border-radius:99px;font-size:9.5px;font-weight:700;border:1px solid}
      .st.ok{color:#047857;background:#d1fae5;border-color:#6ee7b7}.st.w{color:#b45309;background:#ffedd5;border-color:#fdba74}.st.x{color:#1d4ed8;background:#dbeafe;border-color:#93c5fd}
      tfoot td{font-weight:700;background:#eef4f5;border-top:2px solid #c9d8db}
      tr.ob td{padding:0 6px 6px;border-bottom:1px solid #e3eaec}tr:has(+tr.ob) td{border-bottom:0}
      .obs{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:9.5px;color:#5b6f78;background:#f6f9fa;border-left:3px solid #c9d8db;border-radius:4px;padding:4px 8px}
      .obs b{color:#40565f;font-weight:600}.obs b.dt{color:#1c2b33;font-weight:700}
      .aviso{display:flex;gap:10px;align-items:flex-start;background:#fff8e6;border:1px solid #f3d27a;border-radius:8px;padding:9px 12px;margin:0 0 14px;color:#6b4e00;font-size:11px}
      .aviso b{color:#4a3600}.aviso i{font-style:normal;font-size:14px;line-height:1}
      .rod{margin-top:14px;color:#8a9aa2;font-size:9.5px;display:flex;justify-content:space-between}
      ${CAB_CSS}.cab+.top .marca small{font-size:12px;letter-spacing:2px}
    </style></head><body>
      ${cabHtml()}<div class="top"><div class="marca">${S.pdfCab ? `<small>${soQtd ? 'Quantidades da turma' : 'Relatório da turma'}</small>` : `Cristiano Convites<small>${soQtd ? 'Quantidades da turma' : 'Relatório da turma'}</small>`}</div><div class="tt"><b>${esc(nome)}</b><span>${T.lista ? esc(T.lista) + ' · ' : ''}emitido em ${hoje}</span></div></div>
      ${soQtd ? `<div class="res" style="grid-template-columns:repeat(${Math.min(6, cols.length + 1)},1fr)"><div><small>Formandos</small><b>${linhas.length}</b></div>${cols.map(([k, t]) => `<div><small>${t}</small><b>${somaQ(k)}</b></div>`).join('')}</div>`
      : `<div class="res"><div><small>Formandos</small><b>${linhas.length}</b></div><div><small>Valor total</small><b>${BRL(tv)}</b></div><div><small>Recebido</small><b class="g">${BRL(tp)}</b></div><div><small>Falta receber</small><b class="o">${BRL(tf)}</b></div></div>
      <div class="res" style="grid-template-columns:repeat(3,1fr)"><div><small>Quitados</small><b class="g">${nOk}</b></div><div><small>Pendentes</small><b class="o">${nW}</b></div><div><small>Pagaram a mais</small><b class="bl">${nX}</b></div></div>
      <div class="aviso"><i>ⓘ</i><span><b>Fez algum pagamento que ainda não aparece aqui?</b> É só nos enviar o comprovante que fazemos a atualização.</span></div>`}
      <table><thead><tr><th>#</th><th>Formando</th>${cols.map(([, t]) => `<th class="c">${t}</th>`).join('')}${soQtd ? '' : '<th class="n">Valor</th><th class="n">Pago</th><th class="n">Falta</th><th>Situação</th>'}</tr></thead>
      <tbody>${tr || `<tr><td colspan="${nc}">Nenhum formando na lista.</td></tr>`}</tbody>
      <tfoot><tr><td></td><td>Total</td>${cols.map(([k]) => `<td class="c">${somaQ(k) || ''}</td>`).join('')}${soQtd ? '' : `<td class="n">${BRL(tv)}</td><td class="n">${BRL(tp)}</td><td class="n">${BRL(tf)}</td><td></td>`}</tr></tfoot></table>
      <div class="rod"><span>Cristiano Convites</span><span>${esc(nome)} · ${hoje}</span></div>
    </body></html>`;
    const arq = (soQtd ? 'Quantidades ' : 'Relatório ') + nome.replace(/[\\/:*?"<>|]+/g, '-') + ' ' + hoje.replace(/\//g, '-') + '.pdf';
    const txt = btn.textContent; btn.disabled = true; btn.textContent = 'Gerando…';
    try {
      const r = await window.api.gerarPdf(html, arq, 'Salvar relatório da turma em PDF');
      if (r && !r.ok && !r.canceled) alert(r.error || 'Não foi possível gerar o relatório.');
    } finally { btn.disabled = false; btn.textContent = txt; }
  }
  // antes de gerar: escolher se as observações (comentários 💬 dos valores) entram no PDF; a escolha fica lembrada
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-relpdf]'); if (!b) return;
    const T = typeof turmaLista === 'function' ? turmaLista() : null, n = T ? (T.alunos || []).filter((a) => a.cm && ['vf', 'ent', 'pago'].some((f) => String(a.cm[f] || '').trim())).length : 0;
    let lembra = false, ult = {}; try { lembra = localStorage.getItem('cc.relObs') === '1'; ult = JSON.parse(localStorage.getItem('cc.relOpt') || '{}') || {}; } catch (er) {}
    const al = T ? (T.alunos || []) : [], tot = (k) => al.reduce((t, a) => t + (+a[k] || 0), 0);
    const soQ = ult.valores === false;
    dialog(`<h2>Gerar relatório da turma</h2><div class="sub">PDF para enviar à comissão ou para a produção.</div>
      <div class="relmodo"><label><input type="radio" name="rel-modo" value="v"${soQ ? '' : ' checked'}> <span><b>Com valores e pagamentos</b><small>valor, pago, falta e situação de cada formando</small></span></label>
       <label><input type="radio" name="rel-modo" value="q"${soQ ? ' checked' : ''}> <span><b>Só quantidades</b><small>sem nenhum valor em R$: formandos e quantidades</small></span></label></div>
      <div class="relcols"><b>Colunas no relatório</b><div>${COLS_REL.map(([k, t]) => { const n2 = tot(k), marc = ult.cols ? ult.cols.includes(k) && n2 > 0 : n2 > 0; return `<label class="${n2 ? '' : 'vazia'}"><input type="checkbox" data-relcol="${k}"${marc ? ' checked' : ''}> ${t} <small>${n2 || 'nenhum'}</small></label>`; }).join('')}</div></div>
      <label class="relop" id="rel-obs-l"${soQ ? ' style="display:none"' : ''}><input type="checkbox" id="rel-obs"${lembra ? ' checked' : ''}> Mostrar as observações dos valores <small>(${n ? n + ' formando(s) com observação, ex.: "11/11 - 393,75"' : 'nenhuma observação nesta turma'})</small></label>
      ${cabCampo()}
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Gerar PDF</button></div>`, (ev) => {
      if (!ev.target.closest('[data-ok]')) return;
      const com = document.getElementById('rel-obs').checked, valores = (ov.querySelector('[name="rel-modo"]:checked') || {}).value !== 'q';
      const cols = [...ov.querySelectorAll('[data-relcol]')].filter((c) => c.checked).map((c) => c.dataset.relcol);
      if (!valores && !cols.length) { alert('Marque pelo menos uma coluna de quantidade.'); return; }
      try { localStorage.setItem('cc.relObs', com ? '1' : '0'); localStorage.setItem('cc.relOpt', JSON.stringify({ valores, cols })); } catch (er) {}
      if (ov) { ov.remove(); ov = null; } relatorioTurma(b, { obs: com, valores, cols });
    });
    if (ov) ov.addEventListener('change', (e) => { if (e.target.name === 'rel-modo') { const l = ov.querySelector('#rel-obs-l'); if (l) l.style.display = e.target.value === 'q' ? 'none' : ''; } });
    const ok = ov && ov.querySelector('[data-ok]'); if (ok) ok.focus();
  });

  /* ===== Turmas e parceiros: clicar num valor mostra de quais turmas ele vem ===== */
  const VXN = { f: 'Fechado', r: 'Recebido', a: 'A receber', c: 'Custo', l: 'Lucro previsto', m: 'Margem' };
  function detalhar(chave) {
    const [k, og] = chave.split('|');
    const ls = v3xLinhas.filter((l) => og === '*' || (og === 'par' ? l.k === 'p' : l.og === og));
    const val = (l) => k === 'f' ? l.total : k === 'r' ? l.rec : k === 'a' ? l.total - l.rec : k === 'c' ? l.custo : l.total - l.custo;
    const onde = og === '*' ? 'todas as turmas' : og === 'direta' ? 'Turmas diretas' : og === 'par' ? 'turmas de parceiro' : 'Parceiro ' + og.slice(2);
    const rows = ls.map((l) => ({ l, v: val(l) })).filter((x) => k === 'm' || k === 'l' || Math.abs(x.v) > 0.005).sort((a, b) => b.v - a.v);
    const tot = rows.reduce((t, x) => t + x.v, 0), fech = ls.reduce((t, l) => t + l.total, 0), cus = ls.reduce((t, l) => t + l.custo, 0);
    const extra = (x) => k === 'm' ? `<td class="n">${x.l.custo ? PCT(dv(x.l.total - x.l.custo, x.l.total)) : '<span class="mu">sem custo</span>'}</td>` : k === 'r' || k === 'a' ? `<td class="n mu">${PCT(dv(x.l.rec, x.l.total))} recebido</td>` : k === 'l' ? `<td class="n mu">${BRL(x.l.total)} − ${BRL(x.l.custo)}</td>` : '';
    const cab = k === 'm' ? '<th class="n">Lucro</th><th class="n">Margem</th>' : `<th class="n">${VXN[k]}</th>${k === 'r' || k === 'a' ? '<th></th>' : k === 'l' ? '<th class="n">Fechado − custo</th>' : ''}`;
    const conta = k === 'm' ? `Margem = lucro ÷ fechado = ${BRL(fech - cus)} ÷ ${BRL(fech)}` : k === 'l' ? `Lucro previsto = fechado − custo = ${BRL(fech)} − ${BRL(cus)}` : k === 'a' ? 'A receber = fechado − recebido de cada turma' : k === 'r' ? 'Soma do que já foi pago em cada turma (lista de formandos ou valor recebido do parceiro)' : k === 'c' ? 'Custo informado em cada turma' : 'Valor total fechado de cada turma';
    dialog(`<h2>${VXN[k]} · ${esc(onde)}</h2><div class="sub">${conta}</div>
      <div class="vxw"><table class="vxt"><thead><tr><th>Turma</th><th>Origem</th>${cab}</tr></thead><tbody>
      ${rows.map((x) => `<tr data-vxgo="${x.l.k}|${x.l.id}" title="Abrir"><td><b>${esc(x.l.nome)}</b><small>${x.l.ano}${x.l.sub ? ' · ' + esc(x.l.sub) : ''}</small></td><td class="mu">${x.l.og === 'direta' ? 'Direta' : esc(x.l.og.slice(2))}</td>${k === 'm' ? `<td class="n">${BRL(x.v)}</td>` : `<td class="n"><b>${BRL(x.v)}</b></td>`}${extra(x)}</tr>`).join('') || '<tr><td colspan="4" class="mu">Nenhuma turma com valor aqui.</td></tr>'}
      </tbody><tfoot><tr><td colspan="2">Total · ${rows.length} turma(s)</td>${k === 'm' ? `<td class="n">${BRL(tot)}</td><td class="n">${cus ? PCT(dv(fech - cus, fech)) : '—'}</td>` : `<td class="n">${BRL(tot)}</td>${k === 'r' || k === 'a' || k === 'l' ? '<td></td>' : ''}`}</tr></tfoot></table></div>
      <p class="note" style="margin-top:10px">Clique numa turma para abrir.</p><div class="acts"><button class="btn" data-x>Fechar</button></div>`, (e) => {
      const r = e.target.closest('[data-vxgo]'); if (!r) return;
      const [t, id] = r.dataset.vxgo.split('|'); if (ov) { ov.remove(); ov = null; }
      if (t === 't') { lista = +id || id; modal = null; render(); window.scrollTo(0, 0); }
      else { modal = { t: 'parc', id: +id || id, mes: null, ano: null }; render(); }
    });
    const fb = ov && ov.querySelector('[data-x]'); if (fb) fb.focus();   // Esc fecha
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.vm [data-vx]'); if (b) { e.stopPropagation(); detalhar(b.dataset.vx); } }, true);

  /* ===== lista de formandos: painel de valores unitários retrátil (lembra em cada computador) ===== */
  window.__lpFechado = () => { try { return localStorage.getItem('cc.lpFechado') !== '0'; } catch (e) { return true; } };
  window.__lpRes = (T) => {
    const v = (x) => (+x || 0) ? BRL(+x) : null, p = [];
    if (v(T.lu)) p.push('Luxo ' + v(T.lu)); if (v(T.su)) p.push('Simplificado ' + v(T.su)); if (v(T.fu)) p.push('Foto ' + v(T.fu));
    if (+T.pe) p.push('Entrada ' + String(+T.pe).replace('.', ',') + '%');
    const vu = T && T.vu != null && T.vu !== '' ? +T.vu || 0 : +S.vu || 0, ff = T && T.ff != null && T.ff !== '' ? +T.ff || 0 : +S.ff || 0;
    if (vu) p.push('Vegetal ' + BRL(vu)); if (ff) p.push('Foto família ' + BRL(ff));
    return p.length ? p.join(' · ') : 'nenhum valor preenchido';
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lptog]'); if (!b) return;
    const pn = b.closest('.lpanel'); if (!pn) return;
    const f = pn.classList.toggle('lpf');
    try { localStorage.setItem('cc.lpFechado', f ? '1' : '0'); } catch (er) {}
    const T = typeof turmaLista === 'function' ? turmaLista() : null, r = pn.querySelector('.lpres'); if (T && r) r.textContent = window.__lpRes(T);
  });

  /* ===== lançamentos automáticos na Visão do mês =====
     Entradas: pagamento lançado na lista de formandos (Valor pago / Entrada) → "Recebimentos de turmas";
     valor recebido de turma de parceiro → "Convites com parceiros". Ficam no dia em que foram lançados, já marcados como pagos.
     Saída: custo informado de cada turma → "Gráfica e fornecedores", a pagar (marque o círculo quando pagar).
     Vale só para o que for lançado daqui para a frente. Cada lançamento automático guarda a sua origem em "auto". */
  const r2 = (v) => Math.round(v * 100) / 100;
  const quando = (x) => x.mes + '-' + String(x.dia || 0).padStart(2, '0');
  function autoEntrada(chave, grupo, desc, delta) {
    const c = cx(), m = ymNow(), d = new Date().getDate();
    let x = c.mov.find((v) => v.auto === chave && v.mes === m && v.dia === d);
    if (!x && delta < 0) x = c.mov.filter((v) => v.auto === chave).sort((a, b) => quando(b).localeCompare(quando(a)))[0];
    if (x) { x.valor = r2((+x.valor || 0) + delta); x.desc = desc; if (x.valor <= 0.005) c.mov.splice(c.mov.indexOf(x), 1); return; }
    if (delta > 0.005) c.mov.push({ id: uid(), tipo: 'e', grupo, desc, valor: r2(delta), dia: d, mes: m, pago: true, turmaId: '', auto: chave });
  }
  function autoCusto(chave, desc, total) {
    const c = cx(), x = c.mov.find((v) => v.auto === chave), ref = refDaChave(chave);
    if (x) { if (total > 0.005) { x.valor = r2(total); x.desc = desc; x.ref = ref; } else c.mov.splice(c.mov.indexOf(x), 1); return; }
    if (total > 0.005) c.mov.push({ id: uid(), tipo: 's', grupo: 'graficas', desc, valor: r2(total), dia: new Date().getDate(), mes: ymNow(), pago: false, turmaId: '', auto: chave, ref });
  }
  /* saídas ligadas a uma turma (ref 't:id' turma direta, 'p:id' turma de parceiro): o custo da turma é a soma delas.
     O custo digitado na própria turma é a saída automática "Custo · …" (auto 'ct:id' / 'cp:id'), que também conta. */
  const refDaChave = (k) => /^ct:/.test(k) ? 't:' + k.slice(3) : /^cp:/.test(k) ? 'p:' + k.slice(3) : '';
  const objDoRef = (ref) => { const [k, id] = String(ref || '').split(':'); if (!id) return null; return ((k === 't' ? S.turmas : k === 'p' ? S.parc : null) || []).find((x) => String(x.id) === id) || null; };
  const nomeRef = (ref) => { const o = objDoRef(ref); if (!o) return ''; return ref[0] === 't' ? nomeT(o) : (o.nome || 'Turma de parceiro') + ' · ' + String(o.parceiro || 'parceiro').trim(); };
  function ligadas(ref) { const c = cx(); if (!ref) return []; c.mov.forEach((m) => { if (!m.ref && m.auto && refDaChave(m.auto)) m.ref = refDaChave(m.auto); }); return c.mov.filter((m) => m.ref === ref && m.tipo === 's'); }
  function recalcCusto(ref) {
    const o = objDoRef(ref); if (!o) return;
    o.custo = r2(ligadas(ref).reduce((t, m) => t + (+m.valor || 0), 0)) || 0;
    if (foto) foto = tirar();   // não é custo digitado à mão: não mexe na saída automática
  }
  function opcoesRef() { return refGrupos().reduce((a, [, l]) => a.concat(l), []); }
  function refGrupos() {
    const g = [];
    const ts = (S.turmas || []).map((t) => ['t:' + t.id, nomeT(t) + (t.lista ? ' · ' + t.lista : '')]).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    const ps = (S.parc || []).map((p) => ['p:' + p.id, (p.nome || 'Turma de parceiro') + ' · ' + String(p.parceiro || 'parceiro').trim()]).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    if (ts.length) g.push(['Turmas', ts]); if (ps.length) g.push(['Turmas de parceiros', ps]);
    return g;
  }
  const nomeT = (t) => ((t.curso || '') + ' ' + (t.per || '')).trim() || 'Turma';
  // parceiros e custos: compara com a última gravação (são editados em janelas com botão Salvar)
  let foto = null;
  const tirar = () => ({
    prec: Object.fromEntries((S.parc || []).map((p) => [p.id, +p.rec || 0])),
    pcus: Object.fromEntries((S.parc || []).map((p) => [p.id, +p.custo || 0])),
    tcus: Object.fromEntries((S.turmas || []).map((t) => [t.id, +t.custo || 0]))
  });
  // custo digitado à mão na turma: a saída automática fica com a diferença para as outras saídas ligadas (gráfica, foto…)
  const outras = (ref) => ligadas(ref).filter((m) => !m.auto).reduce((t, m) => t + (+m.valor || 0), 0);
  function comparar() {
    if (!foto) { foto = tirar(); return; }
    (S.parc || []).forEach((p) => {
      const nome = (p.nome || 'Turma de parceiro') + ' · ' + String(p.parceiro || 'parceiro').trim();
      const d = r2((+p.rec || 0) - (foto.prec[p.id] || 0)); if (Math.abs(d) > 0.005) autoEntrada('pc:' + p.id, 'parceiros', nome, d);
      if (Math.abs((+p.custo || 0) - (foto.pcus[p.id] || 0)) > 0.005) autoCusto('cp:' + p.id, 'Custo · ' + nome, (+p.custo || 0) - outras('p:' + p.id));
    });
    (S.turmas || []).forEach((t) => { if (Math.abs((+t.custo || 0) - (foto.tcus[t.id] || 0)) > 0.005) autoCusto('ct:' + t.id, 'Custo · ' + nomeT(t), (+t.custo || 0) - outras('t:' + t.id)); });
    foto = tirar();
  }
  // formandos: compara o valor pago de quando o campo foi aberto com o de quando foi confirmado
  let pg0 = null;
  const alunoDe = (t) => { const T = typeof turmaLista === 'function' ? turmaLista() : null, id = +String(t.dataset.la).split('|')[0]; return T ? [T, T.alunos.find((a) => a.id === id)] : []; };
  document.addEventListener('focusin', (e) => { const t = e.target; if (!t.dataset || !t.dataset.la) return; const [, a] = alunoDe(t); pg0 = a ? { id: a.id, v: (+a.ent || 0) + (+a.pago || 0) } : null; });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.la || !pg0) return;
    const [T, a] = alunoDe(t); if (!a || a.id !== pg0.id) return;
    const v = (+a.ent || 0) + (+a.pago || 0), d = r2(v - pg0.v); pg0.v = v;   // entrada também é dinheiro recebido
    if (Math.abs(d) > 0.005) { autoEntrada('al:' + T.id + ':' + a.id, 'turmas', (String(a.nome || '').trim() || 'Formando') + ' · ' + nomeT(T), d); save(); }
  });
  /* 1.2.45: a entrada passou a contar como recebida (restante = valor − entrada − valor pago).
     Antes, digitar a entrada copiava o valor para o "Valor pago" (que era o total recebido, com a entrada).
     Onde o valor pago já inclui a entrada (pago >= entrada), ele fica só com o que veio depois dela:
     o restante dessas pessoas não muda. Quem tinha entrada e o valor pago vazio passa a ter a entrada descontada. */
  function entradaMig() {
    if (S.entMig1245) return false; S.entMig1245 = true;
    (S.turmas || []).forEach((T) => { (T.alunos || []).forEach((a) => {
      const e = +a.ent || 0, p = +a.pago || 0; if (e <= 0 || p <= 0) return;
      if (p >= e - 0.005) a.pago = r2(Math.max(0, p - e));
    }); syncT(T); });
    return true;
  }
  function ligarAuto() {
    if (typeof window.save !== 'function' || window.save.__auto) return;
    const save0 = window.save;
    window.save = function () { try { comparar(); } catch (er) {} return save0.apply(this, arguments); };
    window.save.__auto = true;
    try { foto = tirar(); } catch (er) {}
    try { if (entradaMig()) save(); } catch (er) {}
    try { parceirosAntigos(); } catch (er) {}
    try { if (lancAntigos()) save(); } catch (er) {}
  }
  /* pedido do dono (1.2.23): o que já tinha sido recebido dos parceiros antes da Visão do mês automática
     entra uma vez em "Convites com parceiros" de novembro de 2026 (só a diferença que ainda não tem lançamento). */
  /* revisão 1.2.28 (item 10): as despesas da antiga aba "Pagamentos" (S.lanc, escondida) passam para Entradas e saídas,
     uma vez, com a categoria "Despesa antiga" e no mês em que foram criadas. S.lanc fica guardado como estava. */
  function lancAntigos() {
    const c = cx(); if (c.lancMig1228) return false;
    c.lancMig1228 = 1;
    (S.lanc || []).forEach((l) => {
      if (!l || c.mov.some((m) => m.auto === 'la:' + l.id)) return;
      const t = +l.id > 1e12 ? new Date(+l.id) : new Date(), mes = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
      c.mov.push({ id: uid(), tipo: 's', grupo: 'variaveis', desc: String(l.desc || 'Despesa'), valor: +l.valor || 0, dia: t.getDate(), mes, pago: !!l.pago, turmaId: '', cat: 'Despesa antiga', auto: 'la:' + l.id });
    });
    return true;
  }
  function parceirosAntigos() {
    const c = cx(); if (c.parcAntes1223 || !(S.parc || []).length) return;
    const mes = '2026-11', hoje = new Date(), dia = ymNow() === mes ? hoje.getDate() : 30;
    (S.parc || []).forEach((p) => {
      const ja = c.mov.filter((m) => m.auto === 'pc:' + p.id).reduce((t, m) => t + (+m.valor || 0), 0), d = r2((+p.rec || 0) - ja);
      if (d > 0.005) c.mov.push({ id: uid(), tipo: 'e', grupo: 'parceiros', desc: (p.nome || 'Turma de parceiro') + ' · ' + String(p.parceiro || 'parceiro').trim() + ' (recebido antes)', valor: d, dia, mes, pago: true, turmaId: '', auto: 'pc:' + p.id });
    });
    c.parcAntes1223 = 1; save(); if (typeof render === 'function') render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligarAuto); else ligarAuto();

  /* Enter confirma a edição do campo (fora das janelas, onde o Enter já tem outras funções) */
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !t || t.tagName !== 'INPUT' || t.closest('.ov,.dlg,.modal')) return;
    if (/^(checkbox|radio|button|submit|file)$/i.test(t.type)) return;
    e.preventDefault(); t.blur();
  });

  /* ===== Orçamentos: fotos do modelo (até 3) e PDF do orçamento para o cliente ===== */
  const MAXF = 3;
  function reduzir(arq) {   // foto do computador → JPEG de até 1400 px (fica leve para salvar e ir pela Nuvem)
    return new Promise((ok, erro) => {
      const fr = new FileReader();
      fr.onerror = () => erro(new Error('Não foi possível ler a imagem.'));
      fr.onload = () => { const im = new Image(); im.onerror = () => erro(new Error('Arquivo não é uma imagem.')); im.onload = () => {
        const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.82)); }; im.src = fr.result; };
      fr.readAsDataURL(arq);
    });
  }
  function janelaFotos(mid) {
    const M = typeof modelOf === 'function' ? modelOf(mid) : null; if (!M) return;
    if (!Array.isArray(M.fotos)) M.fotos = [];
    const pintar = () => {
      const f = M.fotos;
      dialog(`<h2>Fotos · ${esc(M.nome)}</h2><div class="sub">Até ${MAXF} fotos deste modelo (ex.: capa, miolo aberto, detalhe). Elas aparecem no PDF do orçamento.</div>
        <div class="ofotos">${f.map((u, i) => `<figure><img src="${u}" alt="Foto ${i + 1}"><figcaption>${i === 0 ? 'Principal' : 'Foto ' + (i + 1)}<span>${i > 0 ? `<button data-fm="${i}" title="Usar como principal">★</button>` : ''}<button data-fx="${i}" title="Remover">✕</button></span></figcaption></figure>`).join('')}
        ${f.length < MAXF ? `<label class="ofadd"><input type="file" accept="image/*" id="of-arq" multiple hidden><b>+</b><span>Adicionar foto</span></label>` : ''}</div>
        <p class="note" id="of-msg" style="margin-top:10px">${f.length ? 'A primeira foto sai maior no PDF.' : 'Nenhuma foto ainda.'}</p>
        <div class="acts"><button class="btn" data-x>Pronto</button></div>`, (e) => {
        const x = e.target.closest('[data-fx]'), m = e.target.closest('[data-fm]');
        if (x) { M.fotos.splice(+x.dataset.fx, 1); save(); render(); return pintar(); }
        if (m) { const i = +m.dataset.fm; M.fotos.unshift(M.fotos.splice(i, 1)[0]); save(); render(); return pintar(); }
      });
      const inp = ov && ov.querySelector('#of-arq');
      if (inp) inp.addEventListener('change', async () => {
        const msg = ov.querySelector('#of-msg'); msg.textContent = 'Preparando a foto…';
        try { for (const a of [...inp.files].slice(0, MAXF - M.fotos.length)) M.fotos.push(await reduzir(a)); save(); render(); pintar(); }
        catch (er) { msg.textContent = er.message; }
      });
      const b = ov && ov.querySelector('[data-x]'); if (b) b.focus();
    };
    pintar();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-orcfoto]'); if (b) { e.stopPropagation(); janelaFotos(b.dataset.orcfoto); } }, true);
  // 3 espaços de foto sempre visíveis no quadro de cada modelo (aba Orçamentos); a 1ª é a principal no PDF
  window.__fotosFixas = (m) => {
    const f = Array.isArray(m.fotos) ? m.fotos : [];
    return `<div class="ofixas"><div class="ofixh"><b>Fotos do modelo</b><small>aparecem no orçamento em PDF · a primeira sai maior</small></div><div class="ofgrid">${[0, 1, 2].map((i) => f[i]
      ? `<figure class="ofs"><img src="${f[i]}" alt="Foto ${i + 1}"><figcaption>${i === 0 ? 'Principal' : 'Foto ' + (i + 1)}<span>${i > 0 ? `<button data-ofm="${m.id}|${i}" title="Usar como principal">★</button>` : ''}<button data-oft="${m.id}|${i}" title="Trocar foto">⟳</button><button data-ofx="${m.id}|${i}" title="Remover">✕</button></span></figcaption></figure>`
      : `<button class="ofs ofvazio" data-ofadd="${m.id}|${i}"${i > f.length ? ' disabled' : ''}><b>+</b><span>${i === 0 ? 'Foto principal' : 'Foto ' + (i + 1)}</span></button>`).join('')}</div>
      <div class="ofvid"><label>Link do vídeo do modelo <small>(YouTube não listado, Google Drive…) · vira QR Code e link no PDF</small><input data-ofvid="${m.id}" value="${esc(m.video || '')}" placeholder="https://youtu.be/…"></label>${m.video ? `<button class="btn ghost sm" data-ofvabrir="${esc(m.video)}">Testar link</button>` : ''}</div></div>`;
  };
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.ofvid) return;
    const M = modelOf(t.dataset.ofvid); if (!M) return;
    let v = t.value.trim(); if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    M.video = v; save(); render();
  }, true);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ofvabrir]'); if (b) { e.stopPropagation(); window.open(b.dataset.ofvabrir, '_blank'); } }, true);
  // QR Code (biblioteca vendor/qrcode.js, MIT) como imagem para o PDF
  const qrImg = (url) => { try { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createDataURL(5, 0); } catch (e) { return ''; } };
  const escolherFoto = (mid, i) => {
    const M = modelOf(mid); if (!M) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { if (!inp.files[0]) return; try { const u = await reduzir(inp.files[0]); if (!Array.isArray(M.fotos)) M.fotos = []; if (i < M.fotos.length) M.fotos[i] = u; else M.fotos.push(u); M.fotos = M.fotos.slice(0, MAXF); save(); render(); } catch (er) { alert(er.message || er); } };
    inp.click();
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ofadd],[data-oft],[data-ofx],[data-ofm]'); if (!t) return;
    e.stopPropagation();
    const [mid, si] = (t.dataset.ofadd || t.dataset.oft || t.dataset.ofx || t.dataset.ofm).split('|'), i = +si, M = modelOf(mid); if (!M) return;
    if (t.dataset.ofadd || t.dataset.oft) return escolherFoto(mid, i);
    if (t.dataset.ofx) { if (!confirm('Remover esta foto do modelo?')) return; M.fotos.splice(i, 1); save(); return render(); }
    if (t.dataset.ofm) { M.fotos.unshift(M.fotos.splice(i, 1)[0]); save(); return render(); }
  }, true);

  const temExt = (e) => e.k === 'ffAd' ? (+S.orc.ffAd > 0 || +S.orc.ffFV > 0) : +S.orc[e.k] > 0;
  let orcUlt = {}; try { orcUlt = JSON.parse(localStorage.getItem('cc.orcPdf') || '{}') || {}; } catch (er) {}
  const fmtN = (n) => Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  // opções do orçamento a partir de Formandos, Convites por formando (um ou vários) e Quantidades
  function opcoes() {
    const v = (id) => { const e = document.getElementById(id); return e ? e.value : ''; };
    const nums = (t) => [...new Set((String(t).match(/\d+/g) || []).map(Number).filter((n) => n > 0))];
    const nf = parseInt(v('op-nf'), 10) || 0, cpfs = nums(v('op-cpf')), qs = nums(v('op-q'));
    if (!nf && cpfs.length > 1 && qs.length) return { erro: 'Com vários valores em "Convites por formando", informe também o número de formandos.', opts: [] };
    const opts = [];
    const add = (o) => { if (!opts.some((x) => x.q === o.q)) opts.push(o); };
    if (nf && cpfs.length) cpfs.forEach((c) => add({ q: nf * c, cpf: c, nf }));
    qs.forEach((q) => add(nf ? { q, cpf: q / nf, nf } : cpfs.length === 1 ? { q, cpf: cpfs[0], nf: q / cpfs[0] } : { q }));
    if (!nf && !qs.length && cpfs.length) return { erro: 'Informe o número de formandos para calcular as quantidades.', opts: [] };
    opts.sort((a, b) => a.q - b.q);
    return { opts: opts.slice(0, 6) };
  }
  // quantidade própria de um modelo (ex.: 20 do luxo e 150 do simples); vazio = usa as quantidades gerais
  // ou convites por formando só deste modelo (ex.: 10 do luxo e 20 do simples por formando), com o número de formandos
  function opcoesModelo(mid) {
    const nums = (t) => [...new Set((String(t || '').match(/\d+/g) || []).map(Number).filter((n) => n > 0))];
    const e = document.querySelector('[data-opq="' + mid + '"]'), c = document.querySelector('[data-opcpf="' + mid + '"]');
    const nf = parseInt((document.getElementById('op-nf') || {}).value, 10) || 0;
    const qs = nums(e && e.value), cpfs = nf ? nums(c && c.value) : [];
    const l = cpfs.map((k) => ({ q: nf * k, cpf: k, nf })).concat(qs.map((q) => (nf ? { q, cpf: q / nf, nf } : { q })));
    const out = []; l.forEach((o) => { if (!out.some((x) => x.q === o.q)) out.push(o); });
    return out.length ? out.sort((a, b) => a.q - b.q).slice(0, 6) : null;
  }
  function janelaOrcPdf() {
    const ms = (S.orc && S.orc.models) || []; if (!ms.length) return;
    const mid = (ms.find((x) => x.id === S.orcM) || ms[0]).id, per = S.orcP || 0;
    dialog(`<h2>Gerar orçamento em PDF</h2><div class="sub">Para enviar ao cliente: fotos do modelo, preço da quantidade da turma e a tabela completa.</div>
      <div class="opmods"><div class="opmh"><b>Modelos</b><label class="relop"><input type="checkbox" id="op-todos"${orcUlt.todos ? ' checked' : ''}> Todos os modelos</label></div>
       <div class="opml">${ms.map((x) => `<label class="opm"><input type="checkbox" data-opm="${x.id}"${orcUlt.todos || x.id === mid ? ' checked' : ''}> ${esc(x.nome)}<small>${(x.fotos || []).length ? x.fotos.length + ' foto(s)' : 'sem fotos'}</small></label>`).join('')}</div></div>
      <div class="fg"><label>Período<select id="op-p">${ORC_PER.map((p, i) => `<option value="${i}"${i === per ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
       <label>Para (turma ou cliente)<input id="op-para" placeholder="Ex.: Direito UNEX 2027.1"></label>
       <label>Formandos<input id="op-nf" inputmode="numeric" placeholder="Ex.: 27 (opcional)"></label>
       <label>Convites por formando<input id="op-cpf" value="${esc(orcUlt.cpf || '')}" placeholder="Ex.: 5 / 10 / 15 / 20"></label>
       <label style="grid-column:1/-1">Quantidades de convites<input id="op-q" placeholder="Ex.: 135 / 225 / 305 (ou deixe vazio e use formandos × convites por formando)"></label>
       <div class="opcalc" id="op-calc" style="grid-column:1/-1"></div>
       <div class="opqm" id="op-qm" style="grid-column:1/-1"></div>
       <label style="grid-column:1/-1">Descrição abaixo do tamanho<input id="op-desc" value="${esc(orcUlt.desc != null ? orcUlt.desc : 'Capa dura 3 partes')}" placeholder="Ex.: Capa dura 3 partes"></label>
       <label>Validade (dias)<input id="op-v" inputmode="numeric" value="${esc(orcUlt.validade || 15)}"></label><span></span>
       <p class="note" style="grid-column:1/-1;margin:2px 0 0">Telefone e e-mail do rodapé: vêm de <b>Contratos → Dados da empresa</b>. Com o cabeçalho dos PDFs, o rodapé sai só com o nome (o contato já está no cabeçalho).</p></div>
      ${typeof EXTRAS !== 'undefined' && EXTRAS.some(temExt) ? `<div class="relop opext" style="margin-top:12px"><b>Adicionais</b>${EXTRAS.filter(temExt).map((e) => `<label><input type="checkbox" data-opext="${e.k}"${S.orc[e.f] ? ' checked' : ''}> ${e.n}${e.k === 'ffAd' ? ` <select id="op-ffmodo">${+S.orc.ffAd > 0 ? `<option value="f"${ffModo() !== 'fv' ? ' selected' : ''}>só frente (${BRL(+S.orc.ffAd)})</option>` : ''}${+S.orc.ffFV > 0 ? `<option value="fv"${ffModo() === 'fv' || !(+S.orc.ffAd > 0) ? ' selected' : ''}>frente e verso (${BRL(+S.orc.ffFV)})</option>` : ''}</select>` : ` <small>(${BRL(+S.orc[e.k])} por convite)</small>`}</label>`).join('')}<small class="note" style="flex-basis:100%">Valores por convite em ${ORC_PER[0]}; no PDF sobem com o acréscimo do período escolhido.</small></div>` : ''}
      <label class="relop" style="margin-top:12px"><input type="checkbox" id="op-tab"${orcUlt.tabela ? ' checked' : ''}> Mostrar também a tabela completa de quantidades</label>
      ${cabCampo()}
      <label class="opobs">Observações<textarea id="op-obs" rows="4" placeholder="Condições de pagamento, prazo de entrega, o que está incluso…">${esc(orcUlt.obs || '')}</textarea></label>
      <div class="acts"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Gerar PDF</button></div>`, async (e) => {
      const ok = e.target.closest('[data-ok]'); if (!ok) return;
      const g = (id) => document.getElementById(id).value;
      const mids = [...document.querySelectorAll('[data-opm]')].filter((c) => c.checked).map((c) => c.dataset.opm);
      if (!mids.length) { alert('Marque pelo menos um modelo.'); return; }
      const oo = opcoes(); if (oo.erro) { alert(oo.erro); return; }
      const porM = {}; mids.forEach((m) => { const o = mids.length > 1 ? opcoesModelo(m) : null; if (o) porM[m] = o; });
      const op = { mids, porM, nf: parseInt(g('op-nf'), 10) || 0, per: +g('op-p'), para: g('op-para').trim(), opts: oo.opts, qs: oo.opts.map((x) => x.q), tabela: document.getElementById('op-tab').checked, extras: Object.assign(Object.fromEntries([...document.querySelectorAll('[data-opext]')].map((c) => [c.dataset.opext, c.checked])), { ffModo: (document.getElementById('op-ffmodo') || {}).value || 'f' }), desc: g('op-desc').trim(), validade: parseInt(g('op-v'), 10) || 0, obs: g('op-obs').trim() };
      if (!op.qs.length && !op.tabela && !mids.every((m) => porM[m])) { alert('Informe pelo menos uma quantidade (ex.: 135 / 225 / 305), ou os formandos e os convites por formando, ou marque "Mostrar também a tabela completa".'); return; }
      orcUlt = { validade: op.validade, obs: op.obs, tabela: op.tabela, desc: op.desc, todos: mids.length === ms.length, cpf: g('op-cpf').trim() }; try { localStorage.setItem('cc.orcPdf', JSON.stringify(orcUlt)); } catch (er) {}
      ok.disabled = true; ok.textContent = 'Gerando…';
      try { await gerarOrcPdf(op); if (ov) { ov.remove(); ov = null; } } catch (er) { ok.disabled = false; ok.textContent = 'Gerar PDF'; alert(er.message || er); }
    });
    const f = ov && ov.querySelector('#op-para'); if (f) setTimeout(() => f.focus(), 40);
    // prévia das quantidades: "27 formandos × 5 = 135 convites"
    const calc = () => { const el = ov && ov.querySelector('#op-calc'); if (!el) return; const oo = opcoes();
      el.innerHTML = oo.erro ? `<span class="err">${esc(oo.erro)}</span>` : oo.opts.length ? 'Opções no PDF: ' + oo.opts.map((x) => `<b>${x.q} convites</b>${x.cpf ? ` <small>(${fmtN(x.cpf)} por formando${x.nf ? ' · ' + fmtN(x.nf) + ' formandos' : ''})</small>` : ''}`).join(' · ') : ''; };
    if (ov) { ['op-nf', 'op-cpf', 'op-q'].forEach((id) => { const i = ov.querySelector('#' + id); if (i) i.addEventListener('input', calc); }); calc(); }
    // com dois ou mais modelos: uma quantidade para cada um (opcional)
    const qmVal = {}, cpfVal = {};
    const pintaQm = () => { const box = ov && ov.querySelector('#op-qm'); if (!box) return;
      box.querySelectorAll('[data-opq]').forEach((i) => { qmVal[i.dataset.opq] = i.value; });
      box.querySelectorAll('[data-opcpf]').forEach((i) => { cpfVal[i.dataset.opcpf] = i.value; });
      const marc = [...ov.querySelectorAll('[data-opm]')].filter((c) => c.checked).map((c) => c.dataset.opm);
      box.innerHTML = marc.length > 1 ? `<b>Quantidade de cada modelo</b> <small class="note">opcional · vazio usa as quantidades acima · ex.: 10 luxo e 20 simples por formando</small><div class="opqg">${marc.map((m) => { const M = modelOf(m); return `<div class="opqm1" style="${tomDe(m)}"><span class="opqn">${esc(M ? M.nome : m)}</span><div class="opq2"><label>Por formando<input data-opcpf="${m}" inputmode="numeric" value="${esc(cpfVal[m] || '')}" placeholder="Ex.: 10"></label><label>ou quantidade<input data-opq="${m}" inputmode="numeric" value="${esc(qmVal[m] || '')}" placeholder="Ex.: 150"></label></div><small class="opqc" data-opqc="${m}"></small></div>`; }).join('')}</div><small class="note opqnf" id="op-qnf"></small>` : ''; contaQm(); };
    // prévia de cada modelo: "15 formandos × 10 = 150 convites"
    const contaQm = () => { if (!ov) return; const nf = parseInt((ov.querySelector('#op-nf') || {}).value, 10) || 0;
      ov.querySelectorAll('[data-opqc]').forEach((el) => { const o = opcoesModelo(el.dataset.opqc); el.textContent = o ? o.map((x) => x.q + ' convites' + (x.cpf && x.nf ? ' (' + fmtN(x.cpf) + ' por formando)' : '')).join(' · ') : ''; });
      const aviso = ov.querySelector('#op-qnf'); if (aviso) aviso.textContent = !nf && [...ov.querySelectorAll('[data-opcpf]')].some((i) => i.value.trim()) ? 'Para usar "Por formando", preencha o número de Formandos acima.' : ''; };
    if (ov) ov.addEventListener('input', (e) => { if (e.target.closest('[data-opq],[data-opcpf],#op-nf')) contaQm(); });
    if (ov) { ov.addEventListener('change', (e) => { if (e.target.closest('[data-opm],#op-todos')) setTimeout(pintaQm, 0); }); pintaQm(); }
    const td = ov && ov.querySelector('#op-todos');
    if (td) { td.addEventListener('change', () => ov.querySelectorAll('[data-opm]').forEach((c) => { c.checked = td.checked; }));
      ov.querySelectorAll('[data-opm]').forEach((c) => c.addEventListener('change', () => { td.checked = [...ov.querySelectorAll('[data-opm]')].every((x) => x.checked); })); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-orcpdf]'); if (b) { e.stopPropagation(); janelaOrcPdf(); } }, true);

  // "23×17,5 cm" → "23x17,5 FECHADO" (nomes que não são medidas ficam como estão)
  const tamanho = (n) => { const m = String(n || '').match(/^\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?\.?\s*(.*)$/i); return m ? (m[1] + 'x' + m[2] + ' FECHADO' + (m[3] ? ' ' + m[3] : '')) : String(n || ''); };
  async function gerarOrcPdf(op) {
    const P = ORC_PER[op.per];
    let emp = {}; try { const d = await window.api.load(); emp = (d && d.cfg && d.cfg.empresa) || {}; } catch (er) {}
    const nomeEmp = emp.nome || 'Cristiano Convites';
    const hoje = new Date(), dd = (d) => d.toLocaleDateString('pt-BR'), ate = new Date(hoje.getTime() + op.validade * 86400000);
    const oc = S.orcContato || {}, contato = S.pdfCab ? '' : [emp.telefone || oc.tel, emp.email || oc.email].filter(Boolean).map(esc).join(' · ');
    const qs = op.qs.slice().sort((a, b) => a - b), optDe = (q) => (op.opts || []).find((x) => x.q === q) || { q };
    const dadosM = (mid) => {
      const M = modelOf(mid); if (!M) return null;
      const linhas = rowsOf(M).map((q) => ({ q, t: typeof orcTotA === 'function' ? orcTotA(mid, q, op.per, op.extras) : orcTot(mid, q, op.per) })).filter((x) => x.t > 0);
      // quantidade fora da tabela: usa o valor por convite da faixa MENOR mais próxima (quanto menor a quantidade, maior o valor
      // por convite). Abaixo da primeira linha, usa a primeira linha.
      const preco = (q) => {
        const ex = linhas.find((x) => x.q === q), base = ex || linhas.filter((x) => x.q < q).pop() || linhas[0], un = base.t / base.q;
        return { ...optDe(q), val: Math.round((ex ? ex.t : un * q) * 100) / 100 };
      };
      const proprias = op.porM && op.porM[mid];   // quantidades só deste modelo
      const alvos = !linhas.length ? [] : proprias ? proprias.map((o) => Object.assign({}, o, { val: preco(o.q).val })) : qs.map(preco);
      return { M, linhas, alvos, proprias: !!proprias, tam: tamanho(M.nome), fotos: (M.fotos || []).slice(0, MAXF) };
    };
    const lista = op.mids.map(dadosM).filter(Boolean), multi = lista.length > 1;
    const fmtForm = fmtN;
    const extN = typeof EXTRAS !== 'undefined' ? EXTRAS.filter((e) => op.extras && op.extras[e.k]).map((e) => e.n.toLowerCase() + (e.k === 'ffAd' ? (op.extras.ffModo === 'fv' ? ' frente e verso' : ' só frente') : '')) : [];
    const desc = (d) => [op.desc, d.M.capa, extN.length && !(typeof semAdic === 'function' && semAdic(d.M.id)) ? 'Com ' + extN.join(', ').replace(/, ([^,]*)$/, ' e $1') : ''].filter(Boolean).map(esc).join(' · ');
    const bloco = (d) => `<section class="modelo${multi ? ' quebra' : ''}" style="${tomDe(d.M.id)}">
      ${multi ? `<div class="mtop"><b>Convite ${esc(d.tam)}</b>${desc(d) ? `<i>${desc(d)}</i>` : ''}</div>` : ''}
      ${d.fotos.length ? `<div class="fotos n${d.fotos.length}">${d.fotos.map((u) => `<img src="${u}">`).join('')}</div>` : ''}
      ${multi ? '' : `<h2>Convite ${esc(d.tam)}</h2>${desc(d) ? `<div class="mod">${desc(d)}</div>` : ''}`}
      ${d.M.video ? `<a class="vid" href="${esc(d.M.video)}"><img src="${qrImg(d.M.video)}" alt="QR Code do vídeo"><span><b>▶ Assista ao vídeo deste modelo</b><small>Aponte a câmera do celular para o código ou clique aqui.</small><em>${esc(d.M.video)}</em></span></a>` : ''}
      ${d.alvos.length ? `<div class="qs n${d.alvos.length === 4 ? 2 : Math.min(d.alvos.length, 3)}">${d.alvos.map((a) => `<div class="qc"><b>${a.q} convites</b>${a.cpf ? `<span><small>Convites por formando</small>${fmtForm(a.cpf)}</span><span><small>Formandos</small>${fmtForm(a.nf)}</span>` : ''}<span><small>Valor por convite</small>${BRL(a.val / a.q)}</span>${a.cpf ? `<span class="pf"><small>Valor por formando</small>${BRL(a.val / a.q * a.cpf)}</span>` : ''}<span class="tot"><small>Total</small>${BRL(a.val)}</span></div>`).join('')}</div>` : (d.linhas.length ? '' : '<p class="sem">Este modelo ainda não tem valores na tabela de orçamentos.</p>')}
      ${op.tabela && d.linhas.length ? `<div class="sec">${d.alvos.length ? 'Tabela completa para comparação' : 'Valores por quantidade'}</div>
      <table><thead><tr><th>Quantidade</th><th class="n">Valor por convite</th><th class="n">Total</th></tr></thead><tbody>
      ${d.linhas.map((x) => `<tr class="${d.alvos.some((a) => a.q === x.q) ? 'hl' : ''}"><td>${x.q} convites</td><td class="n">${BRL(x.t / x.q)}</td><td class="n">${BRL(x.t)}</td></tr>`).join('')}</tbody></table>` : ''}
    </section>`;
    // vários modelos: comparativo na primeira página (modelo × quantidade)
    // quantidades diferentes por modelo: resumo do pedido (cada modelo com as suas) e, com uma de cada, o total do pedido
    const misto = multi && lista.some((d) => d.proprias);
    const umaCada = misto && lista.every((d) => d.alvos.length === 1), totPed = umaCada ? lista.reduce((t, d) => t + d.alvos[0].val, 0) : 0;
    const resumo = misto ? `<div class="sec">Resumo do pedido</div><table class="cmp res"><thead><tr><th>Modelo</th><th class="n">Quantidade</th><th class="n">Valor por convite</th><th class="n">Total</th></tr></thead><tbody>
      ${lista.map((d) => d.alvos.map((a, i) => `<tr style="${tomDe(d.M.id)}"><td>${i ? '' : `<b>${esc(d.tam)}</b>${desc(d) ? `<small>${desc(d)}</small>` : ''}${d.M.video ? `<a class="vlink" href="${esc(d.M.video)}">▶ ver vídeo</a>` : ''}`}</td><td class="n"><b>${a.q} convites</b>${a.cpf ? `<small>${fmtForm(a.cpf)} por formando</small>` : ''}</td><td class="n">${BRL(a.val / a.q)}</td><td class="n"><b>${BRL(a.val)}</b></td></tr>`).join('') || `<tr style="${tomDe(d.M.id)}"><td><b>${esc(d.tam)}</b></td><td class="n" colspan="3">sem valores na tabela</td></tr>`).join('')}</tbody>
      ${umaCada ? `<tfoot><tr><td>Total do pedido</td><td class="n">${lista.reduce((t, d) => t + d.alvos[0].q, 0)} convites</td><td class="n">${op.nf ? BRL(totPed / op.nf) + ' por formando' : ''}</td><td class="n">${BRL(totPed)}</td></tr></tfoot>` : ''}</table>
      <p class="nota">Fotos e detalhes de cada modelo nas páginas seguintes.</p>` : '';
    const comparativo = misto ? resumo : multi && qs.length ? `<div class="sec">Comparativo dos modelos</div><table class="cmp"><thead><tr><th>Modelo</th>${qs.map((q) => { const o = optDe(q); return `<th class="n">${q} convites${o.cpf ? `<br><span class="thf">${fmtForm(o.nf)} formandos · ${fmtForm(o.cpf)} por formando</span>` : ''}</th>`; }).join('')}</tr></thead><tbody>
      ${lista.map((d) => `<tr style="${tomDe(d.M.id)}"><td><b>${esc(d.tam)}</b>${desc(d) ? `<small>${desc(d)}</small>` : ''}${d.M.video ? `<a class="vlink" href="${esc(d.M.video)}">▶ ver vídeo</a>` : ''}</td>${qs.map((q) => { const a = d.alvos.find((x) => x.q === q); return a ? `<td class="n"><b>${BRL(a.val)}</b><small>${BRL(a.val / a.q)} por convite</small>${a.cpf ? `<small class="pf">${BRL(a.val / a.q * a.cpf)} por formando</small>` : ''}</td>` : '<td class="n">—</td>'; }).join('')}</tr>`).join('')}</tbody></table>
      <p class="nota">Fotos e detalhes de cada modelo nas páginas seguintes.</p>` : (multi ? `<p class="nota">${lista.length} modelos nas páginas seguintes.</p>` : '');
    const fim = `${op.obs ? `<div class="sec">Observações</div><div class="obs">${esc(op.obs)}</div>` : ''}
      ${op.validade ? `<div class="val">Orçamento válido por ${op.validade} dias, até ${dd(ate)}.</div>` : ''}`;
    const rod = `<div class="rod"><span>${esc(nomeEmp)}</span><span style="text-align:right">${contato}</span></div>`;
    const um = lista[0];
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Orçamento</title><style>
      @page{size:A4;margin:12mm 14mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font:11.5px/1.45 "Segoe UI",Helvetica,Arial,sans-serif;color:#1c2b33;margin:0;font-feature-settings:"calt" 0}
      .top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2DB5AE;padding-bottom:10px;margin-bottom:16px}
      .marca{font-size:20px;font-weight:800;color:#147a74}.marca small{display:block;font-size:10px;font-weight:600;color:#6b7f88;letter-spacing:1.6px;text-transform:uppercase}
      .tt{text-align:right;color:#6b7f88}.tt b{display:block;font-size:17px;color:#1c2b33}.tt i{display:block;font-style:normal;font-size:12px;font-weight:600;color:#40565f}
      .para{background:#f3f8f8;border:1px solid #dbe5e7;border-radius:8px;padding:7px 12px;margin-bottom:12px}.para small{color:#6b7f88;text-transform:uppercase;letter-spacing:1px;font-size:9.5px;display:block}.para b{font-size:14px}
      h2{font-size:15px;margin:0 0 2px}.mod{color:#40565f;font-size:12.5px;font-weight:600;margin-bottom:10px}
      .quebra{page-break-before:always}.mtop{border-bottom:3px solid var(--c);background:var(--cl);border-radius:8px 8px 0 0;padding:8px 12px 7px;margin-bottom:12px}.mtop b{font-size:17px;display:block;color:var(--cd)}.mtop i{font-style:normal;color:#40565f;font-weight:600}
      .modelo{--c:#2DB5AE;--cd:#0f5e59;--cl:#e9f7f6;--cb:#c6ebe8}.modelo h2{color:var(--cd)}.modelo .mod{border-left:3px solid var(--c);padding-left:8px}
      .fotos{display:grid;gap:8px;margin-bottom:12px}.fotos.n1{grid-template-columns:1fr}.fotos.n2{grid-template-columns:1fr 1fr}.fotos.n3{grid-template-columns:2fr 1fr;grid-template-rows:repeat(2,minmax(0,1fr))}
      .fotos img{width:100%;height:100%;object-fit:cover;border-radius:8px;border:1px solid #dbe5e7;display:block}
      .fotos.n1 img{max-height:78mm;object-fit:contain;background:#f6f9fa}.fotos.n2 img{height:52mm}.fotos.n3 img{height:100%;min-height:0}.fotos.n3 img:first-child{grid-row:1/3;height:76mm}.fotos.n3{height:76mm}
      .qs{display:grid;gap:10px;margin:4px 0 12px}.qs.n1{grid-template-columns:1fr}.qs.n2{grid-template-columns:1fr 1fr}.qs.n3{grid-template-columns:1fr 1fr 1fr}
      .qc{border:1px solid var(--c);border-top-width:4px;background:var(--cl);border-radius:10px;padding:10px 12px;page-break-inside:avoid}.qc>b{display:block;font-size:16px;color:var(--cd);margin-bottom:6px}
      .qc span{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;font-weight:600;padding:3px 0;border-top:1px solid var(--cb)}.qc span small{font-size:10px;color:#40565f;font-weight:500;text-transform:uppercase;letter-spacing:.5px}
      .qc span.tot{font-size:15px;color:var(--cd);font-weight:800}
      .qs.n1 .qc{max-width:60%}.qc span.pf{color:var(--cd);font-weight:700}table.cmp td small.pf{color:var(--cd);font-weight:600}.thf{font-weight:500;text-transform:none;letter-spacing:0;color:#6b7f88}
      table{width:100%;border-collapse:collapse;margin-top:4px}th{background:#eef4f5;color:#40565f;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;text-align:left;padding:6px 8px;border-bottom:2px solid #c9d8db}
      td{padding:3.5px 8px;border-bottom:1px solid #e3eaec}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}tr.hl td{background:var(--cl);font-weight:700}.modelo th{border-bottom-color:var(--c)}
      table.res tfoot td{font-weight:800;font-size:13.5px;color:#0f5e59;background:#e9f7f6;border-top:2px solid #2DB5AE;padding:10px 8px}table.res td.n small{text-align:right}
      table.cmp td{padding:8px}table.cmp td small{display:block;color:#6b7f88;font-size:10px;font-weight:500}table.cmp td b{font-size:13px}table.cmp td.n b{color:var(--cd)}table.cmp tbody td{background:var(--cl);border-bottom:3px solid #fff}table.cmp tbody td:first-child{box-shadow:inset 6px 0 0 var(--c);padding-left:14px}table.cmp tbody td:first-child b{color:var(--cd)}
      .vid{display:flex;align-items:center;gap:14px;border:1px solid #c9d8db;border-radius:10px;padding:10px 12px;margin:0 0 12px;text-decoration:none;color:#1c2b33;page-break-inside:avoid}
      .vid img{width:26mm;height:26mm;image-rendering:pixelated;flex-shrink:0}.vid{border-color:var(--cb)}.vid b{display:block;font-size:14px;color:var(--cd)}.vid small{display:block;color:#40565f;font-size:11px;margin:2px 0}.vid em{font-style:normal;color:#147a74;font-size:10px;word-break:break-all;text-decoration:underline}
      .vlink{display:inline-block;margin-top:3px;font-size:10px;font-weight:700;color:#147a74}
      .sec{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#6b7f88;font-weight:700;margin:14px 0 4px}.nota{color:#6b7f88;font-size:10.5px;margin:8px 0 0}.sem{color:#b45309}
      .obs{page-break-inside:avoid;white-space:pre-wrap;border-left:3px solid #c9d8db;background:#f6f9fa;border-radius:4px;padding:8px 10px}
      .val{margin-top:12px;font-weight:600}.rod{margin-top:18px;border-top:1px solid #dbe5e7;padding-top:8px;color:#6b7f88;font-size:10px;display:flex;justify-content:space-between;gap:10px}
      tr{page-break-inside:avoid}.fotos{page-break-inside:avoid}
      ${CAB_CSS}.cab+.top{border-bottom-width:2px;padding-bottom:6px;margin-bottom:12px}.cab+.top .marca{font-size:13px;color:#6b7f88;letter-spacing:2px;text-transform:uppercase}
    </style></head><body>
      ${cabHtml()}<div class="top"><div class="marca">${S.pdfCab ? 'Orçamento' : `${esc(nomeEmp)}<small>Orçamento</small>`}</div><div class="tt">${multi ? `<b>${lista.length} modelos de convite</b>` : `<b>${esc(um.tam)}</b>${op.desc ? `<i>${esc(op.desc)}</i>` : ''}`}período ${esc(P)} · emitido em ${dd(hoje)}</div></div>
      ${op.para ? `<div class="para"><small>Para</small><b>${esc(op.para)}</b></div>` : ''}
      ${multi ? comparativo + fim + rod + lista.map(bloco).join('') : bloco(um) + fim + rod}
    </body></html>`;
    const arq = 'Orçamento ' + (op.para || (multi ? lista.length + ' modelos' : um.M.nome)).replace(/[\\/:*?"<>|]+/g, '-') + ' ' + dd(hoje).replace(/\//g, '-') + '.pdf';
    const r = await window.api.gerarPdf(html, arq, 'Salvar orçamento em PDF');
    if (r && !r.ok && !r.canceled) throw new Error(r.error || 'Não foi possível gerar o PDF.');
  }

  const css = document.createElement('style');
  css.textContent = `.vm{max-width:1240px;margin:0 auto}
.vmtop{display:flex;align-items:center;gap:8px;margin:0 0 16px}.vmtop h2{margin:0 8px 0 6px;font-size:20px}.vmtop .btn{margin:0}
.vmcards{display:grid;grid-template-columns:1.1fr 1fr 1fr;gap:16px;margin-bottom:16px}
.vmc{background:var(--pn);border:1px solid var(--bd);border-radius:12px;padding:18px 20px;min-width:0}
.vmc>b{display:block;font-size:30px;font-weight:700;margin:8px 0 10px;font-variant-numeric:tabular-nums}
.vmc.lucro{background:linear-gradient(135deg,#123331 0%,var(--pn) 70%);border-color:#1f4a46}
.vmcl{display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mu);font-weight:600}
.vmcl small{text-transform:none;letter-spacing:0;font-weight:400}.vmcl .sp,.vmph .sp,.vmgh .sp{flex:1}
.vmci{width:26px;height:26px;border-radius:8px;background:#162a2c;color:var(--teal);display:inline-flex;align-items:center;justify-content:center;font-size:13px}
.vmmeta{display:flex;justify-content:space-between;font-size:12px;color:var(--mu);margin-bottom:6px}.vmmeta b{color:var(--tx)}
.vmbar{height:6px;background:#0b1118;border-radius:99px;overflow:hidden}.vmbar i{display:block;height:100%;background:var(--teal);border-radius:99px}
.vmmv{display:flex;align-items:center;gap:10px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--mu);margin-top:14px}.vmmv b{margin-left:auto;font-size:18px;color:var(--tx);letter-spacing:0;text-transform:none}
.vmpi{width:26px;height:26px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}
.vmpi.e{background:#12372b;color:var(--g)}.vmpi.s{background:#3a1d22;color:var(--r)}
.vmrow2{display:grid;grid-template-columns:2fr 1fr;gap:16px;margin-bottom:16px}
.lg{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--tx);text-transform:none;letter-spacing:0;font-weight:400}.lg i{width:8px;height:8px;border-radius:50%}.lg i.en{background:var(--teal)}.lg i.sa{background:var(--r)}
.vmchart{width:100%;height:auto;display:block;margin-top:8px}.vmchart .gl{stroke:var(--bd)}.vmchart .ax{fill:var(--mu);font-size:11px}
.vmchart .ln{fill:none;stroke-width:2.5}.vmchart .ln.en{stroke:var(--teal)}.vmchart .ln.sa{stroke:var(--r)}
.vmchart .ar.en{fill:rgba(43,181,166,.18)}.vmchart .ar.sa{fill:rgba(248,113,113,.06)}
.vmfoot{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--bd);padding-top:10px;margin-top:8px;font-size:12px;color:var(--mu)}.vmfoot b{color:var(--tx);font-size:13px}.vmfoot small{color:var(--mu);font-weight:400}
.vmgc{display:flex;flex-direction:column;align-items:stretch;text-align:center}
.vmgauge{width:78%;margin:14px auto 0;display:block}.vmgauge .gbg{fill:none;stroke:#1e2a37;stroke-width:14;stroke-linecap:round}.vmgauge .gfg{fill:none;stroke:var(--teal);stroke-width:14;stroke-linecap:round}
.vmgp{margin-top:-46px}.vmgp b{display:block;font-size:28px}.vmgp small{font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mu)}
.vmgf{margin:18px 0 6px}.vmgf small{display:block;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mu)}.vmgf b{font-size:24px}
.vmwarn{background:#2a2410;border:1px solid #5c4b14;color:#f4d27a;border-radius:12px;padding:12px 16px;margin-bottom:16px;font-size:13px}
.vmcols{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
.vmpanel{background:var(--pn);border:1px solid var(--bd);border-radius:12px;overflow:hidden}
.vmph{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--bd)}.vmph em{font-style:normal;color:var(--mu);font-size:12px}
.vmg{border-bottom:1px solid var(--bd)}.vmg:last-child{border-bottom:0}
.vmgh{display:flex;align-items:center;gap:8px;width:100%;background:#0f1620;border:0;color:var(--tx);padding:10px 16px;font:inherit;font-size:12px;cursor:pointer;text-align:left}
.vmgh b{letter-spacing:.8px;text-transform:uppercase;font-size:11px}.vmgh em{font-style:normal;color:var(--mu)}.vmgh small{color:var(--mu)}.vmgh>span:first-child{color:var(--mu);width:10px}
.vmrow{display:grid;grid-template-columns:22px minmax(0,1fr) auto 28px 110px auto;gap:10px;align-items:center;padding:9px 16px;border-top:1px solid #1a2532;font-size:13px}
.vmrow:hover{background:var(--pn2)}
.vmck{width:20px;height:20px;border-radius:50%;border:1.5px solid #3a4a5c;background:none;cursor:pointer;padding:0}
.vmck.on{background:var(--g);border-color:var(--g);position:relative}.vmck.on::after{content:"";position:absolute;left:6px;top:2.5px;width:5px;height:10px;border:solid #06201d;border-width:0 2px 2px 0;transform:rotate(45deg)}
.vmrow.pago .vmd{text-decoration:line-through;color:var(--mu)}
.vmd{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vmrep{font-style:normal;color:var(--mu)}
.vmcat{font-size:11px;padding:2px 8px;border-radius:6px;background:#12372b;color:var(--g);white-space:nowrap}
.vmcat.fixas{background:#1b2a44;color:#93c5fd}.vmcat.graficas{background:#2d2250;color:var(--p)}.vmcat.variaveis{background:#3a2c14;color:var(--o)}.vmcat.parceiros{background:#1e3a3a;color:#5eead4}.vmcat.outras{background:#2a2f38;color:var(--mu)}
.vmdia{color:var(--mu);text-align:center;font-variant-numeric:tabular-nums}
.vmv{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.vmv.s{color:#fda4a4}
.vmdef{background:none;border:0;color:var(--mu);font:inherit;cursor:pointer;text-decoration:underline dotted}
.vmact{display:flex;gap:2px;opacity:0}.vmrow:hover .vmact,.vmrow:focus-within .vmact{opacity:1}
.vmact button{background:none;border:0;color:var(--mu);font:inherit;font-size:11px;cursor:pointer;padding:3px 5px;border-radius:5px}.vmact button:hover{color:var(--tx);background:#1f2a37}
.vmempty{padding:12px 16px;color:var(--mu);font-size:12px;border-top:1px solid #1a2532}
.linkb{background:none;border:0;color:var(--teal);font:inherit;font-size:12px;cursor:pointer;padding:0;text-decoration:underline;text-underline-offset:2px;text-transform:none;letter-spacing:0}
.vmdlg{max-width:560px}.vmdlg h2{margin-bottom:4px}
.fxogs{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px;margin-bottom:16px}
.fxog{border-top:3px solid var(--oc)}
.fxdot{display:inline-block;width:9px;height:9px;border-radius:3px;background:var(--oc);flex-shrink:0}
.fxogk{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 16px;margin-top:14px}
.fxogk small{display:block;color:var(--mu);font-size:11px;margin-bottom:2px}.fxogk b{font-size:17px;font-variant-numeric:tabular-nums}
.fxsplit{display:flex}.fxsplit i{border-radius:0!important}
.fxsec{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--tx);font-weight:700;padding:10px 6px 4px}
.fxsec{width:100%;background:none;border:0;border-radius:8px;font-family:inherit;cursor:pointer;text-align:left;user-select:none}.fxsec:hover{background:#131d29}
.fxsec .fxar{display:inline-block;width:12px;color:var(--mu);font-size:11px}
.fxsec small{margin-left:auto;text-transform:none;letter-spacing:0;color:var(--mu);font-weight:400;font-size:12px}
.fxmg{display:flex;flex-direction:column;gap:8px;margin:16px 0 8px;text-align:left}
.fxmg div{display:flex;align-items:center;gap:8px;font-size:13px}.fxmg b{margin-left:auto}
.fxt tr.fxy td{border-left:3px solid var(--oc)}
.fxt tr.fxy .fxdot{margin-right:8px}
.fxt tr.fxy{cursor:pointer;user-select:none}.fxt tr.fxy:hover td{background:#131d29}
.fxt tr.fxy .fxar{display:inline-block;width:14px;color:var(--mu);font-size:11px}
.fxbars{display:flex;flex-direction:column;gap:4px;margin-top:12px;max-height:420px;overflow-y:auto}
.fxbar{display:grid;grid-template-columns:minmax(150px,230px) minmax(0,1fr) 150px;gap:14px;align-items:center;background:none;border:0;border-radius:8px;color:var(--tx);padding:7px 6px;font:inherit;text-align:left;cursor:pointer}
.fxbar:hover{background:var(--pn2)}
.fxn b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fxn small{color:var(--mu);font-size:11px}
.fxtrack{height:12px;background:#0b1118;border-radius:99px;overflow:hidden}
.fxfill{display:block;height:100%;background:rgba(246,173,59,.75);border-radius:99px;overflow:hidden}.fxfill i{display:block;height:100%;background:var(--teal)}
.fxv{text-align:right}.fxv b{display:block;font-size:13px;font-variant-numeric:tabular-nums}.fxv small{color:var(--mu);font-size:11px}
.fxtw{overflow-x:auto}.fxt{width:100%;border-collapse:collapse}
.fxt th{font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:var(--mu);text-align:left;padding:10px 14px;background:#0f1620;border-bottom:1px solid var(--bd);font-weight:600;white-space:nowrap}
.fxt td{padding:9px 14px;border-bottom:1px solid #1a2532;font-size:13px;vertical-align:middle;white-space:nowrap}
.fxt td small{display:block;color:var(--mu);font-size:11px}.fxt .n{text-align:right;font-variant-numeric:tabular-nums}.fxt .mu{color:var(--mu)}
.fxt tbody tr:hover td{background:var(--pn2)}
.fxt tr.fxy td{background:#0f1620;color:var(--teal);font-weight:700;font-size:13px;padding:8px 14px}.fxt tr.fxy td small{display:inline;margin-left:12px;font-weight:400;color:var(--mu)}
.fxacts{white-space:nowrap}.fxacts .ib{margin-left:4px}.ib{background:none;border:1px solid transparent;color:var(--mu);border-radius:7px;padding:5px 9px;font:inherit;font-size:12px;cursor:pointer}.ib.del:hover{color:var(--r);border-color:#5a2a30}
.fxp{display:flex;align-items:center;gap:8px;min-width:130px}.fxp .vmbar{flex:1}.fxp span{font-size:12px;color:var(--mu);width:44px;text-align:right}
@media(max-width:1100px){.vmcards,.vmrow2,.vmcols{grid-template-columns:1fr}}`;
  document.head.appendChild(css);
})();
