/* Iuris: assinatura mensal com Pix. Fala com o painel (food.lexxosistemas.com.br/api/iuris). */
(function () {
  'use strict';
  var CFG = window.LEXXO_IURIS || {};
  var API = String(CFG.API || '').replace(/\/$/, '');
  var CHAVE_LS = 'lexxo_iuris_pedido';
  var timer = null;

  function $(s) { return document.querySelector(s); }
  function mostra(el, on) { if (el) { el.hidden = !on; } }
  function texto(sel, t) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) { e.textContent = t; }); }

  function resposta(r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok) { var e = new Error(j.mensagem || 'Não deu certo. Tente de novo em instantes.'); e.status = r.status; throw e; }
      return j;
    });
  }
  function pega(c) { return fetch(API + c, { headers: { 'Accept': 'application/json' } }).then(resposta); }
  function envia(c, d) {
    var b = new URLSearchParams(); Object.keys(d).forEach(function (k) { b.append(k, d[k]); });
    return fetch(API + c, { method: 'POST', body: b, headers: { 'Accept': 'application/json' } }).then(resposta);
  }
  function guarda(t) { try { if (t) { localStorage.setItem(CHAVE_LS, t); } else { localStorage.removeItem(CHAVE_LS); } } catch (e) {} }
  function lembra() { try { return localStorage.getItem(CHAVE_LS) || ''; } catch (e) { return ''; } }
  function painel(qual) { ['compra-fechada', 'compra-form', 'compra-pix', 'compra-pago'].forEach(function (id) { mostra(document.getElementById(id), id === qual); }); }
  function pare() { if (timer) { clearTimeout(timer); timer = null; } }
  function erro(m) { var e = $('#compra-erro'); e.textContent = m; mostra(e, !!m); }
  function qr(c) { try { var q = qrcode(0, 'M'); q.addData(c); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { return ''; } }

  function mostraPix(p) {
    texto('#pix-valor', p.valor_texto);
    texto('#pix-titulo', p.tipo === 'monthly' ? 'Mensalidade do Iuris' + (p.vence_em ? ' (vence em ' + p.vence_em + ')' : '') : 'Primeiro mês do Iuris');
    $('#pix-codigo').value = p.pix_copia_cola || '';
    $('#pix-qr').innerHTML = qr(p.pix_copia_cola || '');
    painel('compra-pix');
    espera(p.token);
  }
  function mostraPago(p) {
    var pronto = !!p.pronto;
    texto('#pago-titulo', 'Pagamento confirmado. Obrigado!');
    mostra($('#pago-acesso'), pronto);
    mostra($('#pago-aguarde'), !pronto);
    if (pronto && p.acesso) {
      var a = $('#btn-entrar'); a.href = p.acesso.link; texto('#acesso-login', p.acesso.login);
      texto('#pago-email', 'Enviamos o login e a senha provisória para ' + p.email + '. Se não aparecer, olhe a caixa de spam. No primeiro acesso você troca a senha.');
      texto('#pago-ate', p.paga_ate ? 'Seu acesso está pago até ' + p.paga_ate + '.' : '');
      guarda('');
    }
    painel('compra-pago');
    if (!pronto) { espera(p.token); }
  }
  function espera(token) {
    pare();
    timer = setTimeout(function () {
      pega('/pedido/' + encodeURIComponent(token)).then(function (p) {
        if (p.status === 'paid') { mostraPago(p); }
        else if (p.status === 'pending') { espera(token); }
        else { guarda(''); painel('compra-form'); erro('Este pedido não está mais ativo. Gere um novo Pix.'); }
      }).catch(function (e) {
        if (e.status === 404) { guarda(''); painel('compra-form'); return; }
        espera(token);
      });
    }, 5000);
  }
  function abre(p) {
    if (p.status === 'paid') { mostraPago(p); }
    else if (p.status === 'pending') { mostraPix(p); }
    else { guarda(''); painel('compra-form'); }
  }
  function copia(el, botao) {
    var t = el.value !== undefined ? el.value : el.textContent;
    function ok() { var antes = botao.textContent; botao.textContent = 'Copiado!'; setTimeout(function () { botao.textContent = antes; }, 1800); }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) {} document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(t).then(ok, fallback); } else { fallback(); }
  }

  function inicio() {
    var preview = /[?&]vendas=1(&|$)/.test(location.search);
    var m = /[?&]t=([A-Za-z0-9]{20,60})/.exec(location.search);
    if (!(CFG.VENDAS || preview) || !API) { painel('compra-fechada'); return; }
    pega('/oferta').then(function (o) {
      if (!o.aberto) { texto('#fechada-titulo', 'Assinaturas pausadas'); texto('#fechada-texto', 'No momento as assinaturas estão pausadas. Chame no WhatsApp para saber quando voltam.'); painel('compra-fechada'); return; }
      texto('[data-preco]', o.preco_texto);
      var token = m ? m[1] : lembra();
      if (token) {
        pega('/pedido/' + encodeURIComponent(token)).then(abre).catch(function () { guarda(''); painel('compra-form'); });
      } else { painel('compra-form'); }
    }).catch(function () { painel('compra-fechada'); });

    $('#form-compra').addEventListener('submit', function (ev) {
      ev.preventDefault(); erro('');
      var esc = $('#escritorio').value.trim(), resp = $('#responsavel').value.trim(), email = $('#email').value.trim();
      if (esc.length < 3) { erro('Informe o nome do escritório.'); $('#escritorio').focus(); return; }
      if (resp.length < 3) { erro('Informe o nome do responsável (quem vai receber o acesso).'); $('#responsavel').focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { erro('Informe um e-mail válido: ele será o seu login e é para ele que enviamos a senha.'); $('#email').focus(); return; }
      if (!$('#aceite').checked) { erro('Para assinar, aceite os Termos de Uso e a Política de Privacidade.'); return; }
      var btn = $('#btn-comprar'); btn.disabled = true;
      envia('/pedido', { escritorio: esc, responsavel: resp, email: email, aceite: '1' }).then(function (p) { guarda(p.token); mostraPix(p); })
        .catch(function (e) { erro(e.message || 'Não foi possível gerar o Pix agora. Tente de novo ou chame no WhatsApp.'); })
        .then(function () { btn.disabled = false; });
    });
    $('#btn-copiar-pix').addEventListener('click', function () { copia($('#pix-codigo'), this); });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', inicio); } else { inicio(); }
})();
