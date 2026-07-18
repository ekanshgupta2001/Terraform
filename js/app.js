/* Horizon — app shell. Ports the design prototype's state machine:
   home → map (4 cards) → scroll-driven pages (collection / pulp / mulch). */
(function () {
  'use strict';

  var body = document.body;
  var veil = document.getElementById('veil');
  var track = document.getElementById('map-track');
  var cards = Array.prototype.slice.call(track.querySelectorAll('.card'));
  var dashes = Array.prototype.slice.call(document.querySelectorAll('#map-dots .map-idx'));

  var pages = {};
  Array.prototype.forEach.call(document.querySelectorAll('.page'), function (el) {
    pages[el.getAttribute('data-page-key')] = {
      root: el,
      scroll: el.querySelector('.page-scroll'),
      fill: el.querySelector('.progress-fill')
    };
  });

  var state = { mode: 'home', mapIndex: 1, page: null };
  var acc = 0, lastNav = 0, enterT = 0;
  // Map wheel state: horizontal deltas accumulate into mapAcc; a >160ms pause
  // between wheel events resets it so separate gestures don't build up drift.
  var mapAcc = 0, lastWheelT = 0;

  function world() { return document.querySelector('horizon-world'); }
  function setWorldMode(m) { var w = world(); if (w && w.setMode) w.setMode(m); }
  function setWorldProgress(p) { var w = world(); if (w && w.setProgress) w.setProgress(p); }

  function pageIdx() { return { collection: 1, pulp: 2, mulch: 3 }[state.page] || 1; }

  function render() {
    body.setAttribute('data-mode', state.mode);
    if (state.page) body.setAttribute('data-page', state.page);
    else body.removeAttribute('data-page');
    track.style.setProperty('--map-shift', (29 - 48 * state.mapIndex) + 'vw');
    cards.forEach(function (c, i) {
      c.classList.toggle('is-active', i === state.mapIndex);
      c.classList.toggle('is-left', i < state.mapIndex);
      c.classList.toggle('is-right', i > state.mapIndex);
    });
    dashes.forEach(function (d, i) {
      d.classList.toggle('is-active', i === state.mapIndex);
    });
  }

  function veilTo(fn) {
    veil.classList.add('on');
    setTimeout(function () { fn(); veil.classList.remove('on'); }, 380);
  }

  function setMapIndex(i) {
    state.mapIndex = Math.max(0, Math.min(3, i));
    render();
  }

  function toMap(idx) {
    mapAcc = 0;
    if (state.mode === 'page') {
      veilTo(function () {
        setWorldMode('map');
        state.mode = 'map';
        state.page = null;
        state.mapIndex = idx == null ? 1 : idx;
        render();
      });
    } else {
      acc = 0;
      setWorldMode('map');
      state.mode = 'map';
      state.mapIndex = idx == null ? 1 : idx;
      render();
    }
  }

  function toHome() {
    acc = 0;
    setWorldMode('home');
    state.mode = 'home';
    state.page = null;
    render();
  }

  function goHome() {
    veilTo(function () {
      setWorldMode('home');
      state.mode = 'home';
      state.page = null;
      render();
    });
  }

  function enterPage(key) {
    enterT = Date.now();
    veilTo(function () {
      setWorldMode(key);
      state.mode = 'page';
      state.page = key;
      render();
      var pg = pages[key];
      pg.scroll.scrollTop = 0;
      pg.fill.style.width = '0%';
      setWorldProgress(0);
    });
  }

  function activateCard(i) {
    if (i === 0) toHome();
    else enterPage(['', 'collection', 'pulp', 'mulch'][i]);
  }

  // ---------- global input ----------

  window.addEventListener('wheel', function (e) {
    var m = state.mode;
    var now = Date.now();
    if (now - lastWheelT > 160) mapAcc = 0;
    lastWheelT = now;
    if (m === 'home') {
      e.preventDefault();
      acc += e.deltaY;
      if (acc < 0) acc = 0;
      if (acc > 140) { acc = 0; toMap(1); }
    } else if (m === 'map') {
      e.preventDefault();
      mapAcc += e.deltaX;
      if (Math.abs(mapAcc) > 60 && now - lastNav > 100) {
        lastNav = now;
        setMapIndex(state.mapIndex + (mapAcc > 0 ? 1 : -1));
        mapAcc = 0;
      }
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.mode === 'page') toMap(pageIdx());
    if (state.mode === 'map') {
      if (e.key === 'ArrowRight') setMapIndex(state.mapIndex + 1);
      if (e.key === 'ArrowLeft') setMapIndex(state.mapIndex - 1);
      if (e.key === 'Enter') activateCard(state.mapIndex);
    }
    if (state.mode === 'home' && (e.key === 'ArrowDown' || e.key === ' ')) toMap(1);
  });

  window.addEventListener('pointermove', function (e) {
    var w = world();
    if (w && w.setPointer) {
      w.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    }
  });

  // Touch: swipe up on home enters the map; horizontal swipe on map navigates cards.
  var touchX = 0, touchY = 0;
  window.addEventListener('touchstart', function (e) {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  window.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    if (state.mode === 'home' && dy < -60 && Math.abs(dy) > Math.abs(dx)) toMap(1);
    else if (state.mode === 'map' && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      var now = Date.now();
      if (now - lastNav > 430) {
        lastNav = now;
        setMapIndex(state.mapIndex + (dx < 0 ? 1 : -1));
      }
    }
  }, { passive: true });

  // ---------- map cards ----------

  cards.forEach(function (c) {
    c.addEventListener('click', function () { activateCard(+c.getAttribute('data-index')); });
  });

  // ---------- pages ----------

  Object.keys(pages).forEach(function (key) {
    var pg = pages[key];
    pg.scroll.addEventListener('scroll', function () {
      var el = pg.scroll;
      var p = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight);
      setWorldProgress(p);
      pg.fill.style.width = (p * 100) + '%';
    });
    pg.scroll.addEventListener('wheel', function (e) {
      if (pg.scroll.scrollTop <= 2 && e.deltaY < -32 && Date.now() - enterT > 900) toMap(pageIdx());
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-action]'), function (btn) {
    btn.addEventListener('click', function () {
      var action = btn.getAttribute('data-action');
      if (action === 'back-to-map') toMap(pageIdx());
      else if (action === 'go-pulp') enterPage('pulp');
      else if (action === 'go-mulch') enterPage('mulch');
      else if (action === 'go-home') goHome();
    });
  });

  // ---------- reduced motion ----------

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function applyMotion() {
    var w = world();
    if (w && w.setMotion) w.setMotion(motionQuery.matches ? 'reduced' : 'full');
  }
  applyMotion();
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', applyMotion);
  else if (motionQuery.addListener) motionQuery.addListener(applyMotion);

  render();
})();
