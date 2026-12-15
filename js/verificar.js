/*
 * Plataforma PASEP — conferência pública de documentos (verificar.html).
 *
 * O QR code dos relatórios e das CIs aponta para verificar.html#<código>, em que o código é o SHA-256 do conteúdo
 * do documento. A página lê, sem login, o registro pasep/{ente}/autenticidade/{código} que a plataforma gravou na
 * emissão, refaz o SHA-256 do conteúdo registrado e dos signatários e mostra o documento para comparar com o papel.
 * Nos documentos assinados com login, lê também pasep/{ente}/assinaturas/{código}, que só a conta de quem assina consegue gravar
 * (na CI, o código do documento; nos relatórios e nas peças do processo, o código da assinatura de cada signatário).
 * As regras do Firestore só deixam ler um registro pelo código exato (sem listar os demais).
 */
(function () {
  'use strict';

  const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';
  const CONF = window.PASEP_NUVEM || {};
  const ENTE = /^[\w-]{1,60}$/.test(CONF.ente || '') ? CONF.ente : 'principal';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hexG = (h) => h.match(/.{1,8}/g).join(' ');
  /* método de login gravado na assinatura (conferido pelas regras com o token de quem assinou) */
  const via = (p) => (p === 'google.com' ? 'com login na conta Google' : /^(password|emailLink)$/.test(p || '') ? 'com login por link enviado ao e-mail' : 'com login próprio na plataforma');
  const quando = (d) => (d ? d.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' }) : 'data não informada');

  async function sha256(t) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Este navegador não calcula o SHA-256 (abra a página pelo endereço https).');
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  let banco = null;
  function abrirBanco() {
    return (banco ||= (async () => {
      const cfg = CONF.firebaseConfig;
      if (!cfg || !cfg.apiKey || !cfg.projectId) throw { code: 'sem-config' };
      const app = await import(SDK + 'firebase-app.js'), fs = await import(SDK + 'firebase-firestore.js');
      return { fs, db: fs.getFirestore(app.initializeApp(cfg, 'conferencia')) };
    })().catch((e) => { banco = null; throw e; }));
  }

  /* ------------------------------------------------------------ documento registrado */

  function celula(c) { return c && typeof c === 'object' ? c : { t: c }; }
  function tabela(sc) {
    return '<table><thead><tr>' + sc.cols.map((c) => `<th${c.r ? ' class="r"' : ''}>${esc(c.t)}</th>`).join('') + '</tr></thead><tbody>' +
      sc.rows.map((r) => { let ci = 0; return `<tr${r.k ? ` class="k-${esc(r.k)}"` : ''}>` + r.c.map((x) => { const o = celula(x), col = sc.cols[ci]; ci += o.cs || 1; return `<td${o.cs ? ` colspan="${Number(o.cs)}"` : ''}${col && col.r && !o.cs ? ' class="r"' : ''}>${esc(o.t)}</td>`; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>';
  }
  function relatorio(c) {
    const [ente, linha, tit, sub, secs] = c;
    return `<div class="rh"><b>${esc(ente)}</b><span>${esc(linha)}</span></div><h3>${esc(tit)}</h3><p class="rs">${esc(sub)}</p>` +
      (secs || []).map((sc) => `<h4>${esc(sc.h)}</h4>${sc.cols ? tabela(sc) : ''}${sc.p ? `<p>${esc(sc.p)}</p>` : ''}${sc.lista ? `<ul>${sc.lista.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`).join('');
  }
  function ci(c) {
    const [, ente, cnpj, tit, data, de, para, assunto, voc, pars, sig] = c;
    return `<div class="rh"><b>${esc(ente)}</b><span>CNPJ ${esc(cnpj)}</span></div><div class="ci"><p><b>${esc(tit)}</b></p><p class="dir">${esc(data)}</p>` +
      `<p>${esc(de)}<br>${esc(para)}<br><b>${esc(assunto)}</b></p>${voc ? `<p>${esc(voc)}</p>` : ''}${(pars || []).map((p) => `<p class="par">${esc(p)}</p>`).join('')}` +
      `<p>Atenciosamente,</p><p><b>${esc(String(sig[0] || '').toUpperCase())}</b>${sig[1] ? '<br>' + esc(sig[1]) : ''}${sig[2] ? '<br>' + esc(sig[2]) : ''}</p></div>`;
  }

  /* ------------------------------------------------------------ conferência */

  function selo(tipo, titulo, texto) { return `<div class="selo ${tipo}"><b>${esc(titulo)}</b>${texto ? `<span>${texto}</span>` : ''}</div>`; }

  let deAss = null; // código da assinatura de um signatário digitado no lugar do código do documento
  async function conferir(h) {
    const res = $('#res');
    $('#cod').value = hexG(h);
    res.innerHTML = '<p class="nota">Consultando o registro…</p>';
    let d, laErro = false;
    const las = {};
    try {
      const { fs, db } = await abrirBanco();
      const s = await fs.getDoc(fs.doc(db, 'pasep', ENTE, 'autenticidade', h));
      if (!s.exists()) {
        /* código da assinatura com login de um signatário (relatórios e peças do processo): leva ao documento assinado */
        try {
          const a = await fs.getDoc(fs.doc(db, 'pasep', ENTE, 'assinaturas', h)), ad = a.exists() ? a.data() : null;
          if (ad && /^[0-9a-f]{64}$/.test(ad.h || '') && ad.h !== h) { deAss = { de: h, para: ad.h, nome: ad.nome || '' }; location.replace('#' + ad.h); return; }
        } catch (e) { /* segue: código não encontrado */ }
        res.innerHTML = selo('erro', 'Código não encontrado', 'Nenhum documento da Plataforma PASEP foi registrado com este código. Confira se o código tem os 64 caracteres impressos. Documentos emitidos sem a nuvem, ou antes da conferência por QR code, são conferidos na própria plataforma.');
        return;
      }
      d = s.data();
      const ids = [...new Set([h, ...(d.assinaturas || []).filter((x) => x && x.login && /^[0-9a-f]{64}$/.test(x.doc || '')).map((x) => x.doc)])];
      await Promise.all(ids.map(async (id) => { try { const a = await fs.getDoc(fs.doc(db, 'pasep', ENTE, 'assinaturas', id)); if (a.exists()) las[id] = a.data(); } catch (e) { laErro = true; } }));
    } catch (e) {
      const c = String((e && e.code) || '');
      res.innerHTML = c === 'sem-config' ? selo('erro', 'Conferência indisponível', 'A página ainda não foi configurada com o projeto do município.')
        : /permission/.test(c) ? selo('aviso', 'Conferência pública ainda não liberada', 'O município ainda não publicou a regra que libera a consulta pública dos documentos. Tente novamente mais tarde.')
        : /unavailable|offline|network/i.test(c + ' ' + ((e && e.message) || '')) ? selo('aviso', 'Sem conexão', 'Não foi possível consultar o registro. Verifique a internet e tente de novo.')
        : selo('erro', 'Não foi possível conferir', esc((e && e.message) || 'Erro desconhecido.'));
      return;
    }

    let conteudo = null;
    try { conteudo = JSON.parse(d.conteudo); } catch (e) { /* tratado abaixo */ }
    const integro = !!conteudo && (await sha256(d.conteudo)) === h;
    if (!integro) { res.innerHTML = selo('erro', 'Registro inconsistente', 'O conteúdo registrado não corresponde ao código. Não use este documento sem confirmar com o setor de contabilidade.'); return; }

    const isCI = d.tipo === 'ci';
    const sigs = await Promise.all((d.assinaturas || []).map(async (s) => {
      const base = isCI ? [h, 'CI', s.nome, s.cargo, s.ato] : [h, s.papel, s.nome, s.crc];
      return { ...s, ok: !!s.hash && (await sha256(base.map((x) => x ?? '').join('|'))) === s.hash };
    }));
    const emitido = d.emitidoEm && typeof d.emitidoEm.toDate === 'function' ? d.emitidoEm.toDate() : null;
    const subst = d.substituidoPor && /^[0-9a-f]{64}$/.test(d.substituidoPor) ? d.substituidoPor : '';
    const substEm = d.substituidoEm && typeof d.substituidoEm.toDate === 'function' ? d.substituidoEm.toDate() : null;
    const ente = isCI ? `${conteudo[1]} · CNPJ ${conteudo[2]}` : `${conteudo[0]} · ${conteudo[1]}`;
    /* assinatura com login: gravada pela própria conta de quem assina, com a hora do servidor (na CI, no código do documento; nos demais, no código de cada signatário) */
    const emDe = (a) => (a && a.em && typeof a.em.toDate === 'function' ? a.em.toDate() : null);
    const la = las[h];
    if (la && !sigs.some((s) => s.login && (s.doc || h) === h && s.nome === la.nome)) sigs.push({ papel: la.papel || 'Signatário da CI', nome: la.nome, cargo: la.cargo, ato: la.ato, login: true, ok: null });
    const daSig = (s) => { const a = s.login ? las[s.doc || h] : null; return a && a.nome === s.nome && (!a.h || a.h === h) ? a : null; };
    const pedeLogin = sigs.some((s) => s.login), loginOk = pedeLogin && sigs.filter((s) => s.login).every((s) => !!daSig(s));
    const feitas = sigs.map(daSig).filter(Boolean);
    const estadoLogin = (s) => { if (!s.login) return ''; const a = daSig(s);
      return a ? `<span class="conf ok">Assinada ${esc(via(a.provedor))} em ${esc(quando(emDe(a)))}</span>`
        : laErro ? '<span class="conf no">Não foi possível consultar a assinatura com login agora</span>' : '<span class="conf no">Assinatura com login não encontrada</span>'; };

    const nota = deAss && deAss.para === h ? `<p class="nota" style="margin-bottom:10px">O código ${esc(hexG(deAss.de).slice(0, 17))}… é o da assinatura de ${esc(deAss.nome)}; abaixo, o documento assinado.</p>` : '';
    deAss = null;
    res.innerHTML = nota +
      (pedeLogin && !loginOk ? selo('aviso', laErro ? 'Assinatura não conferida' : 'Assinatura não confirmada', laErro ? 'O documento está registrado, mas não foi possível consultar a assinatura com login agora. Tente de novo mais tarde.' : 'O documento foi registrado pela plataforma, mas falta a assinatura com login de quem assina. Não o considere assinado sem confirmar com o setor de contabilidade.')
        : subst ? selo('aviso', 'Documento autêntico, mas substituído', `Este documento foi emitido pela plataforma, mas houve uma emissão posterior do mesmo documento em ${esc(quando(substEm))}. <a href="#${subst}">Conferir a emissão mais recente</a>.`)
        : selo('ok', 'Documento autêntico', 'O código confere com o registro gravado pela Plataforma PASEP na emissão. Compare os dados abaixo com o documento que você tem em mãos: os valores devem ser iguais.')) +
      `<section class="sheet" style="margin-top:16px"><dl>
        <dt>Documento</dt><dd>${esc(d.titulo)}</dd>
        <dt>Ente</dt><dd>${esc(ente)}</dd>
        <dt>Emitido em</dt><dd>${esc(quando(emitido))}</dd>${feitas.map((a) => `
        <dt>Assinado em</dt><dd>${esc(quando(emDe(a)))}, por ${esc(a.nome)}, ${esc(via(a.provedor))}</dd>`).join('')}
        <dt>Situação</dt><dd>${subst ? 'Substituído por emissão posterior' : 'Emissão vigente'}</dd>
      </dl></section>` +
      `<section class="sheet" style="margin-top:16px"><h2>Assinaturas eletrônicas</h2>${sigs.length ? `<ul class="ass">${sigs.map((s) => `<li><b>${esc(s.nome)}</b>${isCI ? (s.cargo ? ' · ' + esc(s.cargo) : '') + (s.ato ? `<br><span class="nota">${esc(s.ato)}</span>` : '') : (s.crc ? ' · ' + esc(/^CRC/i.test(s.crc) ? s.crc : 'CRC ' + s.crc) : '') + `<br><span class="nota">${esc(s.papel)}</span>`}${estadoLogin(s)}${s.hash ? `<code>${esc(s.hash)}</code><span class="conf ${s.ok ? 'ok' : 'no'}">${s.ok ? 'Hash da assinatura confere' : 'Hash da assinatura não confere'}</span>` : ''}</li>`).join('')}</ul>` : '<p class="nota">O documento foi emitido sem signatário informado.</p>'}</section>` +
      `<section class="sheet" style="margin-top:16px"><h2>Conteúdo registrado</h2><div class="doc">${isCI ? ci(conteudo) : relatorio(conteudo)}</div><p class="cod nota" style="margin-top:10px">Código de verificação: <code>${hexG(h)}</code></p></section>`;
    document.title = `${pedeLogin && !loginOk ? 'Assinatura não confirmada' : subst ? 'Substituído' : 'Autêntico'}: ${d.titulo} · Plataforma PASEP`;
  }

  function lerHash() {
    const t = decodeURIComponent(location.hash.slice(1)).toLowerCase().replace(/[^0-9a-f]/g, '');
    if (!t) { $('#res').innerHTML = ''; return; }
    if (t.length !== 64) { $('#res').innerHTML = selo('erro', 'Código incompleto', `O código tem 64 caracteres (algarismos e letras de a a f); foram informados ${t.length}.`); return; }
    conferir(t).catch((e) => { $('#res').innerHTML = selo('erro', 'Não foi possível conferir', esc((e && e.message) || 'Erro desconhecido.')); });
  }

  $('#f').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const t = $('#cod').value.toLowerCase().replace(/[^0-9a-f]/g, '');
    if (location.hash.slice(1) === t) lerHash(); else location.hash = t;
  });
  addEventListener('hashchange', lerHash);
  lerHash();
})();
