/*
 * Plataforma PASEP — conexão com o Firebase (Google).
 *
 * Login com a conta Google ou com um link de acesso enviado ao e-mail (para quem não tem conta Google), e dados no
 * Cloud Firestore, atualizados em tempo real entre os computadores e guardados
 * no aparelho quando estiver sem internet (cache persistente do Firestore). Um documento por exercício:
 *   pasep/{ente}/exercicios/{ano} = { ano, json, salvoEm, salvoPor }
 * Quem pode ler e gravar é definido pelas regras do Firestore (lista de e-mails), geradas na tela de regras.
 *
 * Conferência pública por QR code: cada relatório ou CI emitido fica em pasep/{ente}/autenticidade/{código}, que
 * qualquer pessoa lê pelo código (página verificar.html), e quem emitiu fica em pasep/{ente}/emissoes/{código}, só para a equipe.
 *
 * Assinatura da CI com login: quem assina entra com o próprio login e grava pasep/{ente}/assinaturas/{código}
 * = { nome, cargo, ato, uid, provedor, em, ... }. As regras só deixam essa conta criar a assinatura, com o nome dela, o
 * método de login do token (Google ou link no e-mail) e a hora do servidor; ninguém altera nem apaga. A equipe acompanha
 * as assinaturas do exercício; o público lê uma pelo código.
 *
 * Expõe window.PasepNuvem, usado pelo index.html: iniciar(), ouvir(), gravar(), anos(), lerDoc(), gravarDoc(),
 * registrarEmissao(), lerAutenticidade(), assinar(), ouvirAssinaturas(), lerAssinatura(), regrasAssinatura(), assinantes(), info(), sair(),
 * mostrarRegras(), trocarConfig(), usarNuvem() e regras(). Antes de liberar a plataforma, mostra em #porta a
 * configuração, o login e as regras, se faltarem. Quem preferir pode usar a plataforma só no navegador.
 */
(function () {
  'use strict';

  const VERSAO_SDK = '12.19.0';
  const BASE_SDK = 'https://www.gstatic.com/firebasejs/' + VERSAO_SDK + '/';
  const CHAVE_CFG = 'pasep:firebase';
  const CHAVE_EMAILS = 'pasep:emails';
  const CHAVE_ASSINANTES = 'pasep:assinantes';
  const CHAVE_LINK = 'pasep:linkEmail';
  const CHAVE_MODO = 'pasep:modo';
  const CAMPOS = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
  const CONF_SITE = window.PASEP_NUVEM || {};
  const ENTE = /^[\w-]{1,60}$/.test(CONF_SITE.ente || '') ? CONF_SITE.ente : 'principal';

  let fb = null;        // {m: módulos do SDK, app, auth, fs, cfg}
  let usuario = null;
  let promessa = null;

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ler = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const gravarLocal = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
  const MARCA = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#141311"/><path d="M12 50.5h40" stroke="#e7e4df" stroke-opacity=".4" stroke-width="1.5"/><rect x="14" y="34" width="9" height="16" fill="#a39b92"/><rect x="14" y="27" width="9" height="7" fill="#e2553b"/><rect x="27.5" y="28" width="9" height="22" fill="#a39b92"/><rect x="27.5" y="19" width="9" height="9" fill="#e2553b"/><rect x="41" y="22" width="9" height="28" fill="#a39b92"/><rect x="41" y="11" width="9" height="11" fill="#e2553b"/></svg>';
  const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  /* ------------------------------------------------------------ configuração do projeto */

  /** firebaseConfig em uso: o colado neste aparelho ou o publicado em js/nuvem-config.js. */
  function config() {
    const local = ler(CHAVE_CFG, null);
    if (local && local.apiKey && local.projectId) return local;
    const site = CONF_SITE.firebaseConfig;
    return site && site.apiKey && site.projectId ? site : null;
  }
  function origemConfig() {
    const local = ler(CHAVE_CFG, null);
    if (local && local.apiKey) return 'aparelho';
    return CONF_SITE.firebaseConfig && CONF_SITE.firebaseConfig.apiKey ? 'site' : null;
  }
  /** Lê o objeto firebaseConfig colado do console (JSON ou o trecho em JavaScript). */
  function lerConfig(texto) {
    const cfg = {};
    String(texto || '').replace(/["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g, (t, k, v) => { if (CAMPOS.includes(k)) cfg[k] = v.trim(); return t; });
    if (!cfg.apiKey || !cfg.authDomain || !cfg.projectId || !cfg.appId) throw new Error('Configuração incompleta: copie o objeto firebaseConfig inteiro (apiKey, authDomain, projectId e appId).');
    return cfg;
  }

  const limparEmail = (e) => String(e || '').trim().toLowerCase().replace(/['"\\\s]/g, '');
  const emailValido = (e) => /^[^@\s'"\\]+@[^@\s'"\\]+\.[^@\s'"\\]+$/.test(e);
  /** Literal de texto nas regras do Firestore; fora do ASCII vai como \uXXXX (o compilador das regras toma o apóstrofo tipográfico por aspas). */
  const literal = (t) => "'" + String(t).replace(/[\\']/g, (c) => '\\' + c).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + "'";
  /** Quem assina com o próprio login: [{email, nome, papel}] válidos, sem repetir o par e-mail e nome
   *  (a mesma pessoa pode assinar a CI e os relatórios; os papéis de um mesmo par vão juntos). */
  // 'Signatário da CI' → 'signatário da CI' (só a inicial; preserva siglas)
  const minusc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  function listaAssinantes(as) {
    const l = [];
    for (const a of as || []) {
      const x = { email: limparEmail(a && a.email), nome: String((a && a.nome) || '').trim(), papel: String((a && a.papel) || '').trim() };
      if (!emailValido(x.email) || !x.nome) continue;
      const ja = l.find((y) => y.email === x.email && y.nome === x.nome);
      if (!ja) l.push(x); else if (x.papel && !ja.papel.split(', ').includes(x.papel)) ja.papel = ja.papel ? ja.papel + ', ' + x.papel : x.papel;
    }
    return l;
  }

  /** Regras de segurança:
   *  - equipe: só os e-mails liberados, com login verificado (conta Google ou link no e-mail), leem e gravam as apurações;
   *  - assinatura com login: só a conta de quem assina cria a assinatura, com o próprio nome, o método de login do token e a
   *    hora do servidor; ninguém altera nem apaga;
   *  - conferência pública: qualquer pessoa lê um registro (e a assinatura) pelo código, sem poder listar os demais.
   *  Quem assina entra automaticamente na equipe, para ler a apuração que assina. */
  function regras(emails, assinantes) {
    const ass = listaAssinantes(assinantes);
    const equipe = [...new Set([...(emails || []).map(limparEmail), ...ass.map((a) => a.email)].filter(emailValido))];
    const lista = (equipe.length ? equipe : ['seu-email@gmail.com']).map(literal).join(', ');
    const quem = ass.length
      ? '      return request.auth != null\n' +
        '        && request.auth.token.email_verified == true\n' +
        '        && (' + ass.map((a) => '\n          (request.auth.token.email.lower() == ' + literal(a.email) + ' && request.resource.data.nome == ' + literal(a.nome) + ')').join(' ||') + '\n        );\n'
      : '      return false; // ninguém assina com login: defina os e-mails em Parâmetros (CI e assinaturas dos relatórios)\n';
    return "rules_version = '2';\n" +
      'service cloud.firestore {\n' +
      '  match /databases/{database}/documents {\n' +
      '    // Equipe da Plataforma PASEP: só estes e-mails (login verificado: conta Google ou link no e-mail) leem e gravam as apurações.\n' +
      '    function equipe() {\n' +
      '      return request.auth != null\n' +
      '        && request.auth.token.email_verified == true\n' +
      '        && request.auth.token.email.lower() in [' + lista + '];\n' +
      '    }\n' +
      '    // Assinatura com o próprio login (CI, relatórios e peças do processo): só estas contas assinam, cada uma com o seu nome.\n' +
      '    function assinante() {\n' + quem +
      '    }\n' +
      '    match /pasep/{ente} {\n' +
      '      allow read, write: if equipe();\n' +
      '    }\n' +
      '    // Apurações, timbrado e registros das emissões (as assinaturas têm regra própria, logo abaixo).\n' +
      '    match /pasep/{ente}/{colecao}/{documento=**} {\n' +
      "      allow read, write: if equipe() && colecao != 'assinaturas';\n" +
      '    }\n' +
      '    // Assinaturas com login: quem assina cria a sua, com o método de login e a hora do servidor; ninguém altera nem apaga.\n' +
      '    // A equipe consulta as do exercício; qualquer pessoa lê uma pelo código, na conferência pública.\n' +
      '    match /pasep/{ente}/assinaturas/{codigo} {\n' +
      "      allow get: if codigo.matches('^[0-9a-f]{64}$');\n" +
      '      allow list: if equipe();\n' +
      '      allow create: if assinante()\n' +
      "        && codigo.matches('^[0-9a-f]{64}$')\n" +
      "        && request.resource.data.keys().hasOnly(['v', 'tipo', 'ano', 'chave', 'titulo', 'nome', 'cargo', 'ato', 'dt', 'anexos', 'h', 'papel', 'crc', 'uid', 'provedor', 'em'])\n" +
      '        && request.resource.data.uid == request.auth.uid\n' +
      '        && request.resource.data.provedor == request.auth.token.firebase.sign_in_provider\n' +
      '        && request.resource.data.em == request.time;\n' +
      '    }\n' +
      '    // Conferência pública dos relatórios e das CIs pelo QR code: lê um registro pelo código, sem listar os demais.\n' +
      '    match /pasep/{ente}/autenticidade/{codigo} {\n' +
      "      allow get: if codigo.matches('^[0-9a-f]{64}$');\n" +
      '    }\n' +
      '  }\n' +
      '}\n';
  }

  /* ------------------------------------------------------------ telas de acesso */

  function porta(html) {
    const p = $('#porta'); if (!p) return;
    p.innerHTML = `<div class="porta-in"><div class="porta-marca">${MARCA}<div><b>Plataforma PASEP</b><span>Apuração da contribuição para o PASEP · Lei 9.715/1998</span></div></div>${html}</div>`;
    p.hidden = false; document.documentElement.classList.add('locked'); p.scrollTop = 0;
  }
  function fecharPorta() { const p = $('#porta'); if (!p) return; p.hidden = true; p.innerHTML = ''; document.documentElement.classList.remove('locked'); }
  function erroTexto(e, link) {
    const c = String((e && e.code) || '');
    if (link && c === 'auth/operation-not-allowed') return 'O login por link no e-mail não está ativado. No console do Firebase, em Authentication › Método de login, ative E-mail/senha e, dentro dele, Link do e-mail (login sem senha).';
    const T = {
      'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de concluir o login.',
      'auth/cancelled-popup-request': 'O login foi cancelado. Tente de novo.',
      'auth/unauthorized-domain': `Este endereço (${location.hostname}) não está autorizado no Firebase. Em Authentication › Configurações › Domínios autorizados, adicione-o.`,
      'auth/unauthorized-continue-uri': `Este endereço (${location.hostname}) não está autorizado no Firebase. Em Authentication › Configurações › Domínios autorizados, adicione-o.`,
      'auth/invalid-email': 'O e-mail não é válido ou não é o mesmo para o qual o link foi enviado.',
      'auth/missing-email': 'Digite o e-mail.',
      'auth/invalid-action-code': 'Este link de acesso já foi usado ou não vale mais. Peça um novo.',
      'auth/expired-action-code': 'Este link de acesso expirou. Peça um novo.',
      'auth/quota-exceeded': 'O Firebase atingiu o limite diário de e-mails com link de acesso (no plano gratuito, 5 por dia). Tente amanhã ou entre com Google.',
      'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
      'auth/operation-not-allowed': 'O login com Google não está ativado. Em Authentication › Método de login, ative o Google.',
      'auth/network-request-failed': 'Sem internet para entrar. Verifique a conexão.',
      'auth/invalid-api-key': 'A chave da API do firebaseConfig está errada. Cole a configuração de novo.',
      'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'A chave da API do firebaseConfig está errada. Cole a configuração de novo.',
    };
    return T[c] || (e && e.message) || 'Algo deu errado.';
  }

  /** Espera o usuário escolher usar a plataforma só neste navegador. */
  let escolherLocal = null;
  function botaoLocal() { return '<button type="button" id="nv-local">Usar só neste navegador</button>'; }
  function ligarLocal() {
    const b = $('#nv-local'); if (!b) return;
    b.onclick = () => { gravarLocal(CHAVE_MODO, 'local'); fecharPorta(); if (escolherLocal) escolherLocal({ modo: 'local' }); else location.reload(); };
  }

  function telaConfig(trocando) {
    const atual = config();
    porta(`<section class="sheet">
      <h1>Conectar ao Firebase</h1>
      <p class="note">As apurações ficam no Cloud Firestore de um projeto Firebase só do PASEP (plano gratuito). Faça isto uma vez; depois, qualquer computador entra com o e-mail liberado (conta Google ou link no e-mail).</p>
      <ol>
        <li>Abra <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">console.firebase.google.com</a> e crie um projeto (por exemplo, <code>pasep-corumba</code>). O Google Analytics pode ficar desligado.</li>
        <li><b>Authentication</b>: toque em <b>Vamos começar</b>, abra <b>Método de login</b> e ative o <b>Google</b>. Para quem não tem conta Google, ative também <b>E-mail/senha</b> com a opção <b>Link do e-mail (login sem senha)</b>.</li>
        <li>Ainda em Authentication, <b>Configurações › Domínios autorizados</b>: adicione <code>${esc(location.hostname || 'o endereço da plataforma')}</code>.</li>
        <li><b>Firestore Database</b>: crie o banco (edição Standard, local <code>southamerica-east1</code> São Paulo, modo de produção).</li>
        <li><b>Configurações do projeto › Geral › Seus aplicativos</b>: toque em <code>&lt;/&gt;</code> (Web), dê um apelido, toque em <b>Registrar app</b> e copie o objeto <code>firebaseConfig</code>.</li>
        <li>Cole abaixo e toque em <b>Salvar e continuar</b>. Para valer em todos os computadores sem colar de novo, publique-o em <code>js/nuvem-config.js</code> no GitHub.</li>
      </ol>
      <label for="nv-cfg">firebaseConfig</label>
      <textarea id="nv-cfg" rows="9" spellcheck="false" placeholder="const firebaseConfig = {&#10;  apiKey: &quot;...&quot;,&#10;  authDomain: &quot;...&quot;,&#10;  projectId: &quot;...&quot;,&#10;  ...&#10;};">${atual && trocando ? esc(JSON.stringify(atual, null, 2)) : ''}</textarea>
      <p class="err" id="nv-err" role="alert"></p>
      <div class="acts"><button type="button" class="pri" id="nv-salvar">Salvar e continuar</button>${trocando ? '<button type="button" id="nv-voltar">Voltar à plataforma</button>' : botaoLocal()}${trocando && origemConfig() === 'aparelho' ? '<button type="button" class="danger" id="nv-limpar">Apagar deste aparelho</button>' : ''}</div>
      ${trocando ? '' : '<p class="note">“Usar só neste navegador” guarda os dados apenas neste computador, como na versão em arquivo único. Dá para conectar depois em Parâmetros › Nuvem.</p>'}
    </section>`);
    $('#nv-salvar').onclick = () => {
      try { const cfg = lerConfig($('#nv-cfg').value); gravarLocal(CHAVE_CFG, cfg); gravarLocal(CHAVE_MODO, null); location.reload(); }
      catch (e) { $('#nv-err').textContent = e.message; }
    };
    if ($('#nv-voltar')) $('#nv-voltar').onclick = fecharPorta;
    if ($('#nv-limpar')) $('#nv-limpar').onclick = () => { gravarLocal(CHAVE_CFG, null); location.reload(); };
    ligarLocal();
  }

  function telaLogin(msg) {
    porta(`<section class="sheet">
      <h1>Entrar</h1>
      <p class="note">Entre com a conta Google ou receba um link de acesso no e-mail. Só os e-mails liberados nas regras de acesso do Firestore veem e alteram as apurações.</p>
      <div><button type="button" class="g-btn" id="nv-google">${G}Entrar com Google</button></div>
      <p class="err" id="nv-err" role="alert">${esc(msg || '')}</p>
    </section>
    <section class="sheet">
      <h2>Sem conta Google</h2>
      <p class="note">Digite o seu e-mail e toque em <b>Enviar link de acesso</b>. Abra o e-mail neste mesmo computador e navegador e toque no link: a plataforma abre já com você conectado, sem senha. Depois disso, o login fica guardado neste navegador.</p>
      <label for="nv-email">E-mail</label>
      <input id="nv-email" type="email" autocomplete="email" inputmode="email" spellcheck="false" placeholder="nome@exemplo.gov.br" value="${esc(ler(CHAVE_LINK, '') || '')}">
      <p class="err" id="nv-err-link" role="alert"></p>
      <div class="acts"><button type="button" id="nv-link">Enviar link de acesso</button></div>
      <p class="note">Projeto Firebase: <code>${esc(fb ? fb.cfg.projectId : '')}</code> · <a href="#" id="nv-trocar">trocar configuração</a> · <a href="#" id="nv-sem">usar só neste navegador</a></p>
    </section>`);
    $('#nv-google').onclick = entrar;
    $('#nv-link').onclick = enviarLink;
    $('#nv-email').onkeydown = (e) => { if (e.key === 'Enter') enviarLink(); };
    $('#nv-trocar').onclick = (e) => { e.preventDefault(); telaConfig(true); };
    $('#nv-sem').onclick = (e) => { e.preventDefault(); gravarLocal(CHAVE_MODO, 'local'); location.reload(); };
  }

  async function entrar() {
    const prov = new fb.m.auth.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    const err = $('#nv-err'); if (err) err.textContent = '';
    try { await fb.m.auth.signInWithPopup(fb.auth, prov); }
    catch (e) {
      const c = String(e && e.code);
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(c)) { await fb.m.auth.signInWithRedirect(fb.auth, prov); return; }
      if (err) err.textContent = erroTexto(e);
    }
  }

  /* ------------------------------------------------------------ link de acesso no e-mail (sem senha) */

  /** Endereço da plataforma, sem parâmetros: é para onde o link do e-mail volta. */
  const enderecoApp = () => location.href.split(/[?#]/)[0];
  async function enviarLink() {
    const campo = $('#nv-email'), err = $('#nv-err-link'), b = $('#nv-link');
    const email = limparEmail(campo && campo.value);
    if (!emailValido(email)) { err.textContent = 'Digite um e-mail válido.'; return; }
    err.textContent = ''; b.disabled = true; b.textContent = 'Enviando…';
    try {
      await fb.m.auth.sendSignInLinkToEmail(fb.auth, email, { url: enderecoApp(), handleCodeInApp: true });
      gravarLocal(CHAVE_LINK, email);
      telaLinkEnviado(email);
    } catch (e) { err.textContent = erroTexto(e, true); b.disabled = false; b.textContent = 'Enviar link de acesso'; }
  }
  function telaLinkEnviado(email) {
    porta(`<section class="sheet">
      <h1>Confira o seu e-mail</h1>
      <p class="note">Enviamos um link de acesso para <b>${esc(email)}</b>. Abra o e-mail neste mesmo computador e navegador e toque no link: a plataforma abre já com você conectado.</p>
      <ul class="note"><li>O link vale uma só vez.</li><li>Se não chegar em alguns minutos, procure na caixa de spam ou lixo eletrônico. O remetente é o Firebase (noreply@${esc(fb ? fb.cfg.authDomain : '')}).</li><li>Se abrir o link em outro aparelho ou navegador, a plataforma pede para confirmar o e-mail.</li></ul>
      <div class="acts"><button type="button" id="nv-voltar-login">Voltar</button></div>
    </section>`);
    $('#nv-voltar-login').onclick = () => telaLogin();
  }
  /** Tira do endereço os parâmetros do link (código de uso único). */
  function limparLink() { try { history.replaceState(null, '', enderecoApp() + location.hash); } catch (e) { /* sem history */ } }
  let linkAndamento = false;
  /** Conclui a entrada pelo link do e-mail. Aberto em outro navegador, pede o e-mail (exigência do Firebase, contra links repassados). */
  async function concluirLink(email) {
    linkAndamento = true;
    email = email || ler(CHAVE_LINK, '');
    if (!email) { telaConfirmarEmail(); return; }
    porta(`<section class="sheet"><h1>Entrando…</h1><p class="note">Conferindo o link de acesso de <b>${esc(email)}</b>.</p></section>`);
    try {
      await fb.m.auth.signInWithEmailLink(fb.auth, email, location.href);
      gravarLocal(CHAVE_LINK, null); limparLink();
    } catch (e) {
      linkAndamento = false;
      if (String(e && e.code) === 'auth/invalid-email') { telaConfirmarEmail(erroTexto(e, true)); return; }
      limparLink(); telaLogin(erroTexto(e, true));
    }
  }
  function telaConfirmarEmail(msg) {
    porta(`<section class="sheet">
      <h1>Confirme o seu e-mail</h1>
      <p class="note">O link de acesso foi aberto em outro aparelho ou navegador. Digite o e-mail para o qual ele foi enviado.</p>
      <label for="nv-email">E-mail</label>
      <input id="nv-email" type="email" autocomplete="email" inputmode="email" spellcheck="false" placeholder="nome@exemplo.gov.br">
      <p class="err" id="nv-err" role="alert">${esc(msg || '')}</p>
      <div class="acts"><button type="button" class="pri" id="nv-confirmar">Entrar</button><button type="button" id="nv-cancelar">Cancelar</button></div>
    </section>`);
    const ir = () => { const e = limparEmail($('#nv-email').value); if (!emailValido(e)) { $('#nv-err').textContent = 'Digite um e-mail válido.'; return; } concluirLink(e); };
    $('#nv-confirmar').onclick = ir;
    $('#nv-email').onkeydown = (e) => { if (e.key === 'Enter') ir(); };
    $('#nv-cancelar').onclick = () => { linkAndamento = false; limparLink(); telaLogin(); };
  }

  function telaRegras(voltavel) {
    const meu = (usuario && usuario.email || '').toLowerCase();
    const salvos = ler(CHAVE_EMAILS, []);
    const ass = listaAssinantes(ler(CHAVE_ASSINANTES, []));
    const lista = [meu, ...salvos.filter((e) => e !== meu && !ass.some((a) => a.email === e))].filter(Boolean);
    porta(`<section class="sheet">
      <h1>Liberar o acesso no Firestore</h1>
      <p class="note">${voltavel ? 'Regras para colar no console do Firebase. Para incluir ou tirar alguém, altere a lista de e-mails e publique as regras de novo.' : `O Firebase ainda não liberou o e-mail <b>${esc(meu)}</b>. Publique as regras abaixo uma vez; depois é só entrar.`}</p>
      <label for="nv-emails">E-mails liberados, um por linha (cada pessoa entra com a conta Google ou com o link no e-mail)</label>
      <textarea id="nv-emails" rows="4" spellcheck="false" autocomplete="off" placeholder="contador@gmail.com&#10;assistente@gmail.com">${esc(lista.join('\n'))}</textarea>
      <p class="note">${ass.length ? `Assinam com o próprio login: ${ass.map((a) => `<b>${esc(a.nome)}</b> (${esc(a.email)}${a.papel ? ' · ' + esc(a.papel.split(', ').map(minusc).join(', ')) : ''})`).join('; ')}. Entram na equipe automaticamente; só essas contas conseguem assinar, cada uma com o seu nome. Se mudar um nome ou e-mail em Parâmetros, publique as regras de novo.` : 'Ninguém assina com o próprio login: a CI e os relatórios saem com a assinatura eletrônica por hash. Para exigir o login de quem assina, informe o e-mail dessa pessoa em Parâmetros (Comunicação interna ou Assinaturas dos relatórios) e volte aqui.'}</p>
      <label for="nv-regras">Regras</label>
      <textarea id="nv-regras" rows="13" readonly spellcheck="false"></textarea>
      <ol>
        <li>No <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">console do Firebase</a>, abra <b>Firestore Database</b> e a aba <b>Regras</b>.</li>
        <li>Apague o conteúdo, cole as regras e toque em <b>Publicar</b>.</li>
        <li>Volte aqui e toque em <b>Já publiquei</b>. As outras pessoas entram no mesmo endereço com a conta Google ou com o link de acesso no e-mail.</li>
      </ol>
      <p class="err" id="nv-err" role="alert"></p>
      <div class="acts"><button type="button" class="pri" id="nv-copiar">Copiar regras</button>${voltavel ? '<button type="button" id="nv-voltar">Voltar à plataforma</button>' : '<button type="button" id="nv-de-novo">Já publiquei</button>'}<button type="button" id="nv-sair">Sair e trocar de conta</button></div>
    </section>`);
    const atualizar = () => {
      const es = [...new Set($('#nv-emails').value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s'"]+@[^@\s'"]+\.[^@\s'"]+$/.test(x)))];
      gravarLocal(CHAVE_EMAILS, es);
      $('#nv-regras').value = regras(es, ass);
    };
    $('#nv-emails').oninput = atualizar; atualizar();
    $('#nv-copiar').onclick = () => {
      const t = $('#nv-regras'); const p = navigator.clipboard && navigator.clipboard.writeText(t.value);
      const ok = () => { $('#nv-err').textContent = ''; $('#nv-copiar').textContent = 'Copiado'; };
      if (p) p.then(ok, () => { t.select(); }); else t.select();
    };
    if ($('#nv-voltar')) $('#nv-voltar').onclick = fecharPorta;
    if ($('#nv-de-novo')) $('#nv-de-novo').onclick = () => { const b = $('#nv-de-novo'); b.disabled = true; b.textContent = 'Verificando…'; window.dispatchEvent(new Event('pasep:verificar')); };
    $('#nv-sair').onclick = sair;
  }

  function telaErro(titulo, texto) {
    porta(`<section class="sheet"><h1>${esc(titulo)}</h1><p class="note">${esc(texto)}</p><div class="acts"><button type="button" class="pri" id="nv-recarregar">Tentar de novo</button><button type="button" id="nv-cfg">Configuração do Firebase</button>${botaoLocal()}</div></section>`);
    $('#nv-recarregar').onclick = () => location.reload();
    $('#nv-cfg').onclick = () => telaConfig(true);
    ligarLocal();
  }

  /* ------------------------------------------------------------ banco: um documento por exercício */

  function codigo(e) { return String((e && e.code) || 'unavailable').replace(/^firestore\//, '').replace(/-/g, '_'); }
  function erroDb(e) { return { code: codigo(e), message: (e && e.message) || '' }; }
  const refAno = (ano) => fb.m.fs.doc(fb.fs, 'pasep', ENTE, 'exercicios', String(ano));

  /** Acompanha o exercício: cb({existe, json, salvoEm, salvoPor, pendente, doCache}) a cada mudança. Devolve a função que para. */
  function ouvir(ano, cb, erro) {
    return fb.m.fs.onSnapshot(refAno(ano), { includeMetadataChanges: true }, (s) => {
      const existe = s.exists(); const d = existe ? s.data() : {};
      const ts = d.salvoEm && typeof d.salvoEm.toDate === 'function' ? d.salvoEm.toDate() : null;
      cb({ existe: existe && typeof d.json === 'string', json: d.json || '', salvoEm: ts, salvoPor: d.salvoPor || '', pendente: s.metadata.hasPendingWrites, doCache: s.metadata.fromCache });
    }, (e) => { if (erro) erro(erroDb(e)); });
  }
  /** Grava o exercício; sem internet, fica na fila do Firestore e a promessa só termina quando o servidor confirmar. */
  function gravar(ano, json) {
    const fs = fb.m.fs;
    return fs.setDoc(refAno(ano), { ano: Number(ano), json, salvoEm: fs.serverTimestamp(), salvoPor: (usuario && usuario.email) || '' })
      .catch((e) => { throw erroDb(e); });
  }
  /* Documentos de configuração do ente (ex.: o timbrado da CI): pasep/{ente}/config/{nome} = { json, salvoEm, salvoPor } */
  const refDoc = (nome) => fb.m.fs.doc(fb.fs, 'pasep', ENTE, 'config', String(nome));
  /** Lê um documento de configuração: {existe, json}. json vazio indica que foi retirado. */
  async function lerDoc(nome) {
    try { const s = await fb.m.fs.getDoc(refDoc(nome)); const d = s.exists() ? s.data() : {}; return { existe: s.exists(), json: typeof d.json === 'string' ? d.json : '' }; }
    catch (e) { throw erroDb(e); }
  }
  /** Grava um documento de configuração (json vazio = retirado). */
  function gravarDoc(nome, json) {
    const fs = fb.m.fs;
    return fs.setDoc(refDoc(nome), { json: json || '', salvoEm: fs.serverTimestamp(), salvoPor: (usuario && usuario.email) || '' })
      .catch((e) => { throw erroDb(e); });
  }
  /* Conferência pública: registro de cada emissão, pelo código de verificação (SHA-256 do conteúdo). */
  const refAut = (h) => fb.m.fs.doc(fb.fs, 'pasep', ENTE, 'autenticidade', String(h));
  /** Registra a emissão r = {h, tipo, titulo, ano, chave, conteudo, assinaturas}; a anterior do mesmo documento fica marcada como substituída. */
  const dadosAut = (r, em) => ({ v: 1, tipo: r.tipo, titulo: r.titulo, ano: Number(r.ano), chave: r.chave, conteudo: r.conteudo, assinaturas: r.assinaturas || [], emitidoEm: em, substituidoPor: '' });
  const dadosEmissao = (r, em) => ({ tipo: r.tipo, titulo: r.titulo, ano: Number(r.ano), chave: r.chave, emitidoEm: em, emitidoPor: (usuario && usuario.email) || '' });
  function registrarEmissao(r, anterior) {
    const fs = fb.m.fs, b = fs.writeBatch(fb.fs), em = fs.serverTimestamp();
    b.set(refAut(r.h), dadosAut(r, em));
    b.set(fs.doc(fb.fs, 'pasep', ENTE, 'emissoes', String(r.h)), dadosEmissao(r, em));
    const p = b.commit();
    if (anterior && anterior !== r.h) p.then(() => fs.updateDoc(refAut(anterior), { substituidoPor: r.h, substituidoEm: fs.serverTimestamp() })).catch(() => { /* a anterior pode não estar registrada */ });
    return p.catch((e) => { throw erroDb(e); });
  }
  /** Lê o registro de uma emissão: {existe, titulo, emitidoEm, substituidoPor, substituidoEm}. */
  async function lerAutenticidade(h) {
    try {
      const s = await fb.m.fs.getDoc(refAut(h)); if (!s.exists()) return { existe: false };
      const d = s.data(); return { existe: true, titulo: d.titulo || '', emitidoEm: dataDe(d.emitidoEm), substituidoPor: d.substituidoPor || '', substituidoEm: dataDe(d.substituidoEm) };
    } catch (e) { throw erroDb(e); }
  }
  /* Assinatura com login: pasep/{ente}/assinaturas/{código}, criada só pela conta de quem assina (regras do Firestore). */
  const refAss = (h) => fb.m.fs.doc(fb.fs, 'pasep', ENTE, 'assinaturas', String(h));
  const dataDe = (x) => (x && typeof x.toDate === 'function' ? x.toDate() : null);
  /* id: código do registro (na CI, o próprio código do documento; nos relatórios e no processo, o código da assinatura de cada signatário);
     h: código do documento assinado */
  function lerAss(id, d) {
    return { id, h: d.h || id, tipo: d.tipo || '', ano: Number(d.ano) || 0, chave: d.chave || '', titulo: d.titulo || '', nome: d.nome || '', cargo: d.cargo || '', ato: d.ato || '',
      papel: d.papel || '', crc: d.crc || '', dt: d.dt || '', anexos: Array.isArray(d.anexos) ? d.anexos : [], uid: d.uid || '', provedor: d.provedor || '', em: dataDe(d.em) };
  }
  /** Lê uma assinatura pelo código do registro: {existe, nome, cargo, ato, papel, em, ...}. */
  async function lerAssinatura(h) {
    try { const s = await fb.m.fs.getDoc(refAss(h)); return s.exists() ? { existe: true, ...lerAss(s.id, s.data({ serverTimestamps: 'estimate' })) } : { existe: false }; }
    catch (e) { throw erroDb(e); }
  }
  /** Assina, com a conta em uso, o documento r = {h, id, tipo, titulo, ano, chave, conteudo, assinaturas, nome, cargo, ato, papel, crc, dt, anexos}:
   *  grava a assinatura e o registro da conferência pública numa só operação. Na CI o registro da assinatura tem o código do documento (h);
   *  nos relatórios e no processo, que podem ter mais de um signatário, tem o código da assinatura de cada um (id) e guarda o do documento.
   *  Já assinado com o mesmo código: devolve a assinatura existente. */
  async function assinar(r, anterior) {
    const fs = fb.m.fs, id = String(r.id || r.h);
    const ja = await lerAssinatura(id);
    if (ja.existe) return { ...ja, ja: true };
    try {
      const tk = await usuario.getIdTokenResult();
      const b = fs.writeBatch(fb.fs), em = fs.serverTimestamp();
      b.set(refAut(r.h), dadosAut(r, em));
      b.set(fs.doc(fb.fs, 'pasep', ENTE, 'emissoes', String(r.h)), dadosEmissao(r, em));
      b.set(refAss(id), { v: 1, tipo: r.tipo, ano: Number(r.ano), chave: r.chave, titulo: r.titulo, nome: r.nome, cargo: r.cargo || '', ato: r.ato || '',
        dt: r.dt || '', anexos: r.anexos || [], ...(id !== String(r.h) ? { h: String(r.h), papel: r.papel || '', crc: r.crc || '' } : {}),
        uid: usuario.uid, provedor: tk.signInProvider || '', em });
      await b.commit();
    } catch (e) { throw erroDb(e); }
    if (anterior && anterior !== r.h) fs.updateDoc(refAut(anterior), { substituidoPor: r.h, substituidoEm: fs.serverTimestamp() }).catch(() => { /* a anterior pode não estar registrada */ });
    return lerAssinatura(id);
  }
  /** Acompanha as assinaturas do exercício: cb([{h, chave, nome, dt, anexos, em, ...}]) a cada mudança. Devolve a função que para. */
  function ouvirAssinaturas(ano, cb, erro) {
    const fs = fb.m.fs;
    const q = fs.query(fs.collection(fb.fs, 'pasep', ENTE, 'assinaturas'), fs.where('ano', '==', Number(ano)));
    return fs.onSnapshot(q, (qs) => cb(qs.docs.map((d) => lerAss(d.id, d.data({ serverTimestamps: 'estimate' })))), (e) => { if (erro) erro(erroDb(e)); });
  }
  /** Confere, sem login, se as regras publicadas já protegem a assinatura com login: nelas, qualquer pessoa lê uma
   *  assinatura pelo código; nas antigas, não. Devolve 'ok', 'antigas' ou 'indefinido' (sem conexão). */
  async function regrasAssinatura() {
    try {
      const app = fb.m.app.getApps().find((a) => a.name === 'sonda') || fb.m.app.initializeApp(fb.cfg, 'sonda');
      await fb.m.fs.getDocFromServer(fb.m.fs.doc(fb.m.fs.getFirestore(app), 'pasep', ENTE, 'assinaturas', '0'.repeat(64)));
      return 'ok';
    } catch (e) { return codigo(e) === 'permission_denied' ? 'antigas' : 'indefinido'; }
  }
  /** Exercícios já gravados na nuvem. */
  async function anos() {
    const fs = fb.m.fs;
    const qs = await fs.getDocs(fs.collection(fb.fs, 'pasep', ENTE, 'exercicios'));
    return qs.docs.map((d) => Number(d.id)).filter((n) => n > 1990 && n < 2200);
  }

  /* ------------------------------------------------------------ fluxo de entrada */

  async function verificar() {
    try { await fb.m.fs.getDoc(fb.m.fs.doc(fb.fs, 'pasep', ENTE)); return 'ok'; }
    catch (e) { const c = codigo(e); return c === 'permission_denied' ? 'negado' : c === 'unavailable' ? 'offline' : 'erro:' + ((e && e.message) || c); }
  }
  async function preparar() {
    if (ler(CHAVE_MODO, null) === 'local') return { modo: 'local' };
    const cfg = config();
    if (!cfg) { const r = new Promise((ok) => { escolherLocal = ok; }); telaConfig(false); return r; }
    let m;
    try { m = { app: await import(BASE_SDK + 'firebase-app.js'), auth: await import(BASE_SDK + 'firebase-auth.js'), fs: await import(BASE_SDK + 'firebase-firestore.js') }; }
    catch (e) { const r = new Promise((ok) => { escolherLocal = ok; }); telaErro('Não foi possível carregar o Firebase', 'Verifique a internet. Na primeira abertura neste computador a plataforma precisa estar on-line.'); return r; }
    const app = m.app.initializeApp(cfg);
    const auth = m.auth.getAuth(app);
    let fs;
    try { fs = m.fs.initializeFirestore(app, { localCache: m.fs.persistentLocalCache({ tabManager: m.fs.persistentMultipleTabManager() }) }); }
    catch (e) { fs = m.fs.getFirestore(app); }
    fb = { m, app, auth, fs, cfg };
    try { m.auth.useDeviceLanguage(auth); } catch (e) { /* e-mails no idioma padrão */ }
    m.auth.getRedirectResult(auth).catch((e) => telaLogin(erroTexto(e)));
    const comLink = !!m.auth.isSignInWithEmailLink && m.auth.isSignInWithEmailLink(auth, location.href);
    await new Promise((ok) => {
      let antes = null, primeira = true;
      m.auth.onAuthStateChanged(auth, (u) => {
        if (antes && !u) { location.reload(); return; }
        usuario = u; antes = u;
        const p = primeira; primeira = false;
        if (u) { if (p && comLink) limparLink(); ok(); }
        else if (p && comLink) concluirLink();
        else if (!linkAndamento) telaLogin();
      });
    });
    for (;;) {
      const r = await verificar();
      if (r === 'ok' || r === 'offline') break;
      if (r === 'negado') { telaRegras(false); await new Promise((ok) => window.addEventListener('pasep:verificar', ok, { once: true })); continue; }
      const p = new Promise((ok) => { escolherLocal = ok; });
      telaErro('Não foi possível abrir o banco', r.replace(/^erro:/, ''));
      return p;
    }
    fecharPorta();
    return { modo: 'nuvem', email: usuario.email || '', projeto: cfg.projectId };
  }

  async function sair() { try { if (fb) await fb.m.auth.signOut(fb.auth); } finally { location.reload(); } }

  window.PasepNuvem = {
    iniciar: () => (promessa ||= preparar()),
    ouvir, gravar, anos, lerDoc, gravarDoc, registrarEmissao, lerAutenticidade, assinar, ouvirAssinaturas, lerAssinatura, regrasAssinatura, regras, lerConfig, sair,
    /** Guarda neste aparelho quem assina com login ([{email, nome}]), para as regras geradas na tela de acesso. */
    assinantes: (as) => gravarLocal(CHAVE_ASSINANTES, listaAssinantes(as)),
    mostrarRegras: (op) => { if (op && op.assinantes) gravarLocal(CHAVE_ASSINANTES, listaAssinantes(op.assinantes)); if (usuario) telaRegras(true); },
    trocarConfig: () => telaConfig(true),
    usarNuvem: () => { gravarLocal(CHAVE_MODO, null); location.reload(); },
    info: () => ({ email: usuario ? usuario.email : null, uid: usuario ? usuario.uid : null, projeto: fb ? fb.cfg.projectId : (config() || {}).projectId || null, origem: origemConfig(), ente: ENTE }),
  };
})();
