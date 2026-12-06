/* =========================================================
   PROJETO CONFLUÊNCIAS — navegação full-page scroll
   HTML5 · CSS3 · JavaScript (sem dependências externas)
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Referências ---------- */
  var deck       = document.getElementById('deck');
  var slides     = Array.prototype.slice.call(deck.querySelectorAll('.slide'));
  var total      = slides.length;

  var loader     = document.getElementById('loader');
  var loaderFill = document.getElementById('loaderFill');
  var loaderPct  = document.getElementById('loaderPct');

  var dotsWrap   = document.getElementById('dots');
  var counterCur = document.getElementById('counterCur');
  var counterTot = document.getElementById('counterTot');
  var progress   = document.getElementById('progressFill');
  var prevBtn    = document.getElementById('prevBtn');
  var nextBtn    = document.getElementById('nextBtn');
  var hint       = document.getElementById('hint');

  var menu       = document.getElementById('menu');
  var menuBtn    = document.getElementById('menuBtn');
  var menuClose  = document.getElementById('menuClose');
  var menuList   = document.getElementById('menuList');
  var restartBtn = document.getElementById('restartBtn');

  /* ---------- Estado ---------- */
  var current   = 0;
  var locked    = true;   // bloqueio durante a transição
  var menuOpen  = false;
  var dir       = 1;
  var lockTimer = null;
  var wheelAcc  = 0;
  var wheelT    = null;
  var hintGone  = false;

  var mqReduce  = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqFine    = window.matchMedia('(hover: hover) and (pointer: fine)');

  function reduced() { return mqReduce.matches; }
  function lockMs()  { return reduced() ? 300 : 830; }
  function pad(n)    { return n < 10 ? '0' + n : String(n); }
  function clamp(n)  { return Math.max(0, Math.min(total - 1, n)); }

  /* =========================================================
     MONTAGEM DOS ELEMENTOS DE NAVEGAÇÃO
     ========================================================= */
  slides.forEach(function (s, i) {
    /* — indicador lateral — */
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'dot';
    d.setAttribute('data-goto', i);
    d.setAttribute('aria-label', 'Ir para a página ' + (i + 1) + ': ' + (s.dataset.nav || ''));
    d.innerHTML = '<span class="dot__label"></span><span class="dot__pip"></span>';
    d.querySelector('.dot__label').textContent = (i + 1 < 10 ? '0' : '') + (i + 1) + ' · ' + (s.dataset.nav || '');
    dotsWrap.appendChild(d);

    /* — item do menu — */
    var m = document.createElement('button');
    m.type = 'button';
    m.className = 'menu__item';
    m.setAttribute('data-goto', i);
    m.style.setProperty('--d', (110 + i * 70) + 'ms');
    m.innerHTML = '<span class="menu__n"></span><span class="menu__t"></span>';
    m.querySelector('.menu__n').textContent = pad(i + 1);
    m.querySelector('.menu__t').textContent = s.dataset.nav || s.dataset.label || ('Página ' + (i + 1));
    menuList.appendChild(m);

    /* — escalonamento da animação de entrada — */
    var anims = s.querySelectorAll('[data-anim]');
    for (var a = 0; a < anims.length; a++) {
      anims[a].style.setProperty('--d', Math.min(a * 75, 620) + 'ms');
    }

    s.style.setProperty('--dir', 1);
    if (i !== 0) { s.setAttribute('aria-hidden', 'true'); if ('inert' in s) s.inert = true; }
  });

  counterTot.textContent = pad(total);
  var dots = Array.prototype.slice.call(dotsWrap.querySelectorAll('.dot'));
  var menuItems = Array.prototype.slice.call(menuList.querySelectorAll('.menu__item'));

  /* =========================================================
     ATUALIZAÇÃO DA INTERFACE
     ========================================================= */
  function updateUI() {
    counterCur.textContent = pad(current + 1);
    progress.style.width = (((current + 1) / total) * 100) + '%';

    dots.forEach(function (d, i) {
      d.classList.toggle('is-active', i === current);
      d.setAttribute('aria-current', i === current ? 'true' : 'false');
    });
    menuItems.forEach(function (m, i) { m.classList.toggle('is-active', i === current); });

    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === total - 1;

    slides.forEach(function (s, i) {
      var on = i === current;
      s.setAttribute('aria-hidden', on ? 'false' : 'true');
      if ('inert' in s) s.inert = !on;
    });

    if (!hintGone && current > 0) {
      hintGone = true;
      hint.classList.add('is-hidden');
    }
  }

  /* =========================================================
     NAVEGAÇÃO
     ========================================================= */
  function activate(i) {           // usado só na inicialização
    current = clamp(i);
    slides.forEach(function (s, k) { s.classList.toggle('is-active', k === current); });
    updateUI();
  }

  function goTo(i, instant) {
    i = clamp(i);
    if (i === current) return;
    if (locked && !instant) return;

    var prev = current;
    dir = i > current ? 1 : -1;

    var outEl = slides[prev];
    var inEl  = slides[i];

    clearTimeout(lockTimer);

    outEl.style.setProperty('--dir', dir);
    inEl.style.setProperty('--dir', dir);

    if (instant || reduced()) {
      outEl.classList.remove('is-active', 'is-leaving');
      inEl.classList.add('is-active');
    } else {
      locked = true;
      outEl.classList.remove('is-active');
      outEl.classList.add('is-leaving');
      inEl.classList.remove('is-leaving');
      inEl.classList.add('is-active');
    }

    inEl.scrollTop = 0;
    current = i;
    wheelAcc = 0;
    updateUI();

    if (location.hash !== '#' + inEl.id) {
      history.replaceState(null, '', '#' + inEl.id);
    }

    if (!instant) {
      lockTimer = setTimeout(function () {
        outEl.classList.remove('is-leaving');
        locked = false;
      }, reduced() ? 260 : 830);
    } else {
      locked = false;
    }
  }

  /* =========================================================
     SCROLL INTERNO vs. TROCA DE PÁGINA
     ---------------------------------------------------------
     Se a página atual tiver conteúdo maior que a tela, o
     scroll é consumido internamente até o limite; só então a
     página seguinte é acionada.
     ========================================================= */
  function innerScrollable(dy) {
    if (menuOpen) return false;
    var s = slides[current];
    if (s.scrollHeight - s.clientHeight < 6) return false;
    var atTop    = s.scrollTop <= 1;
    var atBottom = s.scrollTop + s.clientHeight >= s.scrollHeight - 1;
    if (dy > 0 && !atBottom) return true;
    if (dy < 0 && !atTop)    return true;
    return false;
  }

  /* =========================================================
     MOUSE / TOUCHPAD
     ========================================================= */
  function onWheel(e) {
    if (menuOpen) return;

    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= window.innerHeight;

    if (innerScrollable(dy)) return;   // deixa a rolagem natural acontecer

    e.preventDefault();
    if (locked) { wheelAcc = 0; return; }

    wheelAcc += dy;
    clearTimeout(wheelT);
    wheelT = setTimeout(function () { wheelAcc = 0; }, 220);

    if (Math.abs(wheelAcc) >= 55) {
      var step = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      clearTimeout(wheelT);
      goTo(current + step);
    }
  }
  window.addEventListener('wheel', onWheel, { passive: false });

  /* =========================================================
     TOQUE / GESTOS
     ========================================================= */
  var tStartY = null, tStartX = null;

  function onTouchStart(e) {
    if (e.touches.length !== 1) return;
    tStartY = e.touches[0].clientY;
    tStartX = e.touches[0].clientX;
    wheelAcc = 0;
  }

  function onTouchMove(e) {
    if (tStartY === null || menuOpen) return;
    var t = e.touches[0];
    var dy = tStartY - t.clientY;   // > 0 = arrastou para cima
    var dx = t.clientX - tStartX;

    if (innerScrollable(dy)) return;

    if (Math.abs(dy) > 46 && Math.abs(dy) > Math.abs(dx) * 1.4) {
      e.preventDefault();
      if (locked) return;
      var step = dy > 0 ? 1 : -1;
      tStartY = null;              // um gesto = uma troca
      goTo(current + step);
    }
  }

  function onTouchEnd() { tStartY = null; tStartX = null; }

  deck.addEventListener('touchstart', onTouchStart, { passive: true });
  deck.addEventListener('touchmove', onTouchMove, { passive: false });
  deck.addEventListener('touchend', onTouchEnd, { passive: true });
  deck.addEventListener('touchcancel', onTouchEnd, { passive: true });

  /* =========================================================
     TECLADO
     ========================================================= */
  window.addEventListener('keydown', function (e) {
    if (menuOpen) {
      if (e.key === 'Escape') closeMenu();
      return;
    }

    var k = e.key;
    var el = e.target;
    var interactive = el && el.closest && el.closest('button, a, input, textarea, select, [contenteditable]');

    // não sequestra o comportamento padrão de botões/link
    if (interactive && (k === ' ' || k === 'Enter')) return;

    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') {
      e.preventDefault(); goTo(current + 1);
    } else if (k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault(); goTo(current - 1);
    } else if (k === 'ArrowRight') {
      e.preventDefault(); goTo(current + 1);
    } else if (k === 'ArrowLeft') {
      e.preventDefault(); goTo(current - 1);
    } else if (k === 'Home') {
      e.preventDefault(); goTo(0);
    } else if (k === 'End') {
      e.preventDefault(); goTo(total - 1);
    }
  });

  /* =========================================================
     CLIQUES (menu lateral, botões, marca, reiniciar)
     ========================================================= */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-goto]');
    if (!t) return;
    e.preventDefault();
    var i = parseInt(t.getAttribute('data-goto'), 10);
    if (menuOpen) closeMenu();
    goTo(i);
  });

  prevBtn.addEventListener('click', function () { goTo(current - 1); });
  nextBtn.addEventListener('click', function () { goTo(current + 1); });

  /* ---------- Menu ---------- */
  function openMenu() {
    menuOpen = true;
    menu.hidden = false;
    // força reflow para a transição de opacidade ocorrer
    void menu.offsetWidth;
    menu.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    setTimeout(function () { menuClose.focus(); }, 60);
  }
  function closeMenu() {
    menuOpen = false;
    menu.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    setTimeout(function () { if (!menuOpen) menu.hidden = true; }, 520);
    menuBtn.focus();
  }
  menuBtn.addEventListener('click', openMenu);
  menuClose.addEventListener('click', closeMenu);
  menu.addEventListener('click', function (e) { if (e.target === menu) closeMenu(); });

  /* =========================================================
     PARALAX DISCRETO (profundidade)
     ========================================================= */
  var pxEls = [];
  function collectParallax() {
    pxEls = Array.prototype.slice.call(slides[current].querySelectorAll('[data-parallax]'));
  }

  function onPointerMove(e) {
    if (reduced() || !mqFine.matches || menuOpen) return;
    var nx = (e.clientX / window.innerWidth  - 0.5) * 2;   // -1 .. 1
    var ny = (e.clientY / window.innerHeight - 0.5) * 2;
    for (var i = 0; i < pxEls.length; i++) {
      var el = pxEls[i];
      var amp = parseFloat(el.dataset.parallax) || 0.02;
      var mx = amp * window.innerWidth  * 0.6;
      var my = amp * window.innerHeight * 0.6;
      el.style.setProperty('--px', (-nx * mx).toFixed(1) + 'px');
      el.style.setProperty('--py', (-ny * my).toFixed(1) + 'px');
    }
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  /* =========================================================
     LINK DIRETO POR ÂNCORA (#objetivos, #conclusao …)
     ========================================================= */
  function indexFromHash() {
    var h = location.hash.replace('#', '');
    if (!h) return null;
    for (var i = 0; i < total; i++) if (slides[i].id === h) return i;
    return null;
  }
  window.addEventListener('hashchange', function () {
    var i = indexFromHash();
    if (i !== null && i !== current && !menuOpen) goTo(i);
  });

  /* =========================================================
     CARREGAMENTO INICIAL
     ========================================================= */
  var imgs = Array.prototype.slice.call(document.images);
  var done = 0, finished = false;

  function setProgress(p) {
    p = Math.max(0, Math.min(100, Math.round(p)));
    loaderFill.style.width = p + '%';
    loaderPct.textContent = p + '%';
  }

  function bump() {
    done++;
    setProgress((done / Math.max(1, imgs.length)) * 100);
    if (done >= imgs.length) finish();
  }

  function finish() {
    if (finished) return;
    finished = true;
    setProgress(100);

    setTimeout(function () {
      loader.classList.add('is-done');
      var start = indexFromHash();
      activate(start === null ? 0 : start);
      collectParallax();
      locked = false;

      // remove o aviso de rolagem após a primeira interação
      setTimeout(function () { if (!hintGone) hint.classList.add('is-hidden'); }, 9000);
    }, reduced() ? 120 : 460);
  }

  if (imgs.length === 0) {
    setProgress(100);
  } else {
    imgs.forEach(function (img) {
      if (img.complete) bump();
      else {
        img.addEventListener('load', bump, { once: true });
        img.addEventListener('error', bump, { once: true });
      }
    });
  }

  // garante que a apresentação nunca fique presa no carregamento
  setTimeout(finish, 6000);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { setProgress(Math.max(80, done / Math.max(1, imgs.length) * 100)); });
  }

  /* =========================================================
     REDIMENSIONAMENTO
     ========================================================= */
  var rzT = null;
  window.addEventListener('resize', function () {
    clearTimeout(rzT);
    rzT = setTimeout(function () { collectParallax(); }, 160);
  });

  /* =========================================================
     ESTADO INICIAL
     ========================================================= */
  updateUI();
  prevBtn.disabled = true;

})();
