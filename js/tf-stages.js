/* tf-stages.js — scroll-scrubbed process stages.
   <tf-stage lanes="drive,driverout,loading|donation" labels="Bins|Donation center">
   Each lane is a horizontal band; comma-chained worlds inside a lane play in sequence
   (crossfaded at the seams) so several clips read as one continuous scroll animation.
   Progress comes from the nearest [data-tf-track] ancestor's scroll position. */
(function () {
  if (window.customElements.get('tf-stage')) return;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  /* Scroll progress of a [data-tf-track] section, 0..1. Exported because app.js
     needs the same number for its captions, button reveals and phase gates. */
  function trackProgress(t) {
    const r = t.getBoundingClientRect();
    const span = r.height - innerHeight;
    if (span <= 0) return 0;
    return clamp01(-r.top / span);
  }
  window.__tfTrackProgress = trackProgress;

  const BUILDERS = () => window.__tfBuilders || {};
  const GLOBAL = () => window.__tfTweaks || {};
  const TWEAKS = {
    drive: { nightDepth: 0.2, headlights: true },
    driverout: { nightDepth: 0.2, headlights: true },
    loading: { nightDepth: 0.2, headlights: true },
    donation: { nightDepth: 0.2, headlights: true },
    extraction: { warmth: 0.35, showLabels: true },
    distribution: { sun: 0.5, showLabels: true },
  };

  class TFStage extends HTMLElement {
    connectedCallback() {
      if (this._up) return;
      this._up = true;
      this.style.cssText += ';display:block;position:absolute;inset:0;overflow:hidden;background:#080b14';
      const lanes = (this.getAttribute('lanes') || '').split('|').map((s) => s.trim()).filter(Boolean);
      const labels = (this.getAttribute('labels') || '').split('|').map((s) => s.trim());
      this._lanes = lanes.map((spec, li) => {
        const kinds = spec.split(',').map((s) => s.trim()).filter(Boolean);
        const band = document.createElement('div');
        band.style.cssText = 'position:absolute;left:0;right:0;overflow:hidden;background:#080b14';
        band.style.top = (li / lanes.length * 100) + '%';
        band.style.height = (100 / lanes.length) + '%';
        this.appendChild(band);
        if (labels[li]) {
          const tag = document.createElement('div');
          tag.textContent = labels[li];
          tag.style.cssText = 'position:absolute;left:26px;top:20px;z-index:3;font-family:"Spline Sans Mono",ui-monospace,monospace;font-size:9.5px;letter-spacing:0.26em;text-transform:uppercase;color:rgba(232,234,230,0.62);text-shadow:0 1px 10px rgba(0,0,0,0.9);pointer-events:none';
          band.appendChild(tag);
        }
        if (li > 0) {
          const rule = document.createElement('div');
          rule.style.cssText = 'position:absolute;left:0;right:0;top:0;height:1px;z-index:4;background:rgba(232,234,230,0.14);pointer-events:none';
          band.appendChild(rule);
        }
        return { kinds, band, worlds: [], total: 0, built: false };
      });
      this._track = this.closest('[data-tf-track]');
      this._p = 0;
      this._io = new IntersectionObserver((es) => {
        const vis = es.some((e) => e.isIntersecting);
        this._vis = vis;
        if (vis) { this._ensure(); this._loop(); }
      }, { rootMargin: '40% 0px' });
      this._io.observe(this);
      addEventListener('resize', this._onResize = () => this._fit());
    }
    disconnectedCallback() {
      if (this._io) this._io.disconnect();
      if (this._raf) cancelAnimationFrame(this._raf);
      removeEventListener('resize', this._onResize);
      this._lanes && this._lanes.forEach((L) => L.worlds.forEach((w) => w.api && w.api.dispose()));
    }
    async _ensure() {
      if (this._booting) return;
      this._booting = true;
      for (let i = 0; i < 100 && !this._lanes.every((L) => L.kinds.every((k) => BUILDERS()[k])); i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
      for (const L of this._lanes) {
        if (L.built) continue;
        L.built = true;
        for (const kind of L.kinds) {
          const b = BUILDERS()[kind];
          if (!b) { console.warn('tf-stage: no builder', kind); continue; }
          const slot = { kind, dur: b.D, api: null, el: null };
          L.worlds.push(slot);
          L.total += b.D;
          try {
            const api = await b.build();
            const c = api.canvas;
            c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .18s linear';
            L.band.appendChild(c);
            slot.api = api; slot.el = c;
            this._fit();
            this._render(true);
          } catch (e) { console.error('tf-stage build failed', kind, e); }
        }
      }
    }
    _fit() {
      if (!this._lanes) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this._lanes.forEach((L) => {
        const w = Math.max(2, Math.round(L.band.clientWidth * dpr));
        const h = Math.max(2, Math.round(L.band.clientHeight * dpr));
        L.worlds.forEach((s) => { if (s.api && s.api.resize) s.api.resize(w, h); });
      });
    }
    setProgress(p) { this._p = clamp01(p); }
    _trackProgress() {
      return this._track ? trackProgress(this._track) : this._p;
    }
    _render(force) {
      const target = this._trackProgress();
      // critically damped follow: absorbs wheel/trackpad steps so the scrub reads as one glide
      if (force || this._p == null) this._p = target;
      else this._p += (target - this._p) * 0.16;
      if (Math.abs(target - this._p) < 0.00015) this._p = target;
      const p = this._p;
      if (!force && Math.abs(p - (this._lastP == null ? -1 : this._lastP)) < 0.00008) return;
      this._lastP = p;
      if (this._track) {
        const bar = this._track.querySelector('[data-tf-bar] > i');
        if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }
      const G = GLOBAL();
      this._lanes.forEach((L) => {
        if (!L.worlds.length || !L.total) return;
        const t = p * L.total;
        let acc = 0;
        const FADE = 0.35; // seconds of overlap at each seam
        L.worlds.forEach((s, i) => {
          if (!s.api) return;
          const a = acc, b = acc + s.dur;
          acc = b;
          const local = Math.max(0, Math.min(s.dur, t - a));
          let op;
          if (t < a) op = i === 0 ? 1 : clamp01(1 - (a - t) / FADE);
          else if (t > b) op = i === L.worlds.length - 1 ? 1 : clamp01(1 - (t - b) / FADE);
          else op = 1;
          if (i > 0 && t > a && t < a + FADE) op = clamp01((t - a) / FADE);
          if (op <= 0.001) { if (s.el.style.opacity !== '0') s.el.style.opacity = '0'; return; }
          s.el.style.opacity = op.toFixed(3);
          s.el.style.zIndex = String(1 + i);
          try { s.api.update(local, Object.assign({}, TWEAKS[s.kind], G)); } catch (e) { /* one bad frame */ }
        });
      });
    }
    _loop() {
      if (this._raf) return;
      const step = () => {
        this._raf = null;
        if (!this._vis) return;
        this._render(false);
        this._raf = requestAnimationFrame(step);
      };
      this._raf = requestAnimationFrame(step);
    }
  }
  customElements.define('tf-stage', TFStage);
})();
