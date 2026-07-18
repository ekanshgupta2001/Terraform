/* Horizon — WebGL world v3. Scenes: main (home/map), collection, pulp (purification line), mulch (bagging + application). */
(function () {
  'use strict';
  var ACCENT = 0xe11d3f, GREEN = 0x46c07d, BG = 0x050506;
  function whenThree(cb) { if (window.THREE) cb(); else setTimeout(function () { whenThree(cb); }, 60); }
  function ss(t, a, b) { var u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  class HorizonWorld extends HTMLElement {
    connectedCallback() {
      if (this._done) return; this._done = true;
      this.style.cssText = 'display:block;position:absolute;inset:0;overflow:hidden;background:#050506;';
      this.mode = 'home'; this.pTarget = 0; this.p = 0; this.px = 0; this.py = 0;
      this.motion = 'full'; this.density = 1; this._densityList = [];
      var self = this;
      whenThree(function () { try { self._boot(); } catch (e) { console.error('horizon-world boot failed', e); } });
    }
    setMode(m) { this.mode = m; if (m === 'collection' || m === 'pulp' || m === 'mulch') { this.pTarget = 0; this.p = 0; } }
    setProgress(t) { this.pTarget = Math.max(0, Math.min(1, t)); }
    setPointer(x, y) { this.px = x; this.py = y; }
    setMotion(m) { this.motion = m; }
    setDensity(d) {
      this.density = d;
      for (var i = 0; i < this._densityList.length; i++) {
        var it = this._densityList[i];
        it.geo.setDrawRange(0, Math.floor(it.n * Math.max(0.05, Math.min(2, d))));
      }
    }

    _boot() {
      var THREE = window.THREE, self = this;
      var renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(BG);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.55;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
      var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
      function resize() {
        var w = self.clientWidth || window.innerWidth, h = self.clientHeight || window.innerHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      }
      resize();
      if (window.ResizeObserver) new ResizeObserver(resize).observe(this); else window.addEventListener('resize', resize);

      // ============ helpers ============
      var _tmpV = new THREE.Vector3();
      function canvasTex(w, h, draw, rx, ry) {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        if (rx) t.repeat.set(rx, ry || 1);
        return t;
      }
      var GLOW = canvasTex(128, 128, function (ctx) {
        var g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,90,115,1)'); g.addColorStop(0.3, 'rgba(225,29,63,0.55)'); g.addColorStop(1, 'rgba(225,29,63,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      });
      var PUFF = canvasTex(64, 64, function (ctx) {
        var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      });
      var fabricBump = canvasTex(256, 256, function (ctx, w, h) {
        ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 2600; i++) {
          var v = 100 + Math.floor(Math.random() * 80);
          ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 1.4);
        }
        ctx.globalAlpha = 0.35;
        for (var y = 0; y < h; y += 3) { ctx.fillStyle = y % 6 ? '#6a6a6a' : '#969696'; ctx.fillRect(0, y, w, 1); }
      }, 3, 3);
      var metalBump = canvasTex(256, 256, function (ctx, w, h) {
        ctx.fillStyle = '#7d7d7d'; ctx.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += 2) {
          var v = 110 + Math.floor(Math.random() * 40);
          ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; ctx.fillRect(x, 0, 1, h);
        }
      }, 2, 1);
      var beltTex = canvasTex(128, 64, function (ctx, w, h) {
        ctx.fillStyle = '#0c0c0f'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#1d1d23'; ctx.lineWidth = 5;
        for (var x = -20; x < w + 20; x += 32) {
          ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 18, 0); ctx.stroke();
        }
      }, 5, 1);
      var roadTex = canvasTex(256, 128, function (ctx, w, h) {
        ctx.fillStyle = '#0a0a0d'; ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 900; i++) { ctx.globalAlpha = 0.16; ctx.fillStyle = Math.random() > 0.5 ? '#151519' : '#060608'; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        ctx.globalAlpha = 0.9; ctx.fillStyle = '#26262e';
        for (var x = 0; x < w; x += 42) ctx.fillRect(x, h / 2 - 2, 22, 4);
      }, 5, 1);
      var hazardTex = canvasTex(128, 32, function (ctx, w, h) {
        ctx.fillStyle = '#15151a'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#8a1626';
        for (var x = -20; x < w + 20; x += 24) {
          ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 12, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 12, h); ctx.fill();
        }
      }, 3, 1);
      var shaftTex = canvasTex(64, 256, function (ctx, w, h) {
        var g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(225,29,63,0)'); g.addColorStop(0.5, 'rgba(225,29,63,0.32)'); g.addColorStop(1, 'rgba(225,29,63,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        var g2 = ctx.createLinearGradient(0, 0, w, 0);
        g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
      });
      var leafTex = canvasTex(64, 128, function (ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#4a6b52';
        ctx.beginPath(); ctx.moveTo(w / 2, h);
        ctx.bezierCurveTo(0, h * 0.62, 4, h * 0.16, w / 2, 0);
        ctx.bezierCurveTo(w - 4, h * 0.16, w, h * 0.62, w / 2, h);
        ctx.fill();
        ctx.strokeStyle = '#33503c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w / 2, h); ctx.lineTo(w / 2, 6); ctx.stroke();
      });
      function makeGlow(w, h, opacity) {
        var m = new THREE.SpriteMaterial({ map: GLOW, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: opacity });
        var s = new THREE.Sprite(m); s.scale.set(w, h, 1); return s;
      }
      function makePoints(n, size, color, opacity) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        var m = new THREE.PointsMaterial({ color: color, size: size, transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false });
        var p = new THREE.Points(g, m);
        self._densityList.push({ geo: g, n: n });
        return p;
      }
      function M(color, rough, metal, o) {
        var opt = { color: color, roughness: rough, metalness: metal };
        if (o) for (var k in o) opt[k] = o[k];
        return new THREE.MeshStandardMaterial(opt);
      }
      function mesh(geo, mat, x, y, z, parent) {
        var m = new THREE.Mesh(geo, mat);
        if (x != null) m.position.set(x, y, z);
        m.castShadow = true; m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
      }
      function shadows(root) { root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
      function keyLight(scene, x, y, z, intensity, size) {
        var d = new THREE.DirectionalLight(0x9aa0b0, intensity);
        d.position.set(x, y, z); d.castShadow = true;
        d.shadow.mapSize.set(1024, 1024);
        d.shadow.camera.left = -size; d.shadow.camera.right = size;
        d.shadow.camera.top = size; d.shadow.camera.bottom = -size;
        d.shadow.camera.far = 80; d.shadow.bias = -0.0005;
        scene.add(d); return d;
      }
      function camPath(frames) {
        return function (t) {
          var i = 0; while (i < frames.length - 2 && t > frames[i + 1].t) i++;
          var a = frames[i], b = frames[i + 1], u = ss(t, a.t, b.t);
          return {
            pos: [lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u)],
            look: [lerp(a.look[0], b.look[0], u), lerp(a.look[1], b.look[1], u), lerp(a.look[2], b.look[2], u)]
          };
        };
      }
      function ground(scene, size) {
        var g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), M(0x101015, 1, 0));
        g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
        scene.add(new THREE.HemisphereLight(0x454b5e, 0x1a0c10, 0.6));
        return g;
      }
      // flying fabric scraps along a curve
      function scraps(curvePts, n, sz, taut, lightPal) {
        var curve = new THREE.CatmullRomCurve3(curvePts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
        var im = new THREE.InstancedMesh(new THREE.PlaneGeometry(sz, sz), M(0x9a9aa2, 0.95, 0, { side: THREE.DoubleSide }), n);
        var col = new THREE.Color();
        for (var i = 0; i < n; i++) {
          var r = Math.random();
          col.setHex(lightPal ? (r < 0.14 ? 0x8a1626 : (r < 0.5 ? 0xb9b9c0 : 0x8f8f98)) : (r < 0.14 ? 0x8a1626 : (r < 0.5 ? 0x3a3a42 : 0x22222a)));
          im.setColorAt(i, col);
        }
        var us = new Float32Array(n), js = new Float32Array(n), vs2 = new Float32Array(n);
        for (var k = 0; k < n; k++) { us[k] = Math.random(); js[k] = Math.random() * 6.28; vs2[k] = 0.05 + Math.random() * 0.04; }
        var dummy = new THREE.Object3D();
        return {
          mesh: im,
          update: function (time, act) {
            im.visible = act > 0.02; if (!im.visible) return;
            for (var i = 0; i < n; i++) {
              var u = (us[i] + time * vs2[i]) % 1;
              curve.getPoint(u, _tmpV);
              var jj = taut ? 0.35 : 1;
              dummy.position.set(_tmpV.x + Math.sin(time * 1.4 + js[i]) * 0.04 * jj, _tmpV.y - Math.sin(u * Math.PI) * 0.05 * jj + Math.cos(time * 1.2 + js[i]) * 0.03 * jj, _tmpV.z + Math.sin(time * 1.1 + js[i] * 2) * 0.04 * jj);
              dummy.rotation.set((taut ? -1.1 : -0.9) + Math.sin(time * 2.1 + js[i]) * 0.45 * jj, js[i], Math.sin(time * 1.7 + js[i] * 1.6) * 0.35 * jj + u * 0.8 * (taut ? 0.1 : 1));
              var fade = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.16);
              var s = act * fade * (0.75 + 0.4 * Math.sin(js[i] * 9));
              dummy.scale.set(s, s, s);
              dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
            }
            im.instanceMatrix.needsUpdate = true;
          }
        };
      }
      // tumbling tan fibre tufts along a curve (mulch / cotton fibre)
      function tufts(curvePts, n, sz, taut) {
        var curve = new THREE.CatmullRomCurve3(curvePts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
        var im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(sz, 0), M(0xa9855a, 1, 0, { bumpMap: fabricBump, bumpScale: 0.03 }), n);
        var col = new THREE.Color(), tans = [0xb99a6f, 0xa9855a, 0x96714a, 0x87643f, 0xc2a67e];
        for (var i = 0; i < n; i++) im.setColorAt(i, col.setHex(tans[i % tans.length]));
        var us = new Float32Array(n), js = new Float32Array(n), vs2 = new Float32Array(n);
        for (var k = 0; k < n; k++) { us[k] = Math.random(); js[k] = Math.random() * 6.28; vs2[k] = 0.05 + Math.random() * 0.04; }
        var dummy = new THREE.Object3D();
        return {
          mesh: im,
          update: function (time, act) {
            im.visible = act > 0.02; if (!im.visible) return;
            for (var i = 0; i < n; i++) {
              var u = (us[i] + time * (vs2[i] + 0.015)) % 1;
              curve.getPoint(u, _tmpV);
              var jj = taut ? 0.25 : 1;
              dummy.position.set(_tmpV.x + Math.sin(time * 1.5 + js[i]) * 0.035 * jj, _tmpV.y + Math.cos(time * 1.3 + js[i]) * 0.03 * jj, _tmpV.z + Math.sin(time * 1.2 + js[i] * 2) * 0.035 * jj);
              dummy.rotation.set(js[i] + Math.sin(time * 1.8 + js[i]) * 0.6 * jj, js[i] * 2, Math.sin(time * 1.5 + js[i]) * 0.5 * jj);
              var fade = Math.min(1, u / 0.14) * Math.min(1, (1 - u) / 0.18);
              var s = act * fade * (0.6 + 0.6 * Math.abs(Math.sin(js[i] * 7)));
              dummy.scale.set(s * 1.3, s * 0.8, s);
              dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
            }
            im.instanceMatrix.needsUpdate = true;
          }
        };
      }
      // fluffy fibre pile (cluster of deformed spheres)
      function fibrePile(scene, x, z, r, color) {
        var g = new THREE.Group();
        var mat = M(color, 0.98, 0, { bumpMap: fabricBump, bumpScale: 0.05 });
        var lumps = [[0, 0.32, 0, 1], [0.5, 0.2, 0.3, 0.62], [-0.5, 0.22, -0.2, 0.7], [0.15, 0.2, -0.5, 0.55], [-0.2, 0.2, 0.5, 0.5], [0.05, 0.62, 0.08, 0.66]];
        lumps.forEach(function (l) {
          var s = mesh(new THREE.SphereGeometry(r * l[3], 14, 10), mat, l[0] * r * 1.6, l[1] * r * 1.7, l[2] * r * 1.6, g);
          s.scale.y = 0.62;
        });
        g.position.set(x, 0, z); shadows(g); scene.add(g);
        return g;
      }
      var S = this.S = {};

      // ============ MAIN (home + map): dunes + eclipse ============
      (function buildMain() {
        var scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.FogExp2(BG, 0.016);
        scene.add(new THREE.AmbientLight(0x32323e, 1.3));
        var rim = new THREE.DirectionalLight(0xff2545, 0.85); rim.position.set(0, 10, -40); scene.add(rim);
        var fill = new THREE.DirectionalLight(0x8a90a5, 0.4); fill.position.set(-10, 12, 10); scene.add(fill);
        var sweep = new THREE.PointLight(ACCENT, 1.8, 40, 2); sweep.position.set(5, 4, 0); scene.add(sweep);
        var geo = new THREE.PlaneGeometry(110, 70, 120, 70);
        var dunes = new THREE.Mesh(geo, M(0x1a1a21, 0.9, 0.14));
        dunes.rotation.x = -Math.PI / 2; dunes.position.y = -2.6; scene.add(dunes);
        var base = geo.attributes.position.array.slice();
        var ecl = new THREE.Group(); ecl.position.set(0, 7, -52); scene.add(ecl);
        var glowBig = makeGlow(58, 58, 0.55); glowBig.position.z = -2; ecl.add(glowBig);
        var glowCore = makeGlow(30, 30, 0.95); glowCore.position.z = -1; ecl.add(glowCore);
        var shafts = new THREE.Group();
        for (var i = 0; i < 7; i++) {
          var sp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 46), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
          sp.rotation.z = (i / 7) * Math.PI;
          shafts.add(sp);
        }
        shafts.position.z = -1.5; ecl.add(shafts);
        var disc = new THREE.Mesh(new THREE.CircleGeometry(8, 72), new THREE.MeshBasicMaterial({ color: 0x030304 }));
        ecl.add(disc);
        var ring = new THREE.Mesh(new THREE.TorusGeometry(8.05, 0.1, 16, 144), new THREE.MeshBasicMaterial({ color: 0xff4460 }));
        ecl.add(ring);
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(9.4, 0.02, 8, 144), new THREE.MeshBasicMaterial({ color: 0xe11d3f, transparent: true, opacity: 0.32 }));
        ecl.add(ring2);
        var hline = makeGlow(120, 7, 0.5); hline.position.set(0, 0.4, -48); scene.add(hline);
        var dn = 900, dust = makePoints(dn, 0.06, 0xff4460, 0.5);
        var dp = dust.geometry.attributes.position.array, dv = new Float32Array(dn);
        for (var d = 0; d < dn; d++) {
          dp[d * 3] = (Math.random() - 0.5) * 70; dp[d * 3 + 1] = Math.random() * 16 - 2; dp[d * 3 + 2] = (Math.random() - 0.5) * 60 - 10;
          dv[d] = 0.1 + Math.random() * 0.4;
        }
        scene.add(dust);
        var en = 360, embers = makePoints(en, 0.12, 0xff3050, 0.85);
        var ep = embers.geometry.attributes.position.array, eu = new Float32Array(en), ea = new Float32Array(en), er = new Float32Array(en);
        for (var e = 0; e < en; e++) { eu[e] = Math.random(); ea[e] = Math.random() * 6.28; er[e] = 2 + Math.random() * 14; }
        scene.add(embers);
        var mn = 120, motes = makePoints(mn, 0.09, GREEN, 0.5);
        var mArr = motes.geometry.attributes.position.array, mX = new Float32Array(mn), mZ = new Float32Array(mn), mU = new Float32Array(mn);
        for (var mi = 0; mi < mn; mi++) { mX[mi] = (Math.random() - 0.5) * 60; mZ[mi] = (Math.random() - 0.5) * 40 - 8; mU[mi] = Math.random(); }
        scene.add(motes);
        S.main = {
          scene: scene,
          update: function (time) {
            var arr = geo.attributes.position.array;
            for (var i = 0; i < arr.length; i += 3) {
              var x = base[i], y = base[i + 1];
              arr[i + 2] = 0.8 * Math.sin(x * 0.22 + time * 0.5) * Math.cos(y * 0.19 - time * 0.34)
                + 0.45 * Math.sin((x + y) * 0.13 + time * 0.65)
                + 0.25 * Math.sin(x * 0.6 - time * 0.95) * Math.sin(y * 0.45 + time * 0.28);
            }
            geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
            sweep.position.x = Math.sin(time * 0.2) * 9; sweep.position.z = Math.cos(time * 0.16) * 6 - 2;
            shafts.rotation.z = time * 0.02;
            glowCore.material.opacity = 0.8 + Math.sin(time * 0.7) * 0.15;
            for (var j = 0; j < dn; j++) {
              dp[j * 3 + 1] += dv[j] * 0.014;
              if (dp[j * 3 + 1] > 15) dp[j * 3 + 1] = -2;
            }
            dust.geometry.attributes.position.needsUpdate = true;
            for (var k = 0; k < en; k++) {
              var u = (eu[k] + time * 0.016) % 1;
              var rr = er[k] * (1 - u * 0.75);
              ep[k * 3] = Math.cos(ea[k] + u * 3) * rr;
              ep[k * 3 + 1] = 1 + u * 7 + Math.sin(u * 12 + ea[k]) * 0.5;
              ep[k * 3 + 2] = -6 - u * 44;
            }
            embers.geometry.attributes.position.needsUpdate = true;
            for (var q3 = 0; q3 < mn; q3++) {
              var mu = (mU[q3] + time * 0.014) % 1;
              mArr[q3 * 3] = mX[q3] + Math.sin(time * 0.4 + q3) * 0.9;
              mArr[q3 * 3 + 1] = -1.5 + mu * 7;
              mArr[q3 * 3 + 2] = mZ[q3];
            }
            motes.geometry.attributes.position.needsUpdate = true;
          },
          cam: function (mode) {
            return mode === 'map'
              ? { pos: [0, 13, 30], look: [0, 3, -20] }
              : { pos: [0, 1.4, 11], look: [0, 4.2, -30] };
          }
        };
      })();

      // ============ COLLECTION: bins/factory -> trucks -> depot press ============
      (function buildCollection() {
        var scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.FogExp2(BG, 0.021);
        scene.add(new THREE.AmbientLight(0x3a3a48, 1.3));
        keyLight(scene, 8, 16, 10, 1.0, 22);
        ground(scene, 180);
        var road = new THREE.Mesh(new THREE.PlaneGeometry(60, 4.4), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 1 }));
        road.rotation.x = -Math.PI / 2; road.position.set(0, 0.015, 2); road.receiveShadow = true; scene.add(road);
        // city skyline
        var winTex = canvasTex(128, 256, function (ctx, w, h) {
          ctx.fillStyle = '#111118'; ctx.fillRect(0, 0, w, h);
          for (var y = 10; y < h - 12; y += 15) for (var x = 7; x < w - 8; x += 13) {
            if (Math.random() < 0.32) {
              ctx.fillStyle = Math.random() < 0.1 ? '#3fae6a' : (Math.random() < 0.45 ? '#c99a58' : '#4c5266');
              ctx.globalAlpha = 0.4 + Math.random() * 0.6; ctx.fillRect(x, y, 6, 8); ctx.globalAlpha = 1;
            }
          }
        });
        for (var bd = 0; bd < 7; bd++) {
          var bw2 = 3.2 + (bd % 3) * 1.2, bh2 = 5 + ((bd * 2.7) % 7);
          var bmat = new THREE.MeshStandardMaterial({ color: 0x171720, roughness: 0.9, metalness: 0.1, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.5 });
          mesh(new THREE.BoxGeometry(bw2, bh2, 2.6), bmat, -17 + bd * 5.6, bh2 / 2, -12 - (bd % 3) * 2.6, scene);
          if (bd % 2) mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), M(0x272935, 0.6, 0.6), -17 + bd * 5.6, bh2 + 0.7, -12 - (bd % 3) * 2.6, scene);
          if (bd % 3 === 0) mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.8, 10), M(0x1c1d25, 0.8, 0.3), -16.2 + bd * 5.6, bh2 + 0.4, -11.6 - (bd % 3) * 2.6, scene);
        }
        // street trees
        var trunkMat = M(0x2a1c14, 0.95, 0), folMat = M(0x2e6b45, 0.9, 0, { flatShading: true });
        [[-13.6, 6.6], [-4.9, 6.4], [13.6, 4.6]].forEach(function (tp) {
          mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.15, 8), trunkMat, tp[0], 0.57, tp[1], scene);
          var fol = mesh(new THREE.IcosahedronGeometry(0.75, 1), folMat, tp[0], 1.6, tp[1], scene);
          fol.scale.y = 1.25;
          mesh(new THREE.IcosahedronGeometry(0.48, 1), folMat, tp[0] + 0.42, 1.25, tp[1] + 0.22, scene);
        });
        // sidewalk + clothes piles
        var walk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.12, 3.2), M(0x1d1d24, 0.95, 0));
        walk.position.set(-9.2, 0.06, 5.0); walk.receiveShadow = true; scene.add(walk);
        var pileCols = [0x33333d, 0x8a1626, 0x424250, 0x2c2c36, 0x263140];
        for (var cp = 0; cp < 5; cp++) {
          var pile = mesh(new THREE.BoxGeometry(0.52 + (cp % 3) * 0.09, 0.15, 0.42), M(pileCols[cp], 0.98, 0, { bumpMap: fabricBump, bumpScale: 0.035 }), -6.35 + (cp % 2) * 0.14, 0.16 + cp * 0.15, 4.35, scene);
          pile.rotation.y = cp * 0.45;
        }
        // donation bins (green recycling signage)
        function bin(x, z, ry) {
          var g = new THREE.Group();
          mesh(new THREE.BoxGeometry(1.2, 1.7, 1.05), M(0x1e1f27, 0.6, 0.5, { bumpMap: metalBump, bumpScale: 0.01 }), 0, 0.85, 0, g);
          var hood = mesh(new THREE.BoxGeometry(1.2, 0.55, 0.8), M(0x191a20, 0.55, 0.55), 0, 1.86, 0.14, g);
          hood.rotation.x = -0.42;
          mesh(new THREE.BoxGeometry(0.78, 0.1, 0.06), M(0x020203, 1, 0), 0, 1.62, 0.56, g);
          var sign = mesh(new THREE.PlaneGeometry(0.82, 0.5), M(0x0c0c10, 0.8, 0.1, { emissive: 0x1f7a4a, emissiveIntensity: 0.95 }), 0, 0.95, 0.531, g);
          sign.castShadow = false;
          var arrows = mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 28), M(0x0d120f, 0.6, 0.2, { emissive: 0x46c07d, emissiveIntensity: 1.3 }), 0, 0.98, 0.545, g);
          arrows.castShadow = false;
          mesh(new THREE.BoxGeometry(0.55, 0.05, 0.02), M(0xd8d6da, 0.8, 0, { emissive: 0x55555c, emissiveIntensity: 0.4 }), 0, 0.72, 0.535, g);
          for (var f = 0; f < 2; f++) mesh(new THREE.BoxGeometry(0.12, 0.12, 0.9), M(0x14141a, 0.9, 0.2), f ? 0.45 : -0.45, 0.06, 0, g);
          g.position.set(x, 0, z); g.rotation.y = ry || 0;
          shadows(g); scene.add(g); return g;
        }
        bin(-10.4, 5.2, 0.12); bin(-8.9, 5.3, -0.06); bin(-7.4, 5.15, 0.05);
        // street lamp + cone
        var lamp = new THREE.Group();
        mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 10), M(0x191a20, 0.6, 0.6), 0, 2.2, 0, lamp);
        mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), M(0x191a20, 0.6, 0.6), 0.5, 4.35, 0, lamp).rotation.z = Math.PI / 2;
        mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), M(0x0c0c10, 0.5, 0.5, { emissive: 0xffc9a8, emissiveIntensity: 0.9 }), 1, 4.28, 0, lamp);
        var lampLight = new THREE.PointLight(0xffc9a8, 1.1, 10, 2); lampLight.position.set(1, 4.1, 0); lamp.add(lampLight);
        lamp.position.set(-12.2, 0, 4.6); shadows(lamp); scene.add(lamp);
        var cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc9a8, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        cone.position.set(-11.2, 2.3, 4.6); scene.add(cone);
        // partner factory
        var fac = new THREE.Group();
        mesh(new THREE.BoxGeometry(6.2, 2.7, 3.8), M(0x1b1c24, 0.75, 0.35, { bumpMap: metalBump, bumpScale: 0.012 }), 0, 1.35, 0, fac);
        for (var s = 0; s < 3; s++) {
          var saw = mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.7, 3), M(0x181920, 0.7, 0.4), -1.9 + s * 1.9, 3.1, 0, fac);
          saw.rotation.set(Math.PI / 2, 0, Math.PI / 6);
          var win = mesh(new THREE.PlaneGeometry(1.1, 0.62), M(0x0c0c10, 0.8, 0.1, { emissive: 0x8a1626, emissiveIntensity: 0.85 }), -1.9 + s * 1.9, 3.32, 0.62, fac);
          win.rotation.x = -0.52; win.castShadow = false;
        }
        for (var w = 0; w < 3; w++) mesh(new THREE.PlaneGeometry(0.95, 0.6), M(0x08080b, 0.9, 0, { emissive: 0x651019, emissiveIntensity: 0.55 }), -1.8 + w * 1.8, 1.35, 1.905, fac).castShadow = false;
        mesh(new THREE.BoxGeometry(1.1, 1.5, 0.08), M(0x14141a, 0.85, 0.2), 2.4, 0.75, 1.92, fac);
        for (var r = 0; r < 3; r++) {
          var roll = mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 20), M(0x1c161c, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.02 }), -1.2 + r * 1.05, 0.42, 3.1, fac);
          roll.rotation.z = Math.PI / 2;
        }
        var roll2 = mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 20), M(0x241017, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.02 }), -0.68, 1.15, 3.1, fac);
        roll2.rotation.z = Math.PI / 2;
        fac.position.set(10.2, 0, -3.4); fac.rotation.y = -0.14; shadows(fac); scene.add(fac);
        var facLight = new THREE.PointLight(ACCENT, 1.1, 18, 2); facLight.position.set(10, 4.5, 0); scene.add(facLight);
        var binLight = new THREE.PointLight(ACCENT, 0.9, 14, 2); binLight.position.set(-9, 3.4, 4); scene.add(binLight);
        // trucks (open-top collection boxes so fabric lands inside)
        function truck(flip) {
          var g = new THREE.Group();
          mesh(new THREE.BoxGeometry(1.05, 1.0, 1.35), M(0x232430, 0.5, 0.6), 1.45, 0.82, 0, g);
          mesh(new THREE.PlaneGeometry(0.9, 0.4), M(0x08080b, 0.4, 0.2, { emissive: 0x3c3f4a, emissiveIntensity: 0.5 }), 1.98, 1.05, 0, g).rotation.y = Math.PI / 2;
          // open-top cargo box: floor + 4 walls
          var wallM = M(0x1b1c22, 0.7, 0.4, { bumpMap: metalBump, bumpScale: 0.012 });
          mesh(new THREE.BoxGeometry(2.5, 0.12, 1.45), wallM, -0.55, 0.42, 0, g);
          mesh(new THREE.BoxGeometry(2.5, 1.15, 0.09), wallM, -0.55, 1.02, 0.68, g);
          mesh(new THREE.BoxGeometry(2.5, 1.15, 0.09), wallM, -0.55, 1.02, -0.68, g);
          mesh(new THREE.BoxGeometry(0.09, 1.15, 1.45), wallM, -1.75, 1.02, 0, g);
          mesh(new THREE.BoxGeometry(0.09, 1.15, 1.45), wallM, 0.65, 1.02, 0, g);
          // fabric load inside (grows as truck is filled)
          var load = mesh(new THREE.BoxGeometry(2.2, 0.55, 1.2), M(0x2b2b33, 0.98, 0, { bumpMap: fabricBump, bumpScale: 0.05 }), -0.55, 0.75, 0, g);
          mesh(new THREE.PlaneGeometry(2.3, 0.34), M(0x0c0c10, 0.8, 0.1, { emissive: 0x8a1626, emissiveIntensity: 0.8 }), -0.55, 1.1, 0.732, g).castShadow = false;
          var wheels = [];
          [[1.45, 0.62], [-0.2, 0.62], [-1.25, 0.62]].forEach(function (wp) {
            [-0.62, 0.62].forEach(function (zz) {
              var wh = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16), M(0x14141a, 0.9, 0.1), wp[0], 0.32, zz, g);
              wh.rotation.x = Math.PI / 2; wheels.push(wh);
            });
          });
          var head = makeGlow(1.6, 1.0, 0.5); head.position.set(2.3, 0.7, 0); g.add(head);
          if (flip) g.rotation.y = Math.PI;
          shadows(g); scene.add(g);
          return { g: g, wheels: wheels, load: load, lastX: 0 };
        }
        var tA = truck(false), tB = truck(true);
        // load streams: source -> truck box
        var scA = scraps([[-8.9, 2.25, 4.65], [-9.15, 3.2, 3.5], [-9.2, 2.7, 2.3], [-9.15, 1.1, 1.4]], 120, 0.3);
        var scB = scraps([[9.3, 2.3, -2.1], [9.9, 3.3, -0.3], [9.85, 2.8, 1.6], [9.75, 1.1, 2.7]], 120, 0.3);
        // unload streams: truck box -> press
        var scA2 = scraps([[-3.75, 1.35, 1.4], [-3.3, 3.0, 1.6], [-1.5, 2.9, 1.9], [-0.1, 1.0, 2]], 110, 0.28);
        var scB2 = scraps([[4.35, 1.35, 2.7], [3.8, 3.1, 2.6], [1.7, 2.9, 2.3], [0.1, 1.0, 2]], 110, 0.28);
        scene.add(scA.mesh); scene.add(scB.mesh); scene.add(scA2.mesh); scene.add(scB2.mesh);
        // depot: canopy + baling press
        var depot = new THREE.Group();
        [-1.9, 1.9].forEach(function (dx) {
          mesh(new THREE.BoxGeometry(0.16, 3.9, 0.16), M(0x1f2129, 0.5, 0.7), dx, 1.95, 3.6, depot);
          mesh(new THREE.BoxGeometry(0.16, 3.9, 0.16), M(0x1f2129, 0.5, 0.7), dx, 1.95, 0.4, depot);
        });
        var canopy = mesh(new THREE.BoxGeometry(4.6, 0.12, 4.0), M(0x1b1c24, 0.7, 0.4), 0, 3.95, 2, depot);
        mesh(new THREE.PlaneGeometry(4.2, 0.5), M(0x0c0c10, 0.8, 0.1, { emissive: 0x8a1626, emissiveIntensity: 0.9 }), 0, 3.6, 4.01, depot).castShadow = false;
        var canLight = new THREE.PointLight(0xffd9c2, 1.2, 9, 2); canLight.position.set(0, 3.4, 2); depot.add(canLight);
        shadows(depot); scene.add(depot);
        var press = new THREE.Group();
        mesh(new THREE.BoxGeometry(0.3, 3.3, 0.4), M(0x1f2129, 0.5, 0.7), -1.45, 1.65, 0, press);
        mesh(new THREE.BoxGeometry(0.3, 3.3, 0.4), M(0x1f2129, 0.5, 0.7), 1.45, 1.65, 0, press);
        mesh(new THREE.BoxGeometry(3.2, 0.4, 0.6), M(0x1f2129, 0.5, 0.7), 0, 3.5, 0, press);
        mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 12), M(0x262732, 0.4, 0.8), 0, 2.85, 0, press);
        var plate = mesh(new THREE.BoxGeometry(2.3, 0.2, 1.6), M(0x242530, 0.45, 0.75), 0, 2.5, 0, press);
        var hz = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.22), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.8 }));
        hz.position.set(0, 0.25, 0.81); press.add(hz);
        mesh(new THREE.BoxGeometry(2.7, 0.12, 1.9), M(0x191a20, 0.7, 0.4), 0, 0.06, 0, press);
        press.position.set(0, 0, 2); shadows(press); scene.add(press);
        var bale = new THREE.Group();
        mesh(new THREE.BoxGeometry(2.0, 1.35, 1.4), M(0x2a2a32, 0.98, 0, { bumpMap: fabricBump, bumpScale: 0.05 }), 0, 0, 0, bale);
        var strapMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0 });
        var st1 = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.07, 1.44), strapMat); st1.position.y = 0.28; bale.add(st1);
        var st2 = st1.clone(); st2.position.y = -0.28; bale.add(st2);
        bale.position.set(0, 0.85, 2); shadows(bale); scene.add(bale);
        var baleLight = new THREE.PointLight(ACCENT, 0, 10, 2); baleLight.position.set(0, 3.2, 3.4); scene.add(baleLight);
        var cam = camPath([
          { t: 0, pos: [0, 6.5, 20], look: [0, 1.2, 0] },
          { t: 0.14, pos: [-13.5, 2.4, 10], look: [-9, 1.3, 4.8] },
          { t: 0.34, pos: [-11.5, 3, 6.5], look: [-9.1, 1.3, 2] },
          { t: 0.5, pos: [14.5, 3.4, 3], look: [10, 1.6, -2.8] },
          { t: 0.66, pos: [11.5, 3, 6.5], look: [9.7, 1.4, 2.4] },
          { t: 0.84, pos: [4.5, 4.2, 11], look: [0.5, 1.5, 2] },
          { t: 1, pos: [2.6, 1.9, 6.4], look: [0, 1.1, 2] }
        ]);
        S.collection = {
          scene: scene,
          update: function (time, dt, p) {
            // truck A: arrive at bins, get loaded, haul to depot
            var ax = lerp(-19, -8.6, ss(p, 0.04, 0.16)) + lerp(0, 5.4, ss(p, 0.4, 0.54));
            tA.g.position.set(ax, 0, 1.4);
            // truck B: arrive at factory, get loaded, haul to depot
            var bx = lerp(19, 9.2, ss(p, 0.42, 0.52)) - lerp(0, 6.0, ss(p, 0.66, 0.78));
            tB.g.position.set(bx, 0, 2.7);
            var da = ax - tA.lastX; tA.lastX = ax;
            var db = bx - tB.lastX; tB.lastX = bx;
            tA.wheels.forEach(function (w) { w.rotation.y -= da * 3.1; });
            tB.wheels.forEach(function (w) { w.rotation.y += db * 3.1; });
            // load streams into the open truck boxes
            var aAct = ss(p, 0.18, 0.28) * (1 - ss(p, 0.36, 0.42));
            var bAct = ss(p, 0.52, 0.6) * (1 - ss(p, 0.63, 0.68));
            scA.update(time, aAct); scB.update(time, bAct);
            // cargo load level rises as each truck is filled, drops when unloaded
            var la = 0.12 + 0.5 * ss(p, 0.2, 0.4) - 0.5 * ss(p, 0.56, 0.68);
            tA.load.scale.y = Math.max(0.08, la); tA.load.position.y = 0.48 + 0.28 * Math.max(0.08, la);
            var lb = 0.12 + 0.5 * ss(p, 0.52, 0.66) - 0.5 * ss(p, 0.78, 0.88);
            tB.load.scale.y = Math.max(0.08, lb); tB.load.position.y = 0.48 + 0.28 * Math.max(0.08, lb);
            // unload streams truck -> press
            scA2.update(time, ss(p, 0.56, 0.64) * (1 - ss(p, 0.68, 0.74)));
            scB2.update(time, ss(p, 0.78, 0.84) * (1 - ss(p, 0.88, 0.93)));
            // bale grows in two pours, then is pressed and strapped
            var bs = Math.max(0.001, 0.55 * ss(p, 0.58, 0.7) + 0.45 * ss(p, 0.79, 0.88));
            var squash = ss(p, 0.88, 0.93) - ss(p, 0.95, 1) * 0.25;
            bale.scale.set(bs, Math.max(0.001, bs * (1 - 0.16 * squash)), bs);
            bale.position.y = 0.85 * bs * (1 - 0.16 * squash) + 0.12;
            plate.position.y = lerp(2.5, 1.72, ss(p, 0.88, 0.93)) + ss(p, 0.95, 1) * 0.5;
            strapMat.opacity = ss(p, 0.93, 0.98);
            baleLight.intensity = bs * 2;
            binLight.intensity = 0.5 + aAct * 1.4;
            facLight.intensity = 0.5 + bAct * 1.4;
          },
          cam: cam
        };
      })();

      // ============ PULP: mechanical purification line ============
      (function buildPulp() {
        var scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.FogExp2(BG, 0.021);
        scene.add(new THREE.AmbientLight(0x3a3a48, 1.25));
        keyLight(scene, -6, 16, 12, 0.95, 18);
        ground(scene, 150);
        var steel = M(0x1f2129, 0.35, 0.85, { bumpMap: metalBump, bumpScale: 0.01 });
        var steelD = M(0x191a21, 0.5, 0.7, { bumpMap: metalBump, bumpScale: 0.01 });
        // floor markings
        var lane = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.4), M(0x14141a, 0.98, 0));
        lane.rotation.x = -Math.PI / 2; lane.position.set(-0.5, 0.01, 0); lane.receiveShadow = true; scene.add(lane);
        [[-0.5, 1.85], [-0.5, -1.85]].forEach(function (lp) {
          var stripe = new THREE.Mesh(new THREE.PlaneGeometry(19, 0.1), new THREE.MeshBasicMaterial({ color: 0x6e1424 }));
          stripe.rotation.x = -Math.PI / 2; stripe.position.set(lp[0], 0.02, lp[1]); scene.add(stripe);
        });
        // ---- 1. rotary cutter ----
        var cutter = new THREE.Group();
        mesh(new THREE.BoxGeometry(2.2, 1.9, 1.7), steelD, 0, 1.35, 0, cutter);
        var chopHop = mesh(new THREE.CylinderGeometry(0.95, 0.42, 1.0, 4), steel, 0, 2.85, 0, cutter);
        chopHop.rotation.y = Math.PI / 4;
        var hzc = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.2), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.8 }));
        hzc.position.set(0, 2.32, 0.86); cutter.add(hzc);
        // visible blade drum in side slot
        mesh(new THREE.BoxGeometry(1.5, 0.7, 0.1), M(0x0a0a0d, 0.9, 0.2), 0, 1.25, 0.81, cutter);
        var drum = new THREE.Group();
        var drumCore = mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.3, 16), M(0x2c2d3a, 0.35, 0.9), 0, 0, 0, drum);
        drumCore.rotation.z = Math.PI / 2;
        for (var bl = 0; bl < 6; bl++) {
          var blade = mesh(new THREE.BoxGeometry(1.28, 0.05, 0.14), M(0x3a3c4a, 0.3, 0.95), 0, 0, 0, drum);
          blade.rotation.x = bl * Math.PI / 3; blade.translateZ(0.3);
        }
        drum.position.set(0, 1.25, 0.75); cutter.add(drum);
        for (var cf = 0; cf < 2; cf++) mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), steelD, cf ? 0.85 : -0.85, 0.25, 0, cutter);
        cutter.position.set(-8, 0, 0); shadows(cutter); scene.add(cutter);
        var beltCOTex = beltTex.clone(); beltCOTex.needsUpdate = true;
        var beltCO = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.9), new THREE.MeshStandardMaterial({ map: beltCOTex, roughness: 0.9 }));
        beltCO.position.set(-5.95, 1.72, 0.1); beltCO.rotation.z = 0.5; beltCO.castShadow = true; scene.add(beltCO);
        mesh(new THREE.BoxGeometry(0.13, 1.1, 0.13), steelD, -6.6, 0.55, 0.45, scene);
        mesh(new THREE.BoxGeometry(0.13, 2.0, 0.13), steelD, -5.3, 1.0, 0.45, scene);
        var cutLight = new THREE.PointLight(ACCENT, 1.0, 9, 2); cutLight.position.set(-8, 3.6, 1.2); scene.add(cutLight);
        var inLight = new THREE.PointLight(0xd8dce8, 1.3, 10, 2); inLight.position.set(-11, 3.6, 1.6); scene.add(inLight);
        // infeed conveyor into cutter
        var feedBeltTex = beltTex.clone(); feedBeltTex.needsUpdate = true;
        var feedBelt = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 1.2), new THREE.MeshStandardMaterial({ map: feedBeltTex, roughness: 0.9 }));
        feedBelt.position.set(-11.0, 1.95, 0); feedBelt.rotation.z = 0.45; feedBelt.castShadow = true; scene.add(feedBelt);
        [-0.62, 0.62].forEach(function (rz2) {
          var srail = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.2, 0.06), steelD);
          srail.position.set(-11.0, 2.1, rz2); srail.rotation.z = 0.45; srail.castShadow = true; scene.add(srail);
        });
        [[-13.0, 0.42], [-11.0, 0.9], [-9.3, 1.35]].forEach(function (lp2) {
          mesh(new THREE.BoxGeometry(0.14, lp2[1] * 2, 0.14), steelD, lp2[0], lp2[1], 0.5, scene);
          mesh(new THREE.BoxGeometry(0.14, lp2[1] * 2, 0.14), steelD, lp2[0], lp2[1], -0.5, scene);
        });
        [[-13.35, 0.88], [-8.75, 2.96]].forEach(function (rp2) {
          var rol = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), steel, rp2[0], rp2[1], 0, scene);
          rol.rotation.x = Math.PI / 2;
        });
        // metal-detector arch over infeed
        var arch = new THREE.Group();
        mesh(new THREE.BoxGeometry(0.22, 1.3, 0.5), steel, 0, 0.65, 0.75, arch);
        mesh(new THREE.BoxGeometry(0.22, 1.3, 0.5), steel, 0, 0.65, -0.75, arch);
        mesh(new THREE.BoxGeometry(0.22, 0.24, 2.0), steel, 0, 1.4, 0, arch);
        var archLED = mesh(new THREE.PlaneGeometry(0.14, 0.08), M(0x0d120f, 0.5, 0.2, { emissive: 0x46c07d, emissiveIntensity: 1.6 }), 0.12, 1.4, 0, arch);
        archLED.rotation.y = Math.PI / 2; archLED.castShadow = false;
        arch.position.set(-10.6, 2.15, 0); shadows(arch); scene.add(arch);
        // ---- 2. fibre opener (spiked drum, half-open housing) ----
        var opener = new THREE.Group();
        var housing = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 26, 1, true, Math.PI * 0.15, Math.PI * 1.2), steel);
        housing.rotation.z = Math.PI / 2; housing.position.y = 1.5; housing.castShadow = true; opener.add(housing);
        var spikeDrum = new THREE.Group();
        var sd = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.7, 18), M(0x262732, 0.4, 0.85), 0, 0, 0, spikeDrum);
        sd.rotation.z = Math.PI / 2;
        for (var sk = 0; sk < 26; sk++) {
          var spike = mesh(new THREE.ConeGeometry(0.045, 0.2, 5), M(0x3a3c4a, 0.3, 0.9), 0, 0, 0, spikeDrum);
          var sa = (sk % 13) * (Math.PI * 2 / 13);
          spike.position.set(-0.7 + (sk < 13 ? 0 : 0.7), Math.cos(sa) * 0.62, Math.sin(sa) * 0.62);
          spike.lookAt(spike.position.clone().multiplyScalar(2).setX(spike.position.x));
          spike.rotateX(Math.PI / 2);
        }
        spikeDrum.position.y = 1.5; opener.add(spikeDrum);
        [-0.75, 0.75].forEach(function (ox) { mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), steelD, ox, 0.55, 0, opener); });
        opener.position.set(-4.6, 0, 0); shadows(opener); scene.add(opener);
        // dust duct + cyclone (dust control)
        var duct = mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 10), steelD, -6.3, 3.6, -0.9, scene);
        duct.rotation.z = Math.PI / 2 - 0.18;
        var cyc = new THREE.Group();
        mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 18), steel, 0, 3.4, 0, cyc);
        mesh(new THREE.CylinderGeometry(0.55, 0.1, 1.4, 18), steel, 0, 2.15, 0, cyc);
        mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8), steelD, 0, 4.4, 0, cyc);
        mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), steelD, 0, 1.2, 0, cyc);
        cyc.position.set(-3.2, 0, -2.2); shadows(cyc); scene.add(cyc);
        // ---- 3. warm-water wash tank ----
        var tank = new THREE.Group();
        var tw = 4.2, td = 2.3, th = 1.9;
        var wallM2 = M(0x1f2129, 0.35, 0.8, { bumpMap: metalBump, bumpScale: 0.012 });
        mesh(new THREE.BoxGeometry(tw, 0.14, td), wallM2, 0, 0.07, 0, tank);
        mesh(new THREE.BoxGeometry(tw, th, 0.12), wallM2, 0, th / 2, td / 2, tank);
        mesh(new THREE.BoxGeometry(tw, th, 0.12), wallM2, 0, th / 2, -td / 2, tank);
        mesh(new THREE.BoxGeometry(0.12, th, td), wallM2, -tw / 2, th / 2, 0, tank);
        mesh(new THREE.BoxGeometry(0.12, th, td), wallM2, tw / 2, th / 2, 0, tank);
        [-1.2, 0, 1.2].forEach(function (rx) {
          var rib = mesh(new THREE.BoxGeometry(0.1, th + 0.1, 0.1), M(0x272935, 0.4, 0.8), rx, th / 2, td / 2 + 0.08, tank);
          rib.castShadow = true;
        });
        // paddle shaft
        var paddles = new THREE.Group();
        var shaft = mesh(new THREE.CylinderGeometry(0.07, 0.07, tw - 0.4, 10), M(0x2c2d3a, 0.35, 0.9), 0, 0, 0, paddles);
        shaft.rotation.z = Math.PI / 2;
        [-1.3, 0, 1.3].forEach(function (px2) {
          for (var pb = 0; pb < 3; pb++) {
            var pd = mesh(new THREE.BoxGeometry(0.09, 0.75, 0.3), M(0x272935, 0.4, 0.85), px2, 0, 0, paddles);
            pd.rotation.x = pb * Math.PI * 2 / 3;
            pd.translateY(0.42);
          }
        });
        paddles.position.set(0, 1.35, 0); tank.add(paddles);
        // water body + animated surface
        var water = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.26, 1, td - 0.26), new THREE.MeshStandardMaterial({ color: 0x1c3038, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.66, emissive: 0x13333a, emissiveIntensity: 0.5 }));
        tank.add(water);
        var surfGeo = new THREE.PlaneGeometry(tw - 0.26, td - 0.26, 34, 18);
        var surfBase = surfGeo.attributes.position.array.slice();
        var surface = new THREE.Mesh(surfGeo, new THREE.MeshStandardMaterial({ color: 0x2a4a54, roughness: 0.15, metalness: 0.2, emissive: 0x1d4a54, emissiveIntensity: 0.55 }));
        surface.rotation.x = -Math.PI / 2; tank.add(surface);
        // thermometer + green temp OK lamp
        var thermo = new THREE.Group();
        mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), steelD, 0, 0.4, 0, thermo);
        var tDial = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 18), M(0x0d0d11, 0.4, 0.5, { emissive: 0x8a1626, emissiveIntensity: 0.5 }), 0, 0.9, 0, thermo);
        tDial.rotation.x = Math.PI / 2;
        var tampLED = M(0x0d120f, 0.4, 0.3, { emissive: GREEN, emissiveIntensity: 0 });
        mesh(new THREE.SphereGeometry(0.05, 10, 8), tampLED, 0, 1.12, 0, thermo);
        thermo.position.set(1.7, th, td / 2 - 0.2); tank.add(thermo);
        tank.position.set(-0.3, 0, 0); shadows(tank); scene.add(tank);
        var tankGlow = new THREE.PointLight(0x3fbcd4, 0, 8, 2); tankGlow.position.set(-0.3, 2.6, 0); scene.add(tankGlow);
        // steam
        var stN = 130, steam = makePoints(stN, 0.4, 0x9aa0ad, 0);
        steam.material.map = PUFF; steam.material.needsUpdate = true;
        var stArr = steam.geometry.attributes.position.array, stU = new Float32Array(stN), stJ = new Float32Array(stN);
        for (var o2 = 0; o2 < stN; o2++) { stU[o2] = Math.random(); stJ[o2] = Math.random() * 6.28; }
        scene.add(steam);
        var duct = new THREE.Group();
        mesh(new THREE.BoxGeometry(1.15, 0.36, 0.44), steel, 0, 0, 0, duct);
        mesh(new THREE.BoxGeometry(0.1, 0.48, 0.56), steelD, -0.5, 0, 0, duct);
        mesh(new THREE.BoxGeometry(0.1, 0.48, 0.56), steelD, 0.5, 0, 0, duct);
        duct.position.set(2.4, 1.4, 0); duct.rotation.z = -0.1; shadows(duct); scene.add(duct);
        mesh(new THREE.BoxGeometry(0.13, 1.35, 0.13), steelD, 2.4, 0.62, 0.28, scene);
        mesh(new THREE.BoxGeometry(0.13, 1.35, 0.13), steelD, 2.4, 0.62, -0.28, scene);
        // ---- 4. screw press ----
        var pressG = new THREE.Group();
        var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 22, 1, true, Math.PI * 0.1, Math.PI * 1.3), steel);
        barrel.rotation.z = Math.PI / 2 - 0.14; barrel.position.set(0, 1.45, 0); barrel.castShadow = true; pressG.add(barrel);
        // helical screw
        var helixPts = [];
        for (var hp = 0; hp <= 60; hp++) {
          var hu = hp / 60;
          helixPts.push(new THREE.Vector3(-1.5 + hu * 3.0, Math.cos(hu * 20) * 0.3, Math.sin(hu * 20) * 0.3));
        }
        var screw = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 120, 0.06, 6, false), M(0x2c2d3a, 0.3, 0.9));
        var screwPivot = new THREE.Group(); screwPivot.add(screw);
        screwPivot.rotation.z = -0.14; screwPivot.position.set(0, 1.45, 0); screwPivot.castShadow = true; pressG.add(screwPivot);
        mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 16), steelD, 1.85, 1.7, 0, pressG).rotation.z = Math.PI / 2;
        [-1.2, 1.2].forEach(function (px3) { mesh(new THREE.BoxGeometry(0.16, 1.4, 0.16), steelD, px3, 0.65, 0.4, pressG); });
        // drip tray + recycle pipe (water reuse -> green)
        mesh(new THREE.BoxGeometry(2.6, 0.14, 1.2), steelD, 0, 0.32, 0, pressG);
        var pipeRec = mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 10), M(0x1d3f2b, 0.5, 0.6), -1.9, 0.7, 0.9, pressG);
        pipeRec.rotation.z = Math.PI / 2 - 0.1;
        var recLED = M(0x0d120f, 0.4, 0.3, { emissive: GREEN, emissiveIntensity: 0 });
        mesh(new THREE.SphereGeometry(0.06, 10, 8), recLED, -1.9, 0.95, 0.9, pressG);
        pressG.position.set(3.6, 0, 0); shadows(pressG); scene.add(pressG);
        // drips
        var drN = 90, drips = makePoints(drN, 0.07, 0x6fd4e8, 0);
        var drArr = drips.geometry.attributes.position.array, drU = new Float32Array(drN), drX = new Float32Array(drN);
        for (var dq = 0; dq < drN; dq++) { drU[dq] = Math.random(); drX[dq] = 2.6 + Math.random() * 2.2; }
        scene.add(drips);
        // fibre transfer tufts: opener->tank, tank->press, press->pile
        var tfA = tufts([[-4.5, 2.72, 0], [-3.3, 2.95, 0.12], [-1.9, 2.65, 0.06], [-0.9, 2.15, 0.02], [-0.4, 1.8, 0]], 90, 0.07);

        var tfC = tufts([[5.25, 1.35, 0], [6.1, 1.75, 0.15], [6.9, 1.2, 0.08], [7.5, 0.75, 0]], 80, 0.08);
        scene.add(tfA.mesh); scene.add(tfC.mesh);
        // cut-piece stream: cutter -> opener
        var scCut = scraps([[-6.9, 1.46, 0.1], [-6.25, 1.82, 0.12], [-5.55, 2.18, 0.06], [-4.95, 2.52, 0], [-4.6, 2.42, 0]], 90, 0.2, true, true);
        scene.add(scCut.mesh);
        // infeed scraps
        var scIn = scraps([[-13.35, 1.22, 0], [-11.9, 1.88, 0.03], [-10.4, 2.56, -0.03], [-9.0, 3.22, 0], [-8.15, 3.48, 0]], 130, 0.36, true, true);
        scene.add(scIn.mesh);
        // ---- 5. output: fibre pile + grade bins ----
        var pile = fibrePile(scene, 7.6, 0, 0.85, 0xcfc2a4);
        var pal = mesh(new THREE.BoxGeometry(2.6, 0.16, 2.2), M(0x241812, 0.95, 0), 7.6, 0.08, 0, scene);
        for (var pk = 0; pk < 3; pk++) mesh(new THREE.BoxGeometry(0.3, 0.14, 2.2), M(0x1c130e, 0.95, 0), 6.6 + pk, 0.0, 0, scene);
        var gradeBins = new THREE.Group();
        [0xcfc2a4, 0xbfae8c, 0xab9673].forEach(function (gc, gi) {
          mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), steelD, gi * 1.1, 0.35, 0, gradeBins);
          var fill = mesh(new THREE.BoxGeometry(0.74, 0.16, 0.74), M(gc, 0.98, 0, { bumpMap: fabricBump, bumpScale: 0.04 }), gi * 1.1, 0.66, 0, gradeBins);
          fill.castShadow = false;
        });
        gradeBins.position.set(6.4, 0, 2.6); gradeBins.rotation.y = -0.2; shadows(gradeBins); scene.add(gradeBins);
        var pileLight = new THREE.PointLight(0xffd9b0, 0, 9, 2); pileLight.position.set(7.6, 3, 1.4); scene.add(pileLight);
        var qcLED = M(0x0d120f, 0.4, 0.3, { emissive: GREEN, emissiveIntensity: 0 });
        var qcPost = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), steelD, 9.2, 0.75, 0.8, scene);
        mesh(new THREE.SphereGeometry(0.08, 10, 8), qcLED, 9.2, 1.58, 0.8, scene);
        var cam = camPath([
          { t: 0, pos: [-1, 4.6, 15], look: [-1.5, 1.6, 0] },
          { t: 0.2, pos: [-10.5, 2.8, 6.5], look: [-8, 1.7, 0] },
          { t: 0.38, pos: [-5.5, 3.4, 5.8], look: [-4.4, 1.6, 0] },
          { t: 0.56, pos: [-0.5, 3.8, 6.2], look: [-0.3, 1.4, 0] },
          { t: 0.76, pos: [3.9, 2.8, 5.6], look: [3.6, 1.3, 0] },
          { t: 1, pos: [8.8, 2.0, 4.6], look: [7.5, 0.9, 0] }
        ]);
        S.pulp = {
          scene: scene,
          update: function (time, dt, p) {
            var cutAct = ss(p, 0.08, 0.18) * (1 - ss(p, 0.34, 0.42));
            scIn.update(time, cutAct);
            feedBeltTex.offset.x -= dt * cutAct * 0.8;
            drum.rotation.x += dt * (1 + cutAct * 14);
            var coAct = ss(p, 0.16, 0.26) * (1 - ss(p, 0.38, 0.46));
            scCut.update(time, coAct);
            beltCOTex.offset.x -= dt * coAct * 0.7;
            var openAct = ss(p, 0.24, 0.34) * (1 - ss(p, 0.44, 0.52));
            spikeDrum.rotation.x -= dt * (0.8 + openAct * 10);
            tfA.update(time, openAct);
            // tank fills and agitates
            var fill = 0.2 + 0.65 * ss(p, 0.34, 0.5);
            var wh2 = 1.5 * fill;
            water.scale.y = wh2; water.position.y = 0.15 + wh2 / 2;
            surface.position.y = 0.15 + wh2 + 0.01;
            var washAct = ss(p, 0.36, 0.48) * (1 - ss(p, 0.6, 0.7));
            paddles.rotation.x += dt * (0.3 + washAct * 2.6);
            var sArr = surfGeo.attributes.position.array;
            for (var k2 = 0; k2 < sArr.length; k2 += 3) {
              var sx = surfBase[k2], sy2 = surfBase[k2 + 1];
              sArr[k2 + 2] = 0.05 * (0.4 + washAct * 2) * Math.sin(sx * 3 - time * 2.6) + 0.03 * (0.4 + washAct * 2) * Math.sin(sy2 * 5 + time * 2);
            }
            surfGeo.attributes.position.needsUpdate = true; surfGeo.computeVertexNormals();
            tankGlow.intensity = 0.3 + washAct * 1.6;
            tampLED.emissiveIntensity = ss(p, 0.4, 0.48) * 2;
            // steam over tank
            var stAct = washAct;
            steam.material.opacity = stAct * 0.3; steam.visible = stAct > 0.02;
            if (steam.visible) {
              for (var sq2 = 0; sq2 < stN; sq2++) {
                var su = (stU[sq2] + time * 0.05) % 1;
                stArr[sq2 * 3] = -0.3 + Math.sin(su * 8 + stJ[sq2]) * (0.3 + su * 0.7) + Math.cos(stJ[sq2]) * 1.4;
                stArr[sq2 * 3 + 1] = 2.0 + su * 2.4;
                stArr[sq2 * 3 + 2] = Math.cos(su * 6 + stJ[sq2] * 2) * (0.2 + su * 0.5);
              }
              steam.geometry.attributes.position.needsUpdate = true;
            }
            // transfer to press, press spins, drips fall, recycle LED pulses

            var pressAct = ss(p, 0.54, 0.64) * (1 - ss(p, 0.82, 0.9));
            screw.rotation.x += dt * (0.5 + pressAct * 9);
            drips.material.opacity = pressAct * 0.85; drips.visible = pressAct > 0.02;
            if (drips.visible) {
              for (var dq2 = 0; dq2 < drN; dq2++) {
                var du = (drU[dq2] + time * 0.5) % 1;
                drArr[dq2 * 3] = drX[dq2];
                drArr[dq2 * 3 + 1] = 1.35 - du * 0.95;
                drArr[dq2 * 3 + 2] = (dq2 % 5 - 2) * 0.14;
              }
              drips.geometry.attributes.position.needsUpdate = true;
            }
            recLED.emissiveIntensity = pressAct * (1.2 + Math.sin(time * 5) * 0.7);
            // output pile grows, QC light at the end
            tfC.update(time, ss(p, 0.66, 0.74) * (1 - ss(p, 0.9, 0.97)));
            var g2 = Math.max(0.001, ss(p, 0.68, 0.94));
            pile.scale.set(g2, g2, g2);
            pileLight.intensity = g2 * 0.9;
            gradeBins.visible = true;
            gradeBins.scale.setScalar(Math.max(0.001, ss(p, 0.78, 0.9)));
            qcLED.emissiveIntensity = ss(p, 0.88, 0.96) * 2.2;
          },
          cam: cam
        };
      })();

      // ============ MULCH: fluff -> bag -> ship -> spread ============
      (function buildMulch() {
        var scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.FogExp2(BG, 0.023);
        scene.add(new THREE.AmbientLight(0x3a3a48, 1.3));
        keyLight(scene, 6, 15, 9, 1.0, 16);
        ground(scene, 150);
        var steel = M(0x1f2129, 0.4, 0.8, { bumpMap: metalBump, bumpScale: 0.01 });
        var steelD = M(0x191a21, 0.5, 0.7, { bumpMap: metalBump, bumpScale: 0.01 });
        // ---- fluffer / final opener ----
        var fluffer = new THREE.Group();
        mesh(new THREE.BoxGeometry(2.4, 2.1, 1.8), steelD, 0, 1.35, 0, fluffer);
        var domeTop = mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.3, 22, 1, false), steel, 0, 2.6, 0, fluffer);
        domeTop.rotation.z = Math.PI / 2;
        // intake fan grille
        var grille = new THREE.Group();
        mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 24), M(0x272935, 0.4, 0.8), 0, 0, 0, grille);
        for (var gb = 0; gb < 5; gb++) {
          var vane = mesh(new THREE.BoxGeometry(0.9, 0.05, 0.04), M(0x2c2d3a, 0.35, 0.9), 0, 0, 0, grille);
          vane.rotation.z = gb * Math.PI / 5;
        }
        grille.position.set(-1.22, 1.5, 0); grille.rotation.y = Math.PI / 2; fluffer.add(grille);
        var bandF = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.26), M(0x0c0c10, 0.6, 0.4, { emissive: 0x8a1626, emissiveIntensity: 0.85 }));
        bandF.position.set(0, 1.9, 0.91); fluffer.add(bandF);
        var hzf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.18), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.8 }));
        hzf.position.set(0, 0.4, 0.91); fluffer.add(hzf);
        // outlet chute angled down to bag
        var chute = mesh(new THREE.CylinderGeometry(0.3, 0.24, 2.2, 12), steel, 2.0, 2.4, 0, fluffer);
        chute.rotation.z = 1.15;
        fluffer.position.set(-6.4, 0, 0); shadows(fluffer); scene.add(fluffer);
        var flufLight = new THREE.PointLight(ACCENT, 1.0, 9, 2); flufLight.position.set(-6.2, 3.6, 1.2); scene.add(flufLight);
        // control cabinet
        var cab = new THREE.Group();
        mesh(new THREE.BoxGeometry(0.9, 1.6, 0.5), M(0x242530, 0.55, 0.6, { bumpMap: metalBump, bumpScale: 0.01 }), 0, 0.8, 0, cab);
        mesh(new THREE.PlaneGeometry(0.6, 0.4), M(0x0c0c10, 0.4, 0.2, { emissive: 0xb01830, emissiveIntensity: 1.1 }), 0, 1.06, 0.26, cab).castShadow = false;
        for (var kb = 0; kb < 6; kb++) {
          var knob = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 8), M(kb % 2 ? 0x8a1626 : 0x333442, 0.4, 0.6), -0.2 + (kb % 3) * 0.2, 0.62 - Math.floor(kb / 3) * 0.2, 0.26, cab);
          knob.rotation.x = Math.PI / 2;
        }
        cab.position.set(-8.6, 0, 1.7); cab.rotation.y = 0.5; shadows(cab); scene.add(cab);
        // ---- bag filling station ----
        var stationRing = mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.5, 16), steelD, -3.55, 2.1, 0, scene);
        var scale = mesh(new THREE.BoxGeometry(1.3, 0.18, 1.3), steel, -3.55, 0.09, 0, scene);
        var scaleDial = mesh(new THREE.PlaneGeometry(0.4, 0.26), M(0x0c0c10, 0.4, 0.2, { emissive: 0x1f7a4a, emissiveIntensity: 1.1 }), -3.55, 0.5, 0.68, scene);
        scaleDial.castShadow = false;
        // the bag (kraft cylinder, crimson band, green patch)
        var bag = new THREE.Group();
        var bagMat = M(0xd9cbaf, 0.92, 0, { bumpMap: fabricBump, bumpScale: 0.025 });
        var bagBody = mesh(new THREE.CylinderGeometry(0.52, 0.46, 1.35, 18), bagMat, 0, 0.68, 0, bag);
        var bagBand = mesh(new THREE.CylinderGeometry(0.525, 0.525, 0.3, 18), M(0x8a1626, 0.85, 0.05), 0, 0.8, 0, bag);
        var bagPatch = mesh(new THREE.PlaneGeometry(0.2, 0.2), M(0x1f7a4a, 0.8, 0, { emissive: 0x1f7a4a, emissiveIntensity: 0.35 }), 0, 0.42, 0.5, bag);
        bagPatch.castShadow = false;
        // open mouth ring (visible while filling)
        var mouth = mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 20), M(0xcbb79a, 0.9, 0), 0, 1.38, 0, bag);
        bag.position.set(-3.55, 0.18, 0); shadows(bag); scene.add(bag);
        // sealed cap (folds over when sealed)
        var cap = mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.16, 18), bagMat, 0, 1.42, 0, bag);
        // fill tufts: chute -> bag mouth
        var fillT = tufts([[-3.42, 1.85, 0], [-3.5, 1.55, 0.04], [-3.55, 1.15, 0], [-3.55, 0.75, 0]], 110, 0.075);
        scene.add(fillT.mesh);
        // ---- roller conveyor to bed ----
        for (var rl = 0; rl < 12; rl++) {
          var roller = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.15, 12), M(0x2c2d3a, 0.35, 0.85), -2.4 + rl * 0.62, 0.62, 0, scene);
          roller.rotation.x = Math.PI / 2;
        }
        [[-2.4], [4.4]].forEach(function (sx2) {
          mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), steelD, sx2[0], 0.31, 0.62, scene);
          mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), steelD, sx2[0], 0.31, -0.62, scene);
        });
        var rail1 = mesh(new THREE.BoxGeometry(7.2, 0.08, 0.1), steelD, 1.0, 0.72, 0.62, scene);
        var rail2 = mesh(new THREE.BoxGeometry(7.2, 0.08, 0.1), steelD, 1.0, 0.72, -0.62, scene);
        // ---- garden bed ----
        var bedG = new THREE.Group();
        var wood = M(0x2a1c12, 0.95, 0);
        mesh(new THREE.BoxGeometry(3.9, 0.4, 0.22), wood, 0, 0.2, 1.25, bedG);
        mesh(new THREE.BoxGeometry(3.9, 0.4, 0.22), wood, 0, 0.2, -1.25, bedG);
        mesh(new THREE.BoxGeometry(0.22, 0.4, 2.72), wood, 1.95, 0.2, 0, bedG);
        mesh(new THREE.BoxGeometry(0.22, 0.4, 2.72), wood, -1.95, 0.2, 0, bedG);
        var soil = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.3), M(0x1a100b, 1, 0, { bumpMap: fabricBump, bumpScale: 0.03 }));
        soil.rotation.x = -Math.PI / 2; soil.position.y = 0.3; soil.receiveShadow = true; bedG.add(soil);
        bedG.position.set(7.0, 0, 0); shadows(bedG); scene.add(bedG);
        // mulch layer that builds up in the bed (tan, lumpy)
        var layerGeo = new THREE.PlaneGeometry(3.5, 2.1, 26, 16);
        var layerBase = layerGeo.attributes.position.array.slice();
        for (var lv = 0; lv < layerBase.length; lv += 3) layerBase[lv + 2] = 0.05 + Math.random() * 0.12;
        var mulchLayer = new THREE.Mesh(layerGeo, M(0x7d5b3a, 1, 0, { bumpMap: fabricBump, bumpScale: 0.08 }));
        mulchLayer.rotation.x = -Math.PI / 2; mulchLayer.position.set(7.0, 0.32, 0); mulchLayer.receiveShadow = true; scene.add(mulchLayer);
        // pour tufts: bag mouth -> bed
        var pourT = tufts([[6.85, 1.32, 0], [7.0, 0.95, 0.08], [7.1, 0.62, 0], [7.18, 0.42, 0]], 130, 0.08);
        scene.add(pourT.mesh);
        var bedLight = new THREE.PointLight(0x3fae6a, 0.5, 12, 2); bedLight.position.set(7.0, 4, 1.5); scene.add(bedLight);
        // grass + moss around bed
        var tuftMat = M(0x2e6b45, 0.9, 0, { flatShading: true });
        for (var tf2 = 0; tf2 < 16; tf2++) {
          var ta2 = (tf2 / 16) * 6.28, tr3 = 2.6 + (tf2 % 3) * 0.5;
          var gt = mesh(new THREE.ConeGeometry(0.055, 0.2 + (tf2 % 4) * 0.06, 5), tuftMat, 7.0 + Math.cos(ta2) * tr3, 0.1, Math.sin(ta2) * tr3 * 0.7, scene);
          gt.rotation.z = (tf2 % 5) * 0.08 - 0.16;
        }
        var mossMat = M(0x1d3f2b, 0.98, 0);
        [[4.8, 1.6, 0.55], [9.3, -1.4, 0.7], [5.7, -1.7, 0.4]].forEach(function (mp2) {
          var moss = new THREE.Mesh(new THREE.CircleGeometry(mp2[2], 14), mossMat);
          moss.rotation.x = -Math.PI / 2; moss.position.set(mp2[0], 0.03, mp2[1]); moss.receiveShadow = true; scene.add(moss);
        });
        // sprouts
        var sprouts = [];
        var stemMat = M(0x3a5a44, 0.85, 0);
        var leafMat = new THREE.MeshStandardMaterial({ map: leafTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, color: 0xffffff });
        for (var sp = 0; sp < 11; sp++) {
          var gp = new THREE.Group();
          var hh = 0.45 + Math.random() * 0.45;
          var stemGeo = new THREE.CylinderGeometry(0.012, 0.024, hh, 6); stemGeo.translate(0, hh / 2, 0);
          var stem = new THREE.Mesh(stemGeo, stemMat); stem.rotation.z = (Math.random() - 0.5) * 0.2; gp.add(stem);
          for (var lf = 0; lf < 3; lf++) {
            var leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34), leafMat);
            leaf.position.y = hh * (0.55 + lf * 0.2);
            leaf.rotation.set(0.6 - lf * 0.15, lf * 2.1 + sp, 0.3);
            gp.add(leaf);
          }
          gp.position.set(7.0 + (Math.random() - 0.5) * 3.1, 0.34, (Math.random() - 0.5) * 1.9);
          gp.scale.set(0.001, 0.001, 0.001);
          shadows(gp); scene.add(gp);
          sprouts.push({ g: gp, d: sp * 0.012 });
        }
        // stacked finished bags near station (business!)
        for (var bg2 = 0; bg2 < 3; bg2++) {
          var stackBag = mesh(new THREE.CylinderGeometry(0.42, 0.38, 1.05, 14), bagMat, -3.4 - (bg2 % 2) * 0.55, 0.34, -1.9 - Math.floor(bg2 / 2) * 0.5, scene);
          stackBag.rotation.z = Math.PI / 2; stackBag.rotation.y = bg2 * 0.5;
          if (bg2 === 2) { stackBag.position.y = 1.05; stackBag.position.z = -2.05; }
        }
        var cam = camPath([
          { t: 0, pos: [-3, 4.6, 13], look: [-2, 1.5, 0] },
          { t: 0.22, pos: [-8.5, 3.2, 6], look: [-5.8, 1.9, 0] },
          { t: 0.42, pos: [-5.2, 2.6, 5], look: [-3.5, 1.1, 0] },
          { t: 0.62, pos: [0.5, 2.8, 5.6], look: [2, 0.9, 0] },
          { t: 0.82, pos: [5.2, 3.4, 6.2], look: [6.8, 0.6, 0] },
          { t: 1, pos: [9.2, 1.4, 4.0], look: [6.8, 0.5, 0] }
        ]);
        S.mulch = {
          scene: scene,
          update: function (time, dt, p) {
            var flufAct = ss(p, 0.06, 0.16) * (1 - ss(p, 0.4, 0.48));
            grille.rotation.x += dt * (0.6 + flufAct * 9);
            flufLight.intensity = 0.6 + flufAct * 1.4;
            // fill the bag
            fillT.update(time, ss(p, 0.12, 0.2) * (1 - ss(p, 0.38, 0.44)));
            var fillAmt = ss(p, 0.14, 0.42);
            var wob = 1 + Math.sin(time * 6) * 0.012 * (fillAmt > 0.02 && fillAmt < 0.98 ? 1 : 0);
            bagBody.scale.set((0.55 + 0.45 * fillAmt) * wob, 1, (0.55 + 0.45 * fillAmt) * wob);
            bagBand.scale.set((0.55 + 0.45 * fillAmt) * wob, 1, (0.55 + 0.45 * fillAmt) * wob);
            // seal: mouth ring shrinks away, cap appears
            var sealAmt = ss(p, 0.44, 0.5);
            mouth.scale.setScalar(Math.max(0.001, 1 - sealAmt));
            cap.scale.setScalar(Math.max(0.001, sealAmt));
            // bag rides the rollers to the bed
            var ride = ss(p, 0.5, 0.66);
            var bx2 = lerp(-3.55, 4.6, ride);
            var by2 = lerp(0.18, 0.72, ss(p, 0.5, 0.54));
            // then lifts and tips over the bed
            var tip = ss(p, 0.68, 0.76);
            bag.position.set(bx2 + tip * 1.0, by2 + tip * 1.15 + Math.sin(ride * Math.PI) * 0.04, 0);
            bag.rotation.z = -tip * 1.95;
            // pour
            pourT.update(time, ss(p, 0.72, 0.8) * (1 - ss(p, 0.86, 0.92)));
            // bag empties while pouring
            var empt = 1 - 0.45 * ss(p, 0.74, 0.88);
            bagBody.scale.x *= empt; bagBody.scale.z *= empt;
            bagBand.scale.x *= empt; bagBand.scale.z *= empt;
            // mulch layer builds
            var lay = ss(p, 0.72, 0.9);
            var lArr = layerGeo.attributes.position.array;
            for (var lv2 = 0; lv2 < lArr.length; lv2 += 3) {
              lArr[lv2 + 2] = layerBase[lv2 + 2] * lay * (1 + 0.12 * Math.sin(layerBase[lv2] * 4 + time * 0.7));
            }
            layerGeo.attributes.position.needsUpdate = true; layerGeo.computeVertexNormals();
            mulchLayer.visible = lay > 0.01;
            for (var q = 0; q < sprouts.length; q++) {
              var sc2 = ss(p, 0.86 + sprouts[q].d, 0.98 + sprouts[q].d);
              sprouts[q].g.scale.set(Math.max(0.001, sc2 * 0.85), Math.max(0.001, sc2), Math.max(0.001, sc2 * 0.85));
            }
            bedLight.intensity = 0.35 + ss(p, 0.72, 0.9) * 0.9;
          },
          cam: cam
        };
      })();

      // ============ loop ============
      var clock = new THREE.Clock(), time = 0;
      var camPos = new THREE.Vector3(0, 1.4, 11), camLook = new THREE.Vector3(0, 4.2, -30), lastKey = null;
      var tp = new THREE.Vector3(), tl = new THREE.Vector3();
      function tick() {
        requestAnimationFrame(tick);
        var dt = Math.min(clock.getDelta(), 0.05);
        time += dt * (self.motion === 'reduced' ? 0.45 : 1);
        self.p += (self.pTarget - self.p) * Math.min(1, dt * 6);
        var key = (self.mode === 'home' || self.mode === 'map') ? 'main' : self.mode;
        var sc = S[key]; if (!sc) return;
        sc.update(time, dt, self.p);
        var c = key === 'main' ? sc.cam(self.mode) : sc.cam(self.p);
        tp.set(c.pos[0], c.pos[1], c.pos[2]); tl.set(c.look[0], c.look[1], c.look[2]);
        if (key !== lastKey) {
          if (lastKey !== null) { camPos.copy(tp); camLook.copy(tl); }
          lastKey = key;
        }
        var k = 1 - Math.exp(-dt * 2.4);
        camPos.lerp(tp, k); camLook.lerp(tl, k);
        var par = self.motion === 'reduced' ? 0 : 1;
        camera.position.set(
          camPos.x + self.px * 0.45 * par + Math.sin(time * 0.1) * 0.22 * par,
          camPos.y - self.py * 0.3 * par + Math.cos(time * 0.13) * 0.13 * par,
          camPos.z
        );
        camera.lookAt(camLook);
        renderer.render(sc.scene, camera);
      }
      tick();
      this.setDensity(this.density);
    }
  }
  if (!customElements.get('horizon-world')) customElements.define('horizon-world', HorizonWorld);
})();
