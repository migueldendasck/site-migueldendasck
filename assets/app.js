// ano no rodapé
var yr = document.getElementById('yr');
if (yr) yr.textContent = new Date().getFullYear();

// header com fundo ao rolar
var header = document.querySelector('header');
if (header) {
  var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 24); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

// menu mobile
var menuBtn = document.querySelector('.menu-btn');
if (menuBtn && header) {
  menuBtn.addEventListener('click', function () {
    var open = header.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.querySelectorAll('.nav-links a').forEach(function (a) {
    a.addEventListener('click', function () { header.classList.remove('menu-open'); });
  });
}

// revelar ao rolar
var io = new IntersectionObserver(function (entries) {
  entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });

// contagem dos números
function runCount(el) {
  var target = parseInt(el.dataset.count, 10);
  var dur = 1400, start = performance.now();
  function tick(now) {
    var p = Math.min((now - start) / dur, 1);
    var eased = 1 - Math.pow(1 - p, 3);
    var val = Math.round(target * eased);
    el.childNodes[0].nodeValue = (target >= 1000 ? (val / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(val));
    if (p < 1) requestAnimationFrame(tick);
    else el.childNodes[0].nodeValue = (target >= 1000 ? (target / 1000).toLocaleString('pt-BR') + ' mil' : String(target));
  }
  requestAnimationFrame(tick);
}
var countIO = new IntersectionObserver(function (entries) {
  entries.forEach(function (e) { if (e.isIntersecting) { runCount(e.target); countIO.unobserve(e.target); } });
}, { threshold: 0.6 });
document.querySelectorAll('.num[data-count]').forEach(function (el) { countIO.observe(el); });

// copiar link (compartilhar)
document.querySelectorAll('.js-copy').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var url = btn.getAttribute('data-url');
    if (navigator.clipboard) { navigator.clipboard.writeText(url); }
    var msg = btn.parentElement.querySelector('.copied');
    if (msg) { msg.classList.add('show'); setTimeout(function () { msg.classList.remove('show'); }, 1800); }
  });
});

// acordeão FAQ
document.querySelectorAll('.faq-item').forEach(function (item) {
  var q = item.querySelector('.faq-q');
  var a = item.querySelector('.faq-a');
  q.addEventListener('click', function () {
    var open = item.classList.toggle('open');
    q.setAttribute('aria-expanded', open ? 'true' : 'false');
    a.style.maxHeight = open ? a.scrollHeight + 'px' : '0';
  });
});

/* ===== Botões de contato abrem o widget Dasckup (fallback: WhatsApp) ===== */
(function(){
  function host(){ return document.querySelector('[data-dsk-widget]'); }
  function sr(){ var h=host(); return h ? h.shadowRoot : null; }
  function el(s){ var r=sr(); return r ? r.querySelector(s) : null; }
  function launch(){ return el('.dsk-launch'); }
  function panel(){ return el('.dsk-panel'); }
  function overlayEl(){ return document.getElementById('dsk-blur'); }
  function showOverlay(){
    var ov=overlayEl();
    if(!ov){
      ov=document.createElement('div'); ov.id='dsk-blur'; ov.className='dsk-overlay';
      ov.addEventListener('click', function(){ var l=launch(); if(l) l.click(); });
      document.body.appendChild(ov);
    }
    requestAnimationFrame(function(){ ov.classList.add('show'); });
  }
  function hideOverlay(){
    var ov=overlayEl();
    if(ov){ ov.classList.remove('show'); setTimeout(function(){ var o=overlayEl(); if(o && !o.classList.contains('show')) o.remove(); }, 300); }
  }
  function initOverlay(){
    var p=panel();
    if(!p){ return setTimeout(initOverlay, 400); }
    function sync(){ if(getComputedStyle(p).display !== 'none') showOverlay(); else hideOverlay(); }
    new MutationObserver(sync).observe(p, {attributes:true, attributeFilter:['style','class']});
    sync();
  }
  initOverlay();
  function openDsk(){
    var l=launch(); if(!l) return false;
    var p=panel();
    if(!p || getComputedStyle(p).display === 'none'){ l.click(); }
    return true;
  }
  document.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('a[href*="wa.me/5511957090091"]') : null;
    if(!a) return; if(openDsk()){ e.preventDefault(); }
  }, true);
  document.querySelectorAll('.nav-drop-toggle').forEach(function(btn){
    btn.addEventListener('click', function(e){
      e.preventDefault();
      var item=btn.closest('.nav-item');
      var open=item.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
})();

/* ===== Avalie este artigo (avaliações reais via /api/ratings) ===== */
(function(){
  var el = document.querySelector('.rate');
  if(!el) return;
  var API = '/api/ratings';
  var slug = location.pathname.replace(/^\/+/,'').replace(/\/+$/,'') || 'home';
  var starsWrap = el.querySelector('.rate-stars');
  var stars = [].slice.call(el.querySelectorAll('.rate-star'));
  var scoreEl = el.querySelector('.rate-score');
  var msgEl = el.querySelector('.rate-msg');
  var voter = localStorage.getItem('md_voter');
  if(!voter){ voter = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (String(Date.now())+Math.random().toString(16).slice(2)); localStorage.setItem('md_voter', voter); }
  var mine = null, locked = false;

  function paint(n){ stars.forEach(function(s){ s.classList.toggle('on', parseInt(s.dataset.v,10) <= n); }); }
  function render(data){
    var avg = data.avg || 0, count = data.count || 0;
    mine = data.mine || null;
    paint(mine ? mine : Math.round(avg));
    if(count > 0){
      scoreEl.innerHTML = '<b>'+avg.toFixed(1).replace('.',',')+'</b> · '+count+' '+(count===1?'avaliação':'avaliações');
    } else {
      scoreEl.textContent = 'Seja o primeiro a avaliar';
    }
    if(mine){ el.classList.add('voted'); locked = true; msgEl.textContent = 'Você avaliou com '+mine+' '+(mine===1?'estrela':'estrelas')+'. Obrigado!'; msgEl.classList.add('ok'); }
  }
  function load(){
    fetch(API+'?slug='+encodeURIComponent(slug)+'&voter='+encodeURIComponent(voter))
      .then(function(r){ return r.json(); }).then(render).catch(function(){ scoreEl.textContent=''; });
  }
  stars.forEach(function(s){
    s.addEventListener('mouseenter', function(){ if(!locked) paint(parseInt(s.dataset.v,10)); });
    s.addEventListener('click', function(){
      if(locked) return;
      var v = parseInt(s.dataset.v,10);
      locked = true; paint(v); msgEl.textContent = 'Enviando…'; msgEl.classList.remove('ok');
      fetch(API, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({slug:slug, voter:voter, stars:v})})
        .then(function(r){ return r.json(); })
        .then(function(data){ el.classList.add('voted'); render(data); })
        .catch(function(){ locked=false; msgEl.textContent='Não deu pra enviar. Tente de novo.'; msgEl.classList.remove('ok'); });
    });
  });
  starsWrap.addEventListener('mouseleave', function(){ if(!locked) paint(mine ? mine : 0); });
  load();
})();
