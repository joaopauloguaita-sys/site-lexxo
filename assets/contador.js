/* Lexxo Sistemas: contador simples de visitas e de cliques em "baixar".
   So avisa o painel (um numero por dia). Nao guarda IP, nome nem cookie. */
(function () {
  'use strict';
  var URL = 'https://food.lexxosistemas.com.br/api/visita?k=';
  var mapa = { '/': 'home_visita', '/food/': 'food_visita', '/secretario/': 'secretario_visita', '/iuris/': 'iuris_visita', '/studio/': 'studio_visita', '/pdf/': 'pdf_visita' };
  function avisar(k) { try { (new Image()).src = URL + k + '&_=' + Date.now(); } catch (e) { /* ignora */ } }
  var p = location.pathname.replace(/index\.html$/, '');
  if (p.slice(-1) !== '/') { p += '/'; }
  var k = mapa[p];
  if (k) {
    var chave = 'lx.v.' + k, ja = false;
    try { ja = sessionStorage.getItem(chave) === '1'; sessionStorage.setItem(chave, '1'); } catch (e) { /* ignora */ }
    if (!ja) { avisar(k); }
  }
  var ultimo = 0;
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (!a) { return; }
    var kind = '';
    if (a.id === 'btn-baixar' && p === '/studio/') { kind = 'studio_download'; }
    else if (/Lexxo-PDF-Extract-Instalador/.test(a.getAttribute('href') || '')) { kind = 'pdf_download'; }
    if (kind && Date.now() - ultimo > 2000) { ultimo = Date.now(); avisar(kind); }
  }, true);
})();
