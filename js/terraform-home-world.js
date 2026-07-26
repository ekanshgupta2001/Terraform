/* Terraform home — single-frame living diorama, dawn field (three.js r128, vendored locally) */
(function () {
  const THREE_URL = 'vendor/three.min.js';
  const GLTF_URL = 'vendor/three-0.128/GLTFLoader.js';
  const DRACO_URL = 'vendor/three-0.128/DRACOLoader.js';
  function needScript(src, test, key, next) {
    if (test()) return next();
    let s = document.querySelector('script[data-tf-' + key + ']');
    if (!s) { s = document.createElement('script'); s.src = src; s.setAttribute('data-tf-' + key, '1'); document.head.appendChild(s); }
    s.addEventListener('load', next);
  }
  function withThree(cb) {
    needScript(THREE_URL, () => window.THREE, 'three', () =>
      needScript(GLTF_URL, () => window.THREE && window.THREE.GLTFLoader, 'gltf', () =>
        needScript(DRACO_URL, () => window.THREE && window.THREE.DRACOLoader, 'draco', cb)));
  }
  function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v) + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
  }
  function fbm(x, y, o) {
    o = o || 4; let a = 0, amp = 0.5, f = 1;
    for (let i = 0; i < o; i++) { a += amp * noise2(x * f, y * f); amp *= 0.5; f *= 2; }
    return a;
  }
  const gh = (x, z) => fbm(x * 0.07 + 10, z * 0.07 + 10, 3) * 1.0 - 0.5;
  const CLEARINGS = [[1.5, 2, 4.2], [-4.8, 1.8, 2.6], [-2.9, 3, 2.6], [8, 0, 6.4], [11.9, 3.4, 3.0], [9, 1.2, 2.2], [10.3, 2.1, 2.2], [13.5, -4.5, 3.6]];
  const inClearing = (x, z) => { for (const c of CLEARINGS) { const dx = x - c[0], dz = z - c[1]; if (dx * dx + dz * dz < c[2] * c[2]) return true; } return false; };
  const wordZone = () => false;
  const rnd = (a, b) => a + Math.random() * (b - a);

  class TFHome extends HTMLElement {
    connectedCallback() {
      if (this._init) return; this._init = true;
      this.style.cssText += ';display:block;width:100%;height:100%;overflow:hidden;background:#0d120e';
      if (!this.style.position || this.style.position === 'static') this.style.position = 'relative';
      withThree(() => this.boot());
    }
    boot() {
      const T = window.THREE;
      const W = () => this.clientWidth || innerWidth, H = () => this.clientHeight || innerHeight;
      const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(W(), H());
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      renderer.outputEncoding = T.sRGBEncoding;
      this.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';

      const scene = new T.Scene();
      scene.fog = new T.FogExp2(0x152013, 0.015);
      const cam = new T.PerspectiveCamera(46, W() / H(), 0.1, 600);

      // ---------- sky: green dawn with crimson horizon band ----------
      const sunDir = new T.Vector3(0.85, 0.22, -1).normalize();
      const sky = new T.Mesh(new T.SphereGeometry(420, 32, 24), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false,
        uniforms: { sunDir: { value: sunDir } },
        vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: `varying vec3 vP; uniform vec3 sunDir;
          void main(){
            float h = clamp(vP.y*0.5+0.5, 0.0, 1.0);
            vec3 top = vec3(0.032,0.062,0.046);
            vec3 mid = vec3(0.075,0.105,0.062);
            vec3 hor = vec3(0.48,0.24,0.11);
            vec3 col = mix(hor, mid, smoothstep(0.0,0.20,h));
            col = mix(col, top, smoothstep(0.18,0.6,h));
            col += vec3(0.54,0.08,0.12)*pow(1.0-abs(vP.y*2.0-0.16), 6.5)*0.58;
            float s = max(dot(vP, sunDir), 0.0);
            col += vec3(1.0,0.55,0.22)*pow(s, 26.0)*0.85;
            col += vec3(0.95,0.62,0.28)*pow(s, 6.0)*0.18;
            col += vec3(0.16,0.38,0.22)*pow(1.0-abs(vP.y), 3.0)*0.12;
            gl_FragColor = vec4(col,1.0);
          }`
      }));
      scene.add(sky);
      const glowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.25, 'rgba(255,170,90,0.55)');
        gr.addColorStop(0.6, 'rgba(255,120,50,0.14)'); gr.addColorStop(1, 'rgba(255,120,50,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        return new T.CanvasTexture(c);
      })();
      const sunSprite = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      sunSprite.position.copy(sunDir).multiplyScalar(380); sunSprite.scale.setScalar(105);
      scene.add(sunSprite);
      // dawn clouds — soft crimson-lit streaks near the horizon
      const cloudTex = (() => {
        const c = document.createElement('canvas'); c.width = 1024; c.height = 320;
        const g = c.getContext('2d');
        for (let i = 0; i < 130; i++) {
          const r = rnd(40, 110);
          const x = r + Math.random() * (1024 - 2 * r), y = r * 0.3 + 60 + Math.random() * (200 - r * 0.3);
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.045)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.3, 0, 0, 7); g.fill();
        }
        g.globalCompositeOperation = 'destination-in';
        const fx = g.createLinearGradient(0, 0, 1024, 0);
        fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(0.14, 'rgba(0,0,0,1)'); fx.addColorStop(0.86, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = fx; g.fillRect(0, 0, 1024, 320);
        const fy = g.createLinearGradient(0, 0, 0, 320);
        fy.addColorStop(0, 'rgba(0,0,0,0)'); fy.addColorStop(0.22, 'rgba(0,0,0,1)'); fy.addColorStop(0.78, 'rgba(0,0,0,1)'); fy.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = fy; g.fillRect(0, 0, 1024, 320);
        g.globalCompositeOperation = 'source-over';
        return new T.CanvasTexture(c);
      })();
      const cloudCols = [0xd97a5a, 0xc45a52, 0xb8564e, 0xda9668];
      const clouds = [];
      for (let i = 0; i < 5; i++) {
        const cl = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, color: cloudCols[i % cloudCols.length], transparent: true, opacity: rnd(0.28, 0.42), depthWrite: false, fog: false }));
        cl.position.set(rnd(-160, 260), rnd(28, 70) + i * 8, -330 - i * 8);
        cl.scale.set(rnd(170, 280), rnd(40, 68), 1);
        cl.userData.drift = rnd(0.006, 0.02);
        scene.add(cl); clouds.push(cl);
      }

      // ---------- lights ----------
      const sun = new T.DirectionalLight(0xffcf98, 1.45);
      sun.position.set(46, 20, -60);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
      sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
      sun.shadow.camera.far = 200; sun.shadow.bias = -0.0006;
      // The sun never moves and, with the foliage sway living in vertex shaders, no
      // shadow caster moves either — so re-rendering this 2048² map every frame was
      // redrawing the whole scene for an identical result. Refresh it only when the
      // contents actually change (startup, and again once the GLBs land).
      sun.shadow.autoUpdate = false;
      let shadowRefresh = 4;
      scene.add(sun, sun.target);
      scene.add(new T.HemisphereLight(0x4a6b45, 0x1e2412, 0.9));
      const fill = new T.DirectionalLight(0x6aa878, 0.34); fill.position.set(-24, 14, 26); scene.add(fill);
      const warmBounce = new T.DirectionalLight(0xb5503c, 0.12); warmBounce.position.set(30, 4, 20); scene.add(warmBounce);

      // ---------- soil with moss mottling ----------
      const soilTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 1024;
        const g = c.getContext('2d');
        g.fillStyle = '#1c120c'; g.fillRect(0, 0, 1024, 1024);
        const img = g.getImageData(0, 0, 1024, 1024), d = img.data;
        for (let y = 0; y < 1024; y += 2) for (let x = 0; x < 1024; x += 2) {
          const n = fbm(x * 0.012, y * 0.012, 4), m = fbm(x * 0.05 + 40, y * 0.05, 2);
          const moss = Math.max(0, fbm(x * 0.008 + 80, y * 0.008 + 30, 3) - 0.3) * 3.4;
          let r = 20 + n * 22 + m * 9, gg = 16 + n * 18 + m * 6, b = 9 + n * 10 + m * 4;
          r = r * (1 - moss * 0.55) + 24 * moss * 0.3;
          gg = gg * (1 - moss * 0.15) + 84 * moss * 0.55;
          b = b * (1 - moss * 0.4) + 30 * moss * 0.3;
          for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
            const i = ((y + dy) * 1024 + x + dx) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        for (let i = 0; i < 2400; i++) {
          const x = Math.random() * 1024, y = Math.random() * 1024, s = rnd(0.6, 2.4);
          g.fillStyle = Math.random() < 0.7 ? `rgba(${80 + Math.random() * 55 | 0},${58 + Math.random() * 36 | 0},${36 + Math.random() * 22 | 0},0.5)` : 'rgba(110,108,102,0.4)';
          g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
        }
        const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(9, 6); return t;
      })();
      const soilGeo = new T.PlaneGeometry(160, 90, 200, 120);
      {
        const p = soilGeo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, gh(x, -y) + fbm(x * 0.5, y * 0.5, 2) * 0.07); }
        soilGeo.computeVertexNormals();
      }
      const soil = new T.Mesh(soilGeo, new T.MeshStandardMaterial({ map: soilTex, bumpMap: soilTex, bumpScale: 0.05, roughness: 1, metalness: 0 }));
      soil.rotation.x = -Math.PI / 2; soil.receiveShadow = true;
      scene.add(soil);

      // ---------- distant mountain ranges (dawn-hazed layers) ----------
      {
        const gradTex = (top, bottom) => {
          const c = document.createElement('canvas'); c.width = 4; c.height = 256;
          const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
          gr.addColorStop(0, top); gr.addColorStop(1, bottom);
          g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
          const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
        };
        const mountain = (z, hMax, top, bottom, seed, sharp) => {
          const geo = new T.PlaneGeometry(560, hMax + 8, 220, 1);
          const p = geo.attributes.position, uv = geo.attributes.uv;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i);
            if (p.getY(i) > 0) {
              let h = fbm(x * 0.011 + seed, 0.5, 4);
              h = Math.pow(h, sharp) * hMax;
              h += Math.max(0, fbm(x * 0.03 + seed * 2, 3.1, 3) - 0.52) * hMax * 0.8;
              p.setY(i, h); uv.setY(i, Math.min(1, h / hMax));
            } else { p.setY(i, -8); uv.setY(i, 0); }
          }
          const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: gradTex(top, bottom), fog: false, side: T.DoubleSide, depthWrite: true }));
          m.position.set(0, -0.5, z);
          scene.add(m);
        };
        mountain(-300, 46, '#4d4438', '#6b4a36', 31, 1.5);   // far range, warm haze
        mountain(-215, 30, '#33382c', '#54402f', 77, 1.8);   // mid range
        mountain(-135, 15, '#1d281f', '#3a3226', 133, 2.2);  // near foothills
      }

      // ---------- distant tree ridge (low silhouette band) ----------
      {
        const ridgeGeo = new T.PlaneGeometry(240, 10, 120, 1);
        const rp = ridgeGeo.attributes.position;
        for (let i = 0; i < rp.count; i++) {
          const x = rp.getX(i);
          if (rp.getY(i) > 0) rp.setY(i, 1.2 + fbm(x * 0.09 + 5, 0.3, 3) * 4.2);
          else rp.setY(i, -2);
        }
        const ridge = new T.Mesh(ridgeGeo, new T.MeshBasicMaterial({ color: 0x11221a, fog: true, side: T.DoubleSide }));
        ridge.position.set(0, 0, -52);
        scene.add(ridge);
        const ridge2 = ridge.clone();
        ridge2.material = new T.MeshBasicMaterial({ color: 0x18301f, fog: true, side: T.DoubleSide });
        ridge2.position.set(-30, -0.4, -40);
        ridge2.scale.set(0.7, 0.75, 1);
        scene.add(ridge2);
      }

      // ---------- rocks: CAD clusters (placed in GLB loader below) ----------

      const dummy = new T.Object3D();
      // ---------- grass ----------
      const grassGeo = new T.ConeGeometry(0.034, 0.44, 4);
      grassGeo.translate(0, 0.2, 0);
      const grassMat = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
      const windU = { value: 0 };
      grassMat.onBeforeCompile = (sh) => {
        sh.uniforms.uWind = windU;
        sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          'vec3 transformed = vec3(position);\n' +
          '#ifdef USE_INSTANCING\n' +
          'vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);\n' +
          'float wA = smoothstep(0.05, 0.44, position.y);\n' +
          'transformed.x += (sin(uWind*1.7 + wp0.x*0.6 + wp0.z*0.8) + sin(uWind*2.9 + wp0.z*1.7)*0.4) * 0.055 * wA;\n' +
          'transformed.z += cos(uWind*1.2 + wp0.x*0.9) * 0.04 * wA;\n' +
          '#endif');
      };
      // Shared idle sway for instanced foliage: same uWind clock as the grass above,
      // phase taken from the instance's world origin so every part of one plant moves
      // together. This replaces per-object rotation writes in the animate loop.
      const swayMat = (mat, amp) => {
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uWind = windU;
          sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            'vec3 transformed = vec3(position);\n' +
            '#ifdef USE_INSTANCING\n' +
            'vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);\n' +
            'transformed.x += sin(uWind * 0.75 + wp0.x * 0.4 + wp0.z * 0.55) * (' + amp + ');\n' +
            '#endif');
        };
      };

      const N_GRASS = 81000;
      const grass = new T.InstancedMesh(grassGeo, grassMat, N_GRASS);
      grass.castShadow = true;
      const gCols = [new T.Color(0x24522f), new T.Color(0x2e663c), new T.Color(0x38784a), new T.Color(0x459158), new T.Color(0x2a5231)];
      for (let i = 0; i < N_GRASS; i++) {
        let x, z;
        let tries = 0;
        const tooClose = (xx, zz) => (zz > 8 && Math.abs(xx) < 14 && !(zz > 12.5)) || wordZone(xx, zz);
        do {
          if (i < 50000) { x = rnd(1, 28); z = rnd(-12, 10); }
          else if (i < 67000) { x = rnd(-22, 1); z = rnd(-12, 10); }
          else { x = rnd(-38, 38); z = rnd(-28, -12); }
        } while ((inClearing(x, z) || tooClose(x, z)) && ++tries < 8);
        if (inClearing(x, z) || tooClose(x, z)) { x = rnd(-38, 38); z = rnd(-28, -14); }
        const distFade = Math.min(1, Math.max(0.35, (19.5 - z) / 16));
        dummy.position.set(x, gh(x, z), z);
        dummy.rotation.set(rnd(-0.5, 0.5), rnd(0, 6.3), rnd(-0.5, 0.5));
        dummy.scale.set(rnd(0.7, 1.1) * distFade, rnd(0.45, 2.2) * distFade, rnd(0.7, 1.1) * distFade);
        dummy.updateMatrix();
        grass.setMatrixAt(i, dummy.matrix);
        grass.setColorAt(i, gCols[Math.random() * gCols.length | 0]);
      }
      scene.add(grass);

      // ---------- clover patches ----------
      const cloverMat = new T.MeshStandardMaterial({ color: 0x37804a, roughness: 0.75, side: T.DoubleSide });
      const N_CLOVER = 24000;
      const clover = new T.InstancedMesh(new T.CircleGeometry(0.05, 6), cloverMat, N_CLOVER);
      for (let i = 0; i < N_CLOVER; i++) {
        let cx = [6, 17, -5, 20, -14, 11, -19, 24][i % 8] + rnd(-3.4, 3.4), cz = [3, -6, 6, 5, 1, 8, -4, -8][i % 8] + rnd(-2.6, 2.6);
        if (inClearing(cx, cz)) { cx = rnd(-30, -16); cz = rnd(-10, 10); }
        dummy.position.set(cx, gh(cx, cz) + 0.03, cz);
        dummy.rotation.set(-Math.PI / 2 + rnd(-0.4, 0.4), 0, rnd(0, 6));
        dummy.scale.setScalar(rnd(0.6, 1.3));
        dummy.updateMatrix();
        clover.setMatrixAt(i, dummy.matrix);
      }
      scene.add(clover);

      const windBushes = [];

      // ---------- crimson poppies scattered through the field ----------
      // Instanced: this was 600 Groups of 6 meshes each — 3,600 draw calls, plus a
      // fresh stem material per poppy. The placement maths below is untouched; the
      // transforms are baked out of a scratch hierarchy that mirrors the old Group
      // layout exactly, so the field lands where it always did.
      const poppyPetal = new T.MeshStandardMaterial({ color: 0xb0243a, roughness: 0.5, side: T.DoubleSide, emissive: 0x40080f, emissiveIntensity: 0.5 });
      const poppyCore = new T.MeshStandardMaterial({ color: 0x1a1208, roughness: 0.8 });
      const poppyStemMat = new T.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 0.7 });
      swayMat(poppyStemMat, '0.025 * position.y');
      swayMat(poppyPetal, '0.021');
      swayMat(poppyCore, '0.021');
      const N_POPPY = 600;
      const poppyStemGeo = new T.CylinderGeometry(0.012, 0.016, 1, 5);
      poppyStemGeo.translate(0, 0.5, 0); // unit height, base at y=0, so scale.y == h
      const poppyStems = new T.InstancedMesh(poppyStemGeo, poppyStemMat, N_POPPY);
      const poppyPetals = new T.InstancedMesh(new T.SphereGeometry(0.09, 8, 6), poppyPetal, N_POPPY * 4);
      const poppyCores = new T.InstancedMesh(new T.SphereGeometry(0.035, 8, 6), poppyCore, N_POPPY);
      // castShadow used to be set on the poppy *Group*, which three.js ignores for
      // children — poppies have never cast shadows. Keep it that way.
      [poppyStems, poppyPetals, poppyCores].forEach((m) => { m.castShadow = false; m.frustumCulled = false; });
      for (let i = 0; i < N_POPPY; i++) {
        let x, z;
        if (i < 380) { x = rnd(-18, 27); z = rnd(-11, 11); } else { x = rnd(-38, 38); z = rnd(-28, -11); }
        if (inClearing(x, z) || wordZone(x, z)) { x = rnd(-38, 38); z = rnd(-28, -13); }
        const p = new T.Object3D();
        const h = rnd(0.4, 0.85);
        const stem = new T.Object3D();
        stem.scale.y = h;
        const bloom = new T.Object3D();
        const petals = [];
        for (let k = 0; k < 4; k++) {
          const petal = new T.Object3D();
          petal.scale.set(1.1, 0.28, 0.75);
          petal.position.set(Math.cos(k * 1.57) * 0.07, 0, Math.sin(k * 1.57) * 0.07);
          petal.rotation.y = k * 1.57;
          petal.rotation.x = 0.28;
          bloom.add(petal); petals.push(petal);
        }
        const core = new T.Object3D();
        bloom.add(core);
        bloom.position.y = h;
        p.add(stem, bloom);
        p.position.set(x, gh(x, z), z);
        p.rotation.y = rnd(0, 6);
        p.updateMatrixWorld(true);
        poppyStems.setMatrixAt(i, stem.matrixWorld);
        poppyCores.setMatrixAt(i, core.matrixWorld);
        for (let k = 0; k < 4; k++) poppyPetals.setMatrixAt(i * 4 + k, petals[k].matrixWorld);
      }
      scene.add(poppyStems, poppyPetals, poppyCores);

      // ---------- mulch fibre bedding ----------
      const mulchGeo = new T.CylinderGeometry(0.014, 0.017, 1, 5, 1);
      const mulchMat = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
      const N_MULCH = 1200;
      const mulch = new T.InstancedMesh(mulchGeo, mulchMat, N_MULCH);
      mulch.castShadow = true; mulch.receiveShadow = true;
      const mCols = [new T.Color(0xa8946f), new T.Color(0x8f7a56), new T.Color(0x6e5a3e), new T.Color(0x4a3826), new T.Color(0xc9bb9a)];
      for (let i = 0; i < N_MULCH; i++) {
        let x, z;
        if (i < 850) { const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.6) * 6; x = 8 + Math.cos(a) * r; z = Math.sin(a) * r * 0.8; }
        else { x = rnd(-2, 20); z = rnd(-8, 8); }
        dummy.position.set(x, gh(x, z) + 0.03 + Math.random() * 0.04, z);
        dummy.rotation.set(Math.PI / 2 + rnd(-0.3, 0.3), rnd(0, Math.PI * 2), rnd(0, Math.PI * 2));
        dummy.scale.set(1, i < 850 ? rnd(0.12, 0.32) : rnd(0.2, 0.5), 1);
        dummy.updateMatrix();
        mulch.setMatrixAt(i, dummy.matrix);
        mulch.setColorAt(i, mCols[Math.random() * mCols.length | 0]);
      }
      scene.add(mulch);

      // ---------- cotton waste pile + scrap trail ----------
      const clothTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 512;
        const g = c.getContext('2d');
        g.fillStyle = '#cfc9ba'; g.fillRect(0, 0, 512, 512);
        g.globalAlpha = 0.18;
        for (let i = 0; i < 512; i += 3) { g.fillStyle = i % 6 ? '#aaa494' : '#e6e1d4'; g.fillRect(0, i, 512, 1); g.fillRect(i, 0, 1, 512); }
        g.globalAlpha = 1;
        const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); return t;
      })();
      const heapCols = [0xcbc3b0, 0x66727f, 0x9a7157, 0x8f8871, 0xb8ad93, 0x7f4a4f];
      function clothLump(radius, i) {
        const sg = new T.SphereGeometry(radius, 24, 18); const sp = sg.attributes.position;
        for (let vi = 0; vi < sp.count; vi++) {
          const vx = sp.getX(vi), vy = sp.getY(vi), vz = sp.getZ(vi);
          const w = 1 + fbm(vx * 1.4 + i * 7, vz * 1.4, 3) * 0.3;
          sp.setXYZ(vi, vx * w, vy * w, vz * w);
        }
        sg.computeVertexNormals(); return sg;
      }
      const pile = new T.Group(); pile.position.set(1.5, 0, 2);
      for (let i = 0; i < 16; i++) {
        const s = new T.Mesh(clothLump(rnd(0.5, 1.2), i), new T.MeshStandardMaterial({ color: heapCols[i % heapCols.length], map: i % 2 ? clothTex : null, roughness: 0.92 }));
        const px = rnd(-2, 2), pz = rnd(-1.6, 1.6);
        s.position.set(px, gh(1.5 + px, 2 + pz) + rnd(0.05, 0.28), pz);
        s.scale.y = rnd(0.34, 0.52); s.rotation.y = rnd(0, 6);
        s.castShadow = s.receiveShadow = true;
        pile.add(s);
      }
      scene.add(pile);
      const scrapCols = [0xcbc3b0, 0xb8ad93, 0xe0d9c6];
      for (let i = 0; i < 9; i++) { // cotton scraps trailing toward the vortex
        const f = i / 9;
        const x = 3.5 + f * 3.5 + rnd(-0.5, 0.5), z = 1 + rnd(-1, 1.4);
        const s = new T.Mesh(clothLump(rnd(0.08, 0.2), i + 30), new T.MeshStandardMaterial({ color: scrapCols[i % scrapCols.length], roughness: 0.92 }));
        s.position.set(x, gh(x, z) + 0.05, z);
        s.scale.y = 0.4; s.rotation.y = rnd(0, 6);
        s.castShadow = true;
        scene.add(s);
      }

      // ---------- weathered fence behind the bins ----------
      const woodMat = new T.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.95 });
      const fence = new T.Group();
      for (let i = 0; i < 7; i++) {
        const x = -20 + i * 2.6, z = -7.5 + Math.sin(i) * 0.4;
        const post = new T.Mesh(new T.BoxGeometry(0.14, 1.3, 0.14), woodMat);
        post.position.set(x, gh(x, z) + 0.65, z);
        post.rotation.z = rnd(-0.05, 0.05);
        post.castShadow = true;
        fence.add(post);
      }
      for (let r = 0; r < 2; r++) {
        const rail = new T.Mesh(new T.BoxGeometry(16.2, 0.08, 0.06), woodMat);
        rail.position.set(-12.2, gh(-12, -7.5) + 0.5 + r * 0.5, -7.4);
        rail.rotation.y = 0.02;
        rail.castShadow = true;
        fence.add(rail);
      }
      scene.add(fence);

      // ---------- crimson donation bins: CAD models (added in GLB loader below) ----------

      // ---------- kraft bags with crimson band ----------
      const bagTex = (() => {
        const c = document.createElement('canvas'); c.width = 512; c.height = 640;
        const g = c.getContext('2d');
        g.fillStyle = '#6f5738'; g.fillRect(0, 0, 512, 640);
        for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${60 + Math.random() * 50 | 0},${46 + Math.random() * 38 | 0},${28 + Math.random() * 24 | 0},0.12)`; g.fillRect(Math.random() * 512, Math.random() * 640, 2, 2); }
        g.fillStyle = '#8e1e2d'; g.fillRect(0, 420, 512, 66);
        g.textAlign = 'center';
        g.fillStyle = '#f2efe8'; g.font = '700 24px monospace'; g.fillText('GROWN FROM RECLAIMED COTTON', 256, 460);
        g.fillStyle = '#221812'; g.font = '700 64px sans-serif'; g.fillText('TERRAFORM', 256, 300);
        g.font = '400 26px monospace'; g.fillStyle = '#40301f'; g.fillText('COTTON SEED MULCH', 256, 345);
        g.strokeStyle = '#2e5e3f'; g.lineWidth = 6;
        g.beginPath(); g.arc(236, 130, 34, Math.PI * 0.9, Math.PI * 1.6); g.stroke();
        g.beginPath(); g.arc(276, 130, 34, Math.PI * 1.4, Math.PI * 2.1); g.stroke();
        g.beginPath(); g.moveTo(256, 170); g.lineTo(256, 96); g.stroke();
        const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
      })();
      function makeBag(x, z, rot, lean) {
        const grp = new T.Group();
        const side = new T.MeshStandardMaterial({ color: 0x634d31, roughness: 0.9 });
        const body = new T.Mesh(new T.BoxGeometry(1.35, 1.9, 0.72),
          [side, side, new T.MeshStandardMaterial({ color: 0x6f5738, roughness: 0.9 }), side,
           new T.MeshStandardMaterial({ map: bagTex, roughness: 0.82 }), new T.MeshStandardMaterial({ color: 0x66502f, roughness: 0.9 })]);
        body.castShadow = body.receiveShadow = true;
        const fold = new T.Mesh(new T.BoxGeometry(1.38, 0.16, 0.3), new T.MeshStandardMaterial({ color: 0x54402a, roughness: 0.9 }));
        fold.position.y = 1.02;
        grp.add(body, fold);
        grp.position.set(x, gh(x, z) + 0.95, z);
        grp.rotation.y = rot; grp.rotation.z = lean;
        return grp;
      }
      scene.add(makeBag(9, 1.2, -0.5, 0.05), makeBag(10.3, 2.1, 0.4, -0.14));
      { // one tipped bag spilling mulch
        const spill = makeBag(11.9, 3.4, 1.9, 0);
        spill.rotation.z = Math.PI / 2 - 0.18;
        spill.position.y = gh(11.9, 3.4) + 0.45;
        scene.add(spill);
        const heap = new T.InstancedMesh(mulchGeo, mulchMat, 140);
        for (let i = 0; i < 140; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.7) * 1.3;
          const x = 12.6 + Math.cos(a) * r, z = 3.4 + Math.sin(a) * r * 0.7;
          dummy.position.set(x, gh(x, z) + 0.04 + Math.random() * 0.1, z);
          dummy.rotation.set(Math.PI / 2 + rnd(-0.4, 0.4), rnd(0, 6.3), rnd(0, 6.3));
          dummy.scale.set(1, rnd(0.1, 0.26), 1);
          dummy.updateMatrix();
          heap.setMatrixAt(i, dummy.matrix);
          heap.setColorAt(i, mCols[Math.random() * mCols.length | 0]);
        }
        heap.castShadow = true;
        scene.add(heap);
      }

      // ---------- crimson row markers ----------
      for (let i = 0; i < 8; i++) {
        const x = 4.5 + (i % 4) * 3.1, z = i < 4 ? -4.5 : 4.5;
        const stake = new T.Group();
        const pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.028, 1.0, 6), new T.MeshStandardMaterial({ color: 0x3a2f24, roughness: 0.9 }));
        pole.position.y = 0.5; pole.castShadow = true;
        const flag = new T.Mesh(new T.BoxGeometry(0.3, 0.18, 0.015), new T.MeshStandardMaterial({ color: 0xb0243a, roughness: 0.6, emissive: 0x30060c, emissiveIntensity: 0.4 }));
        flag.position.set(0.16, 0.88, 0);
        stake.add(pole, flag);
        stake.position.set(x, gh(x, z), z);
        stake.rotation.y = rnd(0, 6);
        scene.add(stake);
      }

      // ---------- seedlings ----------
      // Instanced, same as the poppies above: ~460 seedlings were ~2,070 meshes. The
      // stem curve's X/Z control points were always fixed and only its Y scaled with
      // h, so one unit-height tube plus a per-instance Y scale reproduces it exactly.
      const stemMat = new T.MeshStandardMaterial({ color: 0x4a8354, roughness: 0.6 });
      const leafMat = new T.MeshStandardMaterial({ color: 0x3f8f57, roughness: 0.65, side: T.DoubleSide, emissive: 0x0c2a16, emissiveIntensity: 0.08 });
      swayMat(stemMat, '0.020 * position.y');
      swayMat(leafMat, '0.018');
      const N_SEED = 461; // the focal seedling + up to 460 scattered, some skipped below
      const seedCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.03, 0.5, 0.01), new T.Vector3(0.08, 1, 0.03)]);
      const seedStems = new T.InstancedMesh(new T.TubeGeometry(seedCurve, 8, 0.03, 6), stemMat, N_SEED);
      const seedLeaves = new T.InstancedMesh(new T.SphereGeometry(0.12, 10, 8), leafMat, N_SEED * 4);
      [seedStems, seedLeaves].forEach((m) => { m.castShadow = true; m.frustumCulled = false; });
      let nSeed = 0, nLeaf = 0;
      function addSeedling(h, px, py, pz, ry) {
        const g = new T.Object3D();
        const stem = new T.Object3D();
        stem.scale.y = h;
        g.add(stem);
        const leaves = [];
        const nl = 2 + (Math.random() * 3 | 0);
        for (let i = 0; i < nl; i++) {
          const leaf = new T.Object3D();
          leaf.scale.set(1.5, 0.16, 0.6);
          const a = i * 2.4 + rnd(0, 0.6);
          leaf.position.set(0.08 + Math.cos(a) * 0.13, h * rnd(0.72, 1), 0.03 + Math.sin(a) * 0.13);
          leaf.rotation.set(rnd(-0.55, 0.4), a, rnd(0.5, 1.0));
          g.add(leaf); leaves.push(leaf);
        }
        g.position.set(px, py, pz);
        g.rotation.y = ry;
        g.updateMatrixWorld(true);
        seedStems.setMatrixAt(nSeed++, stem.matrixWorld);
        for (const l of leaves) seedLeaves.setMatrixAt(nLeaf++, l.matrixWorld);
      }
      addSeedling(1.2, 8, gh(8, 0) + 0.02, 0, 0);
      for (let i = 0; i < 460; i++) {
        const x = rnd(2.5, 26), z = rnd(-10, 10);
        if (Math.hypot(x - 8, z) < 1.1 || Math.hypot(x - 13.5, z + 4.5) < 3.4 || wordZone(x, z)) continue;
        if (inClearing(x, z) && Math.hypot(x - 8, z) > 6.4) continue;
        addSeedling(rnd(0.35, 0.9), x, gh(x, z) + 0.02, z, rnd(0, 6));
      }
      seedStems.count = nSeed;
      seedLeaves.count = nLeaf;
      scene.add(seedStems, seedLeaves);

      // ---------- fibre vortex ----------
      const dotTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,245,225,0.9)'); gr.addColorStop(1, 'rgba(255,245,225,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();
      const N_FIB = 240, fibSeed = [];
      for (let i = 0; i < N_FIB; i++) fibSeed.push({ a: rnd(0, 6.28), r: rnd(0.5, 3.4), y: rnd(0.3, 4.2), sp: rnd(0.12, 0.4) });
      const fibGeo = new T.BufferGeometry();
      fibGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(N_FIB * 3), 3));
      const fibres = new T.Points(fibGeo, new T.PointsMaterial({ map: dotTex, size: 0.1, transparent: true, opacity: 0.5, color: 0xf5eddc, depthWrite: false, blending: T.AdditiveBlending }));
      fibres.position.set(5.2, 0, 0.5);
      scene.add(fibres);
      const dust = (() => {
        const n = 300, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-18, 22); pos[i * 3 + 1] = rnd(0.2, 5); pos[i * 3 + 2] = rnd(-9, 10); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
        return new T.Points(g, new T.PointsMaterial({ map: dotTex, size: 0.13, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending }));
      })();
      scene.add(dust);
      // green fireflies drifting low over the field
      const fireflies = (() => {
        const n = 40, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { pos[i * 3] = rnd(2, 24); pos[i * 3 + 1] = rnd(0.3, 2); pos[i * 3 + 2] = rnd(-8, 8); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
        return new T.Points(g, new T.PointsMaterial({ map: dotTex, size: 0.16, color: 0x6fe08a, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }));
      })();
      scene.add(fireflies);

      // ---------- ground micro-detail: leaf litter, twigs, cotton tufts ----------
      {
        const litterMat = new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide });
        const litter = new T.InstancedMesh(new T.CircleGeometry(0.05, 5), litterMat, 5400);
        const lCols = [new T.Color(0x6e5a34), new T.Color(0x8a6f42), new T.Color(0x4f4326), new T.Color(0x54662f), new T.Color(0x3f6b35)];
        for (let i = 0; i < 5400; i++) {
          let x = rnd(-30, 30), z = rnd(-20, 17);
          if (inClearing(x, z)) { x = rnd(-34, -20); z = rnd(-18, 10); }
          dummy.position.set(x, gh(x, z) + 0.025, z);
          dummy.rotation.set(-Math.PI / 2 + rnd(-0.5, 0.5), 0, rnd(0, 6.3));
          dummy.scale.set(rnd(0.6, 1.4), rnd(0.9, 1.6), 1);
          dummy.updateMatrix();
          litter.setMatrixAt(i, dummy.matrix);
          litter.setColorAt(i, lCols[Math.random() * lCols.length | 0]);
        }
        litter.receiveShadow = true;
        scene.add(litter);
        const twigMat = new T.MeshStandardMaterial({ roughness: 0.95 });
        const twigs = new T.InstancedMesh(new T.CylinderGeometry(0.012, 0.018, 1, 4), twigMat, 570);
        const tCols = [new T.Color(0x3e3223), new T.Color(0x54452f), new T.Color(0x2e2418)];
        for (let i = 0; i < 570; i++) {
          let x = rnd(-28, 28), z = rnd(-18, 16);
          if (inClearing(x, z)) { x = rnd(-34, -20); z = rnd(-18, 10); }
          dummy.position.set(x, gh(x, z) + 0.03, z);
          dummy.rotation.set(Math.PI / 2 + rnd(-0.15, 0.15), rnd(0, 6.3), rnd(0, 6.3));
          dummy.scale.set(1, rnd(0.2, 0.7), 1);
          dummy.updateMatrix();
          twigs.setMatrixAt(i, dummy.matrix);
          twigs.setColorAt(i, tCols[Math.random() * tCols.length | 0]);
        }
        twigs.castShadow = true;
        scene.add(twigs);
        const tuftMat = new T.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 1 });
        for (let i = 0; i < 22; i++) {
          const x = 1.5 + rnd(-3, 3.6), z = 2 + rnd(-2.6, 3);
          const tuft = new T.Mesh(clothLump(rnd(0.05, 0.12), i + 60), tuftMat);
          tuft.position.set(x, gh(x, z) + 0.05, z);
          tuft.scale.y = 0.55;
          tuft.castShadow = true;
          scene.add(tuft);
        }
      }

      // ---------- crimson butterflies ----------
      const butterflies = [];
      {
        const wingMat = new T.MeshStandardMaterial({ color: 0xc23448, roughness: 0.5, side: T.DoubleSide, emissive: 0x3a0a12, emissiveIntensity: 0.5 });
        const wingGeo = new T.CircleGeometry(0.11, 8);
        wingGeo.scale(1.25, 0.8, 1);
        wingGeo.translate(0.1, 0, 0);
        for (let i = 0; i < 7; i++) {
          const b = new T.Group();
          const wl = new T.Mesh(wingGeo, wingMat);
          const wr = new T.Mesh(wingGeo, wingMat);
          wr.rotation.z = Math.PI;
          const body = new T.Mesh(new T.CylinderGeometry(0.014, 0.018, 0.16, 5), new T.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.8 }));
          body.rotation.x = Math.PI / 2;
          b.add(wl, wr, body);
          b.userData = { cx: rnd(-14, 22), cz: rnd(-7, 8), r: rnd(1, 3.2), h: rnd(0.8, 2.4), ph: rnd(0, 6.3), sp: rnd(0.25, 0.55), wl, wr };
          scene.add(b);
          butterflies.push(b);
        }
      }

      // ---------- god rays + mist ----------
      for (let i = 0; i < 4; i++) {
        const ray = new T.Mesh(new T.PlaneGeometry(2.5 + i * 2, 80), new T.MeshBasicMaterial({ color: 0xffb56a, transparent: true, opacity: 0.014, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
        ray.position.set(12 + i * 6, 11, -26);
        ray.rotation.set(0.15, 0.25, -0.5 - i * 0.06);
        scene.add(ray);
      }
      const mists = [];
      for (let i = 0; i < 6; i++) {
        const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xb8c4a8, transparent: true, opacity: 0.026, depthWrite: false }));
        m.position.set(rnd(-16, 20), rnd(0.4, 1.3), rnd(-5, 7));
        m.scale.set(rnd(9, 18), rnd(2.2, 4), 1);
        m.userData.sp = rnd(0.1, 0.3);
        scene.add(m); mists.push(m);
      }

      // ---------- GLB set dressing: trees + collection truck ----------
      function groundPatch(x, z, r, color, op) {
        const geo = new T.CircleGeometry(r, 26); geo.rotateX(-Math.PI / 2);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, gh(p.getX(i) + x, p.getZ(i) + z) + 0.03);
        geo.computeVertexNormals();
        const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: op, depthWrite: false }));
        m.position.set(x, 0, z); m.receiveShadow = true;
        scene.add(m);
      }
      groundPatch(13.5, -4.5, 3.4, 0x241d0c, 0.55);
      const draco = new T.DRACOLoader();
      draco.setDecoderPath('vendor/draco/');
      const loadGLB = (url) => new Promise((res, rej) => { const l = new T.GLTFLoader(); l.setDRACOLoader(draco); l.load(url, (g) => res(g.scene), undefined, rej); });
      function groundIt(obj, x, z, targetH, rotY) {
        obj.updateMatrixWorld(true);
        let box = new T.Box3().setFromObject(obj);
        obj.scale.multiplyScalar(targetH / (box.max.y - box.min.y));
        obj.rotation.y = rotY; obj.updateMatrixWorld(true);
        box = new T.Box3().setFromObject(obj);
        const c = box.getCenter(new T.Vector3());
        obj.position.x += x - c.x; obj.position.z += z - c.z; obj.position.y += gh(x, z) - box.min.y;
      }
      Promise.all([loadGLB('./assets/tree.glb'), loadGLB('./assets/truck-loaded.glb'), loadGLB('./assets/grass-patch.glb'), loadGLB('./assets/flowers.glb'), loadGLB('./assets/bush.glb'), loadGLB('./assets/bin.glb'), loadGLB('./assets/rocks.glb')]).then(([treeSrc, truckSrc, grassSrc, flowerSrc, bushSrc, binSrc, rockSrc]) => {
        shadowRefresh = 4; // new casters just arrived — rebake the frozen shadow map
        const prep = (o) => { o.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } }); return o; };
        const truck = prep(truckSrc);
        groundIt(truck, 13.5, -4.5, 3.0, -0.5);
        scene.add(truck);
        prep(binSrc);
        const binA = binSrc.clone(true), binB = binSrc.clone(true);
        groundIt(binA, -4.8, 1.8, 2.3, 0.5);
        groundIt(binB, -2.9, 3, 2.3, 0.25);
        scene.add(binA, binB);
        prep(treeSrc);
        const spots = [[-17, -4, 6.5], [27, -9, 8], [-34, -20, 7], [-25, -27, 8.5], [-13, -31, 6], [-2, -35, 7.5], [30, -30, 9], [38, -22, 7], [20, -36, 6.5], [-42, -30, 9], [10, -40, 7], [44, -34, 8.5], [-30, -9, 7], [35, -14, 7.5], [8, -20, 6.2], [-38, -15, 8], [45, -19, 7.2]];
        for (const sp of spots) {
          const tr = treeSrc.clone(true);
          groundIt(tr, sp[0], sp[1], sp[2] * rnd(0.9, 1.15), rnd(0, 6.3));
          scene.add(tr);
        }
        // ---------- CAD flora: grass patches, wildflowers, bushes (primary vegetation) ----------
        prep(grassSrc); prep(bushSrc);
        const darken = (root, f) => { const seen = new Set(); root.traverse((n) => { if (n.isMesh && n.material && n.material.color && !seen.has(n.material)) { seen.add(n.material); n.material.color.multiplyScalar(f); n.material.roughness = 1; } }); };
        const greenify = (root, target, keepOrig) => { const seen = new Set(), tc = new T.Color(target); root.traverse((n) => { if (!n.isMesh || !n.material) return; const mats = Array.isArray(n.material) ? n.material : [n.material]; for (const m of mats) { if (!m.color || seen.has(m)) continue; seen.add(m); const orig = m.color.clone(); m.color.copy(tc).lerp(orig, keepOrig); m.roughness = 1; } }); };
        greenify(grassSrc, 0x2e7a42, 0.25); greenify(bushSrc, 0x2a6e3c, 0.3); darken(flowerSrc, 0.9);
        const placed = [[13.5, -4.5, 3.4], [-4.8, 1.8, 1.6], [-2.9, 3, 1.6], [1.5, 2, 2.8], [8, 0, 1.8], [11.9, 3.4, 1.8], [9, 1.2, 1.4], [10.3, 2.1, 1.4], [5.2, 0.5, 2.4], [-17, -4, 3], [27, -9, 3], [-18, -7.5, 1.2], [-14, -7.5, 1.2], [-10, -7.5, 1.2], [-6, -7.5, 1.2]];
        const collide = (x, z, r) => { for (const p of placed) if (Math.hypot(x - p[0], z - p[1]) < r + p[2]) return true; return false; };
        // ---------- CAD rock clusters ----------
        prep(rockSrc);
        { const seen = new Set(); rockSrc.traverse((n) => { if (n.isMesh && n.material && n.material.color && !seen.has(n.material)) { seen.add(n.material); n.material.color.multiplyScalar(0.62); n.material.roughness = 1; } }); }
        const rockSpots = [[-7.2, 0.4, 0.6, 1], [4.2, 3.4, 0.65, 1], [-7.5, 4.2, 0.75], [16.5, 4.5, 0.9], [-12, -5, 0.7], [22, -8.5, 1.0], [5, -7.5, 0.65], [-19.5, 5.2, 0.8], [28, -2.5, 0.9], [11, 13, 0.85], [-24, -13, 1.1], [18.5, 11, 0.7], [-15.5, -11, 0.8], [2, 13.5, 0.6]];
        for (const rs of rockSpots) {
          if (!rs[3] && (inClearing(rs[0], rs[1]) || wordZone(rs[0], rs[1]) || collide(rs[0], rs[1], rs[2] * 1.6))) continue;
          const rk = rockSrc.clone(true);
          groundIt(rk, rs[0], rs[1], rs[2] * rnd(0.85, 1.15), rnd(0, 6.3));
          scene.add(rk);
          placed.push([rs[0], rs[1], rs[2] * 2.0]);
        }
        const bushSpots = [[-13.5, 1.5, 2.2], [19.5, -4.5, 2.4], [25.5, -6.5, 2.1], [-8.5, -9.5, 2.4], [-21, 0.5, 1.9], [-17, 8, 2.3], [23, 9, 2.6], [-25, -3, 2.0], [17.5, 12.5, 2.4], [-6, 12, 1.9], [28, 1.5, 2.2], [16, 7.8, 1.8], [-27, 8, 2.1], [-11, -3.5, 1.8], [-23, -11, 2.2], [12, 8.5, 1.7], [-3, -13, 2.0], [21, 2.5, 1.8], [-29, 2, 2.3], [7, -12, 1.9], [26, 12, 2.5], [-15, 12.5, 2.1]];
        for (const bx of bushSpots) {
          if (collide(bx[0], bx[1], bx[2] * 0.55) || wordZone(bx[0], bx[1])) continue;
          const bu = bushSrc.clone(true);
          groundIt(bu, bx[0], bx[1], bx[2] * rnd(0.9, 1.1), rnd(0, 6.3));
          scene.add(bu);
          placed.push([bx[0], bx[1], bx[2] * 1.0]);
        }
        for (let i = 0; i < 1000; i++) {
          const sc = rnd(2.2, 4.4), rad = sc * 0.42;
          let x = rnd(-38, 38), z = rnd(-28, 18), tr2 = 0;
          while ((inClearing(x, z) || wordZone(x, z) || collide(x, z, rad * 0.6)) && ++tr2 < 10) { x = rnd(-38, 38); z = rnd(-28, 18); }
          if (inClearing(x, z) || wordZone(x, z) || collide(x, z, rad * 0.6)) continue;
          const gp = grassSrc.clone(true);
          const gb = new T.Box3().setFromObject(gp), gs = gb.getSize(new T.Vector3());
          gp.scale.multiplyScalar(sc / Math.max(gs.x, gs.z, 0.001));
          gp.rotation.y = rnd(0, 6.3);
          gp.updateMatrixWorld(true);
          const gb2 = new T.Box3().setFromObject(gp), gc = gb2.getCenter(new T.Vector3());
          gp.position.x += x - gc.x; gp.position.z += z - gc.z; gp.position.y += gh(x, z) - gb2.min.y - 0.02;
          scene.add(gp);
          placed.push([x, z, rad * 0.42]);
        }
        let fkids = flowerSrc.children.slice();
        while (fkids.length === 1 && fkids[0].children && fkids[0].children.length) fkids = fkids[0].children.slice();
        if (fkids.length) for (let i = 0; i < 570; i++) {
          let x = rnd(-25, 29), z = rnd(-13, 14), tr3 = 0;
          while ((inClearing(x, z) || wordZone(x, z) || collide(x, z, 0.5)) && ++tr3 < 14) { x = rnd(-25, 29); z = rnd(-13, 14); }
          if (inClearing(x, z) || wordZone(x, z) || collide(x, z, 0.5)) continue;
          const fl = prep(fkids[Math.random() * fkids.length | 0].clone(true));
          groundIt(fl, x, z, rnd(0.4, 0.85), rnd(0, 6.3));
          scene.add(fl);
          placed.push([x, z, 0.4]);
        }
      }).catch((e) => { console.log('[tf] glb fail', e && e.message); });

      // ---------- distant birds ----------
      const birds = [];
      {
        const bMat = new T.MeshBasicMaterial({ color: 0x10160f, side: T.DoubleSide, fog: false });
        const wg = new T.PlaneGeometry(1.5, 0.42); wg.translate(0.75, 0, 0);
        for (let f = 0; f < 9; f++) {
          const b = new T.Group();
          const wl = new T.Mesh(wg, bMat), wr = new T.Mesh(wg, bMat);
          wr.rotation.z = Math.PI;
          b.add(wl, wr);
          b.position.set(rnd(-70, 110), rnd(26, 46), rnd(-150, -190));
          b.userData = { wl, wr, sp: rnd(1.4, 2.2), ph: rnd(0, 6.3), vx: rnd(0.015, 0.035) };
          scene.add(b); birds.push(b);
        }
      }

      // ---------- camera ----------
      const basePos = new T.Vector3(-0.5, 4.4, 22);
      const baseLook = new T.Vector3(-0.5, 1.5, -2);
      let mx = 0, my = 0, smx = 0, smy = 0;
      addEventListener('mousemove', e => {
        mx = (e.clientX / innerWidth - 0.5) * 2;
        my = (e.clientY / innerHeight - 0.5) * 2;
      }, { passive: true });

      const onResize = () => { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); };
      new ResizeObserver(onResize).observe(this);

      const clock = new T.Clock();
      const look = new T.Vector3();
      const ffPhase = [];
      for (let i = 0; i < 40; i++) ffPhase.push(rnd(0, 6.28));
      // simT accumulates only the time we actually rendered, so a pause (scrolled
      // away, background tab) leaves no gap for the camera to jump across. The clamp
      // covers the first frame back as well as any GC or load stall.
      let simT = 0;
      const animate = () => {
        this._raf = requestAnimationFrame(animate);
        simT += Math.min(0.1, clock.getDelta());
        const t = simT;
        smx += (mx - smx) * 0.04; smy += (my - smy) * 0.04;
        cam.position.set(
          basePos.x + Math.sin(t * 0.07) * 0.18 + smx * 0.28,
          basePos.y + Math.sin(t * 0.11) * 0.18 - smy * 0.5,
          basePos.z + Math.cos(t * 0.05) * 0.6
        );
        look.set(baseLook.x + smx * 0.45, baseLook.y - smy * 0.6, baseLook.z);
        cam.lookAt(look);
        const fp = fibGeo.attributes.position;
        for (let i = 0; i < N_FIB; i++) {
          const s = fibSeed[i];
          const ang = s.a + t * s.sp;
          fp.setXYZ(i, Math.cos(ang) * s.r, s.y + Math.sin(t * 0.6 + i) * 0.22, Math.sin(ang) * s.r * 0.7);
        }
        fp.needsUpdate = true;
        const ffp = fireflies.geometry.attributes.position;
        for (let i = 0; i < 40; i++) {
          ffp.setY(i, Math.max(0.15, ffp.getY(i) + Math.sin(t * 0.9 + ffPhase[i]) * 0.003));
          ffp.setX(i, ffp.getX(i) + Math.cos(t * 0.5 + ffPhase[i]) * 0.002);
        }
        ffp.needsUpdate = true;
        fireflies.material.opacity = 0.45 + Math.sin(t * 1.8) * 0.2;
        for (const b of butterflies) {
          const u = b.userData, a2 = u.ph + t * u.sp;
          b.position.set(u.cx + Math.cos(a2) * u.r, u.h + Math.sin(t * 1.3 + u.ph) * 0.3 + Math.max(0, gh(u.cx, u.cz)), u.cz + Math.sin(a2) * u.r * 0.7);
          b.rotation.y = -a2;
          const flap = Math.sin(t * 14 + u.ph) * 0.9;
          u.wl.rotation.y = flap; u.wr.rotation.y = Math.PI - flap;
        }
        for (const b of birds) {
          const u = b.userData;
          b.position.x += u.vx; if (b.position.x > 140) b.position.x = -90;
          const fl = 0.28 + Math.sin(t * u.sp * 3 + u.ph) * 0.42;
          u.wl.rotation.z = fl; u.wr.rotation.z = Math.PI - fl;
        }
        windU.value = t;
        for (let i = 0; i < windBushes.length; i++) { const b = windBushes[i]; b.rotation.z = Math.sin(t * 0.6 + i * 1.3) * 0.014; b.rotation.x = Math.cos(t * 0.5 + i) * 0.009; }
        for (const cl of clouds) { cl.position.x += cl.userData.drift; if (cl.position.x > 320) cl.position.x = -200; }
        dust.rotation.y = t * 0.007;
        // (poppy + seedling sway now runs in their vertex shaders — see swayMat)
        for (const m of mists) m.position.x += Math.sin(t * m.userData.sp) * 0.003;
        if (shadowRefresh > 0) { sun.shadow.needsUpdate = true; shadowRefresh--; }
        renderer.render(scene, cam);
      };

      // This is a full 4.8M-triangle scene. Rendering it while it sits scrolled
      // off-screen was by far the largest cost on the page, so run it only while it
      // is actually visible and the tab is in the foreground.
      let onScreen = true;
      const pump = () => {
        const want = onScreen && !document.hidden;
        if (want && !this._raf) animate();
        else if (!want && this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
      };
      this._io = new IntersectionObserver((es) => {
        onScreen = es.some((e) => e.isIntersecting);
        pump();
      });
      this._io.observe(this);
      this._onVis = pump;
      document.addEventListener('visibilitychange', this._onVis);
      animate();
    }
    disconnectedCallback() {
      if (this._raf) cancelAnimationFrame(this._raf);
      if (this._io) this._io.disconnect();
      if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    }
  }
  if (!customElements.get('terraform-home-world')) customElements.define('terraform-home-world', TFHome);
})();
