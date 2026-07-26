/* Terraform — page glue. The heavy lifting lives in the <tf-stage> and
   <terraform-home-world> custom elements; this handles the third section's
   caption swap (stage copy -> mission statement, ported from the prototype's
   Component), the phase gates, and the fast-scroll jumps between phases.

   A [data-tf-gate] section stops the page dead at its end until its button is
   pressed. The lock is `overflow:hidden` on the root rather than a scroll-position
   clamp: a clamp can only correct after the browser has already scrolled and
   painted, which reads as a lurch-and-snap and jitters against trackpad momentum.
   The gate clears once passed, so re-reviewing earlier phases is free. */
(function () {
  'use strict';

  var REVEAL = 0.96;  // track progress at which a phase's button fades up
  var passed = {};    // track index -> gate already cleared
  var busy = false;   // a fast-scroll tween owns the scroll position
  var locked = null;  // lockY while a gate holds us, else null
  var touchY = 0;

  function tracks() { return document.querySelectorAll('[data-tf-track]'); }

  // Shared with tf-stages.js so the progress formula stays in one place.
  function TP(track) {
    return window.__tfTrackProgress ? window.__tfTrackProgress(track) : 0;
  }

  // Where a gated track stops you: the last pinned position, exactly where p hits 1.
  function lockY(track) {
    return track.offsetTop + Math.max(0, track.offsetHeight - innerHeight);
  }

  // The topmost gate still to clear, wherever we currently are.
  function gateFor() {
    var ts = tracks();
    for (var i = 0; i < ts.length; i++) {
      if (!ts[i].hasAttribute('data-tf-gate') || passed[i]) continue;
      // Deadlock guards: with no scroll runway progress never reaches 1 and the
      // button never reveals, so locking here would strand the reader.
      if (ts[i].offsetHeight - innerHeight <= 0) continue;
      if (!ts[i].querySelector('[data-tf-goto]')) continue;
      return { i: i, y: lockY(ts[i]) };
    }
    return null;
  }

  function lock(y) {
    if (locked !== null) return;
    locked = y;
    scrollTo(0, y);
    document.documentElement.style.overflow = 'hidden';
  }

  function unlock() {
    if (locked === null) return;
    locked = null;
    document.documentElement.style.overflow = '';
  }

  // Would this pending scroll delta carry us across the gate? Answering *before*
  // the browser scrolls is what keeps the lock from overshooting.
  function wouldCross(delta) {
    if (locked !== null || busy || delta <= 0) return null;
    var g = gateFor();
    return (g && scrollY <= g.y && scrollY + delta >= g.y) ? g.y : null;
  }

  // Backstop for movement the input handlers can't see: scrollbar drag, anchor
  // jumps, a restored position after refresh.
  function checkGate() {
    if (busy) return;
    if (locked !== null) {
      // overflow:hidden stops the user but not programmatic scrolling — find-in-page
      // and scroll anchoring still move us, which would strand the reader away from
      // the lock with no button and no way to scroll. Snapping back only ever runs
      // for those, never for input, so it cannot reintroduce momentum jitter.
      if (Math.abs(scrollY - locked) > 1) scrollTo(0, locked);
      return;
    }
    var g = gateFor();
    if (g && scrollY >= g.y) lock(g.y);
  }

  function swapCaption() {
    var track = tracks()[2];
    var stage = document.querySelector('[data-tf-cap="stage"]');
    var mission = document.querySelector('[data-tf-cap="mission"]');
    if (!track || !stage || !mission) return;
    var showMission = TP(track) > 0.885;
    stage.style.opacity = showMission ? '0' : '1';
    mission.style.opacity = showMission ? '1' : '0';
  }

  function updateButtons() {
    var btns = document.querySelectorAll('[data-tf-goto]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var track = b.closest('[data-tf-track]');
      // Reveal only while the phase is both finished AND still the one pinned on
      // screen: progress clamps at 1 forever once a track is passed, so without the
      // second test a scrolled-past button stays live in the tab order.
      // The 2px slack matters: at a gate's lock point — and at the document's maximum
      // scroll, where Home lives — r.bottom lands on innerHeight and sub-pixel
      // rounding of the vh-based heights can leave it a fraction short.
      var on = false;
      if (track) {
        var r = track.getBoundingClientRect();
        on = TP(track) > REVEAL && r.top <= 0 && r.bottom >= innerHeight - 2;
      }
      b.style.opacity = on ? '1' : '0';
      b.style.transform = on ? 'none' : 'translateY(10px)';
      b.style.pointerEvents = on ? 'auto' : 'none';
      b.disabled = !on; // also keeps hidden buttons out of the tab order
    }
  }

  // Snap every stage's damped scrub to its new position. Without this the scene
  // keeps gliding for ~1.5s after a jump, since _p only eases 16% per frame.
  function syncStages() {
    var stages = document.querySelectorAll('tf-stage');
    for (var i = 0; i < stages.length; i++) {
      var el = stages[i];
      var track = el.closest('[data-tf-track]');
      if (track && el.setProgress) el.setProgress(TP(track));
    }
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function goTo(key) {
    if (busy) return;
    var y = 0;
    if (key !== 'home') {
      var dest = tracks()[+key];
      if (!dest) return;
      y = dest.offsetTop;
    }
    // Clear the gate we're leaving and release the lock before moving, so neither
    // the backstop nor overflow:hidden interferes with the tween.
    var ts = tracks();
    for (var i = 0; i < ts.length; i++) {
      if (ts[i].hasAttribute('data-tf-gate') && scrollY >= lockY(ts[i]) - 1) passed[i] = true;
    }
    unlock();

    busy = true;
    var from = scrollY, delta = y - from, t0 = null;
    // distance-scaled: a phase hop (~5000px) runs ~625ms, the long haul home caps out
    var dur = Math.min(1200, Math.max(600, Math.abs(delta) / 8));
    requestAnimationFrame(function step(ts2) {
      if (t0 === null) t0 = ts2;
      var k = Math.min(1, (ts2 - t0) / dur);
      scrollTo(0, from + delta * easeInOutCubic(k));
      if (k < 1) { requestAnimationFrame(step); return; }
      scrollTo(0, y);
      busy = false;
      syncStages();
      onScroll();
    });
  }

  // Buttons first: the button must already be revealed on the frame the lock
  // engages, so the reader never meets a locked page without its way out.
  function onScroll() {
    swapCaption();
    updateButtons();
    checkGate();
  }

  function onResize() {
    if (locked !== null) {          // vh-based heights move with the viewport
      var g = gateFor();
      if (g) { locked = g.y; scrollTo(0, g.y); }
    }
    onScroll();
  }

  addEventListener('wheel', function (e) {
    if (locked !== null) { e.preventDefault(); return; } // kill overscroll bounce
    var y = wouldCross(e.deltaY);
    if (y !== null) { e.preventDefault(); lock(y); }
  }, { passive: false });

  addEventListener('touchstart', function (e) {
    touchY = e.touches[0].clientY;
  }, { passive: true });

  addEventListener('touchmove', function (e) {
    if (locked !== null) { e.preventDefault(); return; }
    var y = wouldCross(touchY - e.touches[0].clientY); // finger up = scrolling down
    touchY = e.touches[0].clientY;
    if (y !== null) { e.preventDefault(); lock(y); }
  }, { passive: false });

  addEventListener('keydown', function (e) {
    var nav = ['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End', ' '];
    if (nav.indexOf(e.key) === -1) return;
    if (locked !== null) { e.preventDefault(); return; }
    var step = e.key === 'ArrowDown' ? 40 : (e.key === 'PageDown' || e.key === ' ') ? innerHeight * 0.9
      : e.key === 'End' ? document.body.scrollHeight : 0;
    var y = wouldCross(step);
    if (y !== null) { e.preventDefault(); lock(y); }
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tf-goto]');
    if (b && !b.disabled) goTo(b.getAttribute('data-tf-goto'));
  });

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize);

  // Browsers restore scroll position on refresh; any gate above it was already
  // cleared, so seed those rather than yanking the reader backwards.
  (function seedPassed() {
    var ts = tracks();
    for (var i = 0; i < ts.length; i++) {
      if (ts[i].hasAttribute('data-tf-gate') && scrollY > lockY(ts[i])) passed[i] = true;
    }
  })();

  onScroll();
})();
