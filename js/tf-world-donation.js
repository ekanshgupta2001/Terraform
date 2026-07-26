(function () {
  const D = 16.3;
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
  const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => smooth((t - a) / (b - a));
  const STARS = (() => { const r = mulberry32(7); const out = []; for (let i = 0; i < 70; i++) out.push({ x: r() * 100, y: r() * 34, s: r() < 0.8 ? 1.5 : 2.5, o: 0.25 + r() * 0.6 }); return out; })();

  // ── drive-in: identical real-time profile to the Truck Drive clip ──
  const T1 = 2.6 * 4 / 6, T2 = 3.95 * 4 / 6, X_STOP = 12.9, DECEL = 4.6, TRUCK_Z = -2.5;
  const V = 3 * DECEL / (T2 - T1);
  function truckX(t) {
    if (t <= T1) return X_STOP - DECEL - V * (T1 - t);
    if (t >= T2) return X_STOP;
    return X_STOP - DECEL * (1 - easeOutCubic((t - T1) / (T2 - T1)));
  }
  function speedFac(t) { if (t <= T1) return 1; if (t >= T2) return 0; return Math.pow(1 - (t - T1) / (T2 - T1), 2); }

  // ── choreography (real seconds) ──
  const W = { door: [6.5, 7.1], rampOut: [7.0, 7.5], rampTilt: [7.4, 7.75], storeDoor: [6.6, 7.3], storeClose: [13.0, 13.6], climb: [9.5, 10.7], rampIn: [11.0, 11.5], doorClose: [11.5, 12.1] };
  const PUSH = [6.95, 9.3];
  // cart path out of the store (before the ramp climb)
  const CARTP = [
    { t: 6.9, x: 8.4, z: -10.4 },
    { t: 7.6, x: 8.3, z: -8.6 },
    { t: 8.5, x: 6.7, z: -5.6 },
    { t: 9.3, x: 6.28, z: TRUCK_Z },
  ];
  const DRIVER_WP = [
    { t: 4.3, x: 17.0, z: -1.15, y: 0.55 },
    { t: 4.9, x: 16.6, z: -0.45, y: 0.24 },
    { t: 6.1, x: 5.7, z: -0.45, y: 0.24 },
    { t: 6.45, x: 5.2, z: -0.9, y: 0 },
    { t: 12.1, x: 5.2, z: -0.9, y: 0 },
    { t: 12.5, x: 6.0, z: -0.45, y: 0.24 },
    { t: 14.3, x: 16.6, z: -0.45, y: 0.24 },
    { t: 14.75, x: 17.0, z: -1.15, y: 0.55 },
  ];
  const WORKER_WP = [
    { t: 6.9, x: 8.4, z: -11.4, y: 0 },
    { t: 9.3, x: 7.3, z: -3.4, y: 0 },     // glued behind cart while pushing (overridden)
    { t: 9.7, x: 6.6, z: -1.7, y: 0 },
    { t: 11.5, x: 6.6, z: -1.7, y: 0 },
    { t: 12.9, x: 8.3, z: -9.5, y: 0 },
    { t: 13.2, x: 8.4, z: -10.6, y: 0 },
  ];
  function poseFromWP(WPL, tt) {
    if (tt < WPL[0].t) return { x: WPL[0].x, z: WPL[0].z, y: WPL[0].y || 0, dx: -1, dz: 0, moving: false, before: true };
    let i = 0; while (i < WPL.length - 2 && tt > WPL[i + 1].t) i++;
    const a = WPL[i], b = WPL[i + 1];
    const u = clamp01((tt - a.t) / (b.t - a.t));
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), y: lerp(a.y || 0, b.y || 0, smooth(u)), dx: d > 0.05 ? dx / d : 0, dz: d > 0.05 ? dz / d : 0, moving: d > 0.4 && u > 0.02 && u < 0.98, after: i === WPL.length - 2 && u >= 1 };
  }
  function walkDistFn(WPL) {
    const N = 400; const out = new Float64Array(N + 1); let d = 0, p = poseFromWP(WPL, 0);
    for (let i = 1; i <= N; i++) { const q = poseFromWP(WPL, (i / N) * D); d += Math.hypot(q.x - p.x, q.z - p.z); out[i] = d; p = q; }
    return (tt) => { const f = clamp01(tt / D) * N; const i = Math.floor(f); return out[Math.min(N, i)] + (out[Math.min(N, i + 1)] - out[Math.min(N, i)]) * (f - i); };
  }

  function facadeTexture(THREE, rnd, wM, hM, litProb, tone, winTone) {
    const px = 26; const w = Math.max(48, Math.round(wM * px)), h = Math.max(48, Math.round(hM * px));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    const cols = Math.max(2, Math.round(wM / 1.9)), rows = Math.max(2, Math.round(hM / 2.3));
    const mx = w * 0.09, my = h * 0.07, cw = (w - 2 * mx) / cols, ch = (h - 2 * my) / rows;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const x = mx + col * cw + cw * 0.22, y = my + r * ch + ch * 0.2;
      if (rnd() < litProb) { const warm = rnd() < 0.82; g.fillStyle = warm ? `rgba(255,${185 + Math.floor(rnd() * 40)},110,${0.75 + rnd() * 0.25})` : 'rgba(190,215,255,0.8)'; }
      else g.fillStyle = winTone;
      g.fillRect(x, y, cw * 0.56, ch * 0.6);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  function storefrontTexture(THREE) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#2a2136'; g.fillRect(0, 0, 512, 256); // warm dark facade
    g.fillStyle = '#1c1628'; g.fillRect(0, 0, 512, 46);
    g.fillStyle = '#f0dcb8'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('M I L L  &  B O L T   F A B R I C S', 256, 24);
    // lit display window (left 2/3)
    g.fillStyle = '#ffd9a0'; g.fillRect(28, 66, 300, 158);
    g.fillStyle = 'rgba(120,70,40,0.55)';
    for (let i = 0; i < 6; i++) { g.fillRect(44 + i * 48, 86, 26, 120); } // bolt silhouettes
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(28, 66, 300, 22);
    g.strokeStyle = '#141020'; g.lineWidth = 8; g.strokeRect(28, 66, 300, 158);
    // door opening (right)
    g.fillStyle = '#100c1c'; g.fillRect(368, 60, 96, 196);
    g.strokeStyle = '#141020'; g.strokeRect(368, 60, 96, 196);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  function awningTexture(THREE) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8a2f3c' : '#e8dcc4'; g.fillRect(i * 32, 0, 32, 64); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  function glowTexture(THREE) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,225,180,0.9)'); gr.addColorStop(0.35, 'rgba(255,200,130,0.35)'); gr.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  function skyTexture(THREE, night) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 288);
    gr.addColorStop(0, '#0a1130'); gr.addColorStop(0.18, '#182550'); gr.addColorStop(0.30, '#2f3a6e'); gr.addColorStop(0.40, '#6f4d60');
    gr.addColorStop(0.50, '#b06a50'); gr.addColorStop(0.62, '#e0935a'); gr.addColorStop(1, '#f7b070');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
    g.fillStyle = `rgba(3,5,18,${night * 0.45})`; g.fillRect(0, 0, 512, 288);
    STARS.forEach((s) => { g.fillStyle = `rgba(223,232,255,${s.o * (0.35 + night * 0.65)})`; g.fillRect(s.x * 5.12, s.y * 2.88 * 0.9, s.s * 0.7, s.s * 0.7); });
    const mx = 0.78 * 512, my = 0.13 * 288;
    const halo = g.createRadialGradient(mx, my, 2, mx, my, 34);
    halo.addColorStop(0, `rgba(240,232,200,${0.35 + night * 0.3})`); halo.addColorStop(1, 'rgba(240,232,200,0)');
    g.fillStyle = halo; g.fillRect(mx - 36, my - 36, 72, 72);
    g.fillStyle = `rgba(253,246,230,${0.7 + night * 0.3})`;
    g.beginPath(); g.arc(mx, my, 9, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  async function loadGLB(url) {
    const loader = new window.__TF3.GLTFLoader();
    if (window.__tf3Draco) loader.setDRACOLoader(window.__tf3Draco);
    return new Promise((res, rej) => loader.load(url, (g) => res(g.scene), undefined, rej));
  }

  async function buildWorld() {
    await window.__tf3Ready;
    const THREE = window.__TF3.THREE;
    const [truckSrc, treeSrc, loadedSrc] = await Promise.all([loadGLB('assets/truck.glb'), loadGLB('assets/tree.glb'), loadGLB('assets/truck-loaded.glb')]);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x222b4c, 22, 78);
    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 240);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setSize(1280, 720, false); renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const glowTex = glowTexture(THREE);
    const rnd = mulberry32(42);
    const hemi = new THREE.HemisphereLight(0x4a5f9e, 0x141828, 0.8); scene.add(hemi);
    const moon = new THREE.DirectionalLight(0x8fa3e0, 0.5); moon.position.set(-14, 26, -10); scene.add(moon);
    const rim = new THREE.DirectionalLight(0xff9a5a, 0.32); rim.position.set(-40, 6, 8); scene.add(rim);
    const fill = new THREE.DirectionalLight(0x8a97c4, 0.3); fill.position.set(8, 10, 24); scene.add(fill);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 130), new THREE.MeshBasicMaterial({ color: 0x0c101f }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(-20, -0.02, -25); scene.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(420, 5.6), new THREE.MeshStandardMaterial({ color: 0x1e2440, roughness: 0.9 }));
    road.rotation.x = -Math.PI / 2; road.position.set(-20, 0, -3.6); scene.add(road);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0x6a7292 });
    for (let x = -200; x < 60; x += 4.2) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.14), dashMat); d.position.set(x, 0.012, -3.6); scene.add(d); }
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x252c4a, roughness: 1 });
    const farWalk = new THREE.Mesh(new THREE.BoxGeometry(420, 0.22, 3.4), walkMat); farWalk.position.set(-20, 0.11, -8.1); scene.add(farWalk);
    const nearWalk = new THREE.Mesh(new THREE.BoxGeometry(420, 0.22, 4.6), walkMat); nearWalk.position.set(-20, 0.11, 1.6); scene.add(nearWalk);
    const curbMat = new THREE.MeshBasicMaterial({ color: 0x2a3252 });
    const curbF = new THREE.Mesh(new THREE.BoxGeometry(420, 0.24, 0.18), curbMat); curbF.position.set(-20, 0.12, -6.45); scene.add(curbF);
    const curbN = new THREE.Mesh(new THREE.BoxGeometry(420, 0.24, 0.18), curbMat); curbN.position.set(-20, 0.12, -0.75); scene.add(curbN);
    function buildingRow(z, x0, x1, hMin, hMax, litProb, tone, winTone, sideTone) {
      let x = x0;
      while (x < x1) {
        const w = 6 + rnd() * 7, h = hMin + rnd() * (hMax - hMin);
        const tex = facadeTexture(THREE, rnd, w, h, litProb, tone, winTone);
        const side = new THREE.MeshBasicMaterial({ color: sideTone });
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), [side, side, side, side, new THREE.MeshBasicMaterial({ map: tex }), side]);
        m.position.set(x + w / 2, h / 2, z); scene.add(m);
        x += w + 0.6 + rnd() * 3.4;
      }
    }
    buildingRow(-17, -110, 55, 5, 8.5, 0.34, '#1a2240', '#0e1428', 0x131931);
    buildingRow(-28, -115, 60, 8, 13, 0.26, '#131a30', '#0b1022', 0x0e1426);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x11141f, roughness: 0.6, metalness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdba6 });
    const poolMat = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const glowMatBase = { map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
    const streetLights = [];
    function lamppost(x, z, armDir) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.8, 10), poleMat); pole.position.y = 2.9; g.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), poleMat);
      arm.rotation.x = Math.PI / 2; arm.position.set(0, 5.68, armDir * 0.85); g.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.26), poleMat); head.position.set(0, 5.62, armDir * 1.7); g.add(head);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.18), bulbMat); bulb.position.set(0, 5.53, armDir * 1.7); g.add(bulb);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ opacity: 0.55 }, glowMatBase)));
      spr.scale.set(1.8, 1.8, 1); spr.position.set(0, 5.5, armDir * 1.7); g.add(spr);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.5, 24), poolMat);
      pool.rotation.x = -Math.PI / 2; pool.scale.set(1.25, 1, 1); pool.position.set(0, 0.03, armDir * 2.2); g.add(pool);
      g.position.set(x, 0, z); scene.add(g);
    }
    for (let i = 0; i < 9; i++) { const x = -74 + i * 12; lamppost(x, -7.3, 1); if (x >= -12 && x <= 12) { const pl = new THREE.PointLight(0xffc182, 30, 14, 1.9); pl.position.set(x, 5.4, -5.6); scene.add(pl); streetLights.push(pl); } }
    for (let i = 0; i < 5; i++) lamppost(-58 + i * 24, 0.9, -1);
    // ── fabric store on the far side ───────────────────────────
    {
      const shop = new THREE.Mesh(new THREE.BoxGeometry(10, 4.6, 4.2),
        [new THREE.MeshBasicMaterial({ color: 0x241c30 }), new THREE.MeshBasicMaterial({ color: 0x241c30 }), new THREE.MeshBasicMaterial({ color: 0x1c1628 }), new THREE.MeshBasicMaterial({ color: 0x1c1628 }), new THREE.MeshBasicMaterial({ map: storefrontTexture(THREE) }), new THREE.MeshBasicMaterial({ color: 0x241c30 })]);
      shop.position.set(7.4, 2.3, -12.0); scene.add(shop); // front face at z -9.9
      const awn = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.5), new THREE.MeshStandardMaterial({ map: awningTexture(THREE), roughness: 0.9, side: THREE.DoubleSide }));
      awn.rotation.x = -0.55; awn.position.set(5.6, 3.25, -9.25); scene.add(awn);
      const sign = new THREE.PointLight(0xffd9a0, 14, 10, 1.8); sign.position.set(7.4, 3.4, -8.6); scene.add(sign); streetLights.push(sign);
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.6), new THREE.MeshBasicMaterial({ color: 0xffc98f, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      spill.rotation.x = -Math.PI / 2; spill.position.set(6.0, 0.24, -8.6); scene.add(spill);
    }
    // sliding store door panel (in front of the door opening in the texture)
    const storeDoor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.06), new THREE.MeshStandardMaterial({ color: 0x3d3450, roughness: 0.5, metalness: 0.3 }));
    storeDoor.position.set(8.55, 1.35, -9.86); scene.add(storeDoor);
    {
      const rt = mulberry32(9);
      treeSrc.updateMatrixWorld(true);
      const tb = new THREE.Box3().setFromObject(treeSrc); const ts = tb.getSize(new THREE.Vector3());
      treeSrc.scale.setScalar(8.4 / ts.y); treeSrc.updateMatrixWorld(true);
      const t2 = new THREE.Box3().setFromObject(treeSrc); const tc = t2.getCenter(new THREE.Vector3());
      treeSrc.position.x -= tc.x; treeSrc.position.z -= tc.z; treeSrc.position.y -= t2.min.y;
      for (let i = 0; i < 7; i++) {
        const t = treeSrc.clone(true);
        t.scale.multiplyScalar(0.78 + rt() * 0.42); t.rotation.y = rt() * Math.PI * 2;
        let x = -72 + i * 15 + rt() * 4;
        if (x > -9 && x < 19) x = x < 2 ? -10.5 : 19.5;
        t.position.set(x, 0.2, 2.5); scene.add(t);
      }
      [-44, -20, 24].forEach((x, i) => { const t = treeSrc.clone(true); t.scale.multiplyScalar(0.6 + i * 0.08); t.rotation.y = i * 2.1; t.position.set(x, 0.2, -10.6); scene.add(t); });
    }
    // ── truck (drives in, same orientation logic) ──────────────
    const root = new THREE.Group(); scene.add(root); root.position.z = TRUCK_Z;
    const body = new THREE.Group(); root.add(body);
    const orient = new THREE.Group(); body.add(orient); orient.add(truckSrc);
    truckSrc.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(truckSrc); let size = box.getSize(new THREE.Vector3());
    const longDim = size.x >= size.z ? 'x' : 'z';
    const tScale = 8.8 / size[longDim]; truckSrc.scale.setScalar(tScale);
    if (longDim === 'z') orient.rotation.y = Math.PI / 2;
    orient.updateMatrixWorld(true);
    const cab = truckSrc.getObjectByName('CollectionTruck_Cab');
    {
      const cb = new THREE.Box3().setFromObject(cab).getCenter(new THREE.Vector3());
      const ab = new THREE.Box3().setFromObject(orient); const ac = ab.getCenter(new THREE.Vector3());
      if (cb.x < ac.x) orient.rotation.y += Math.PI;
      orient.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(orient); const c2 = b2.getCenter(new THREE.Vector3());
      orient.position.set(-c2.x, -b2.min.y, -c2.z);
      orient.updateMatrixWorld(true);
    }
    const oBox = new THREE.Box3().setFromObject(orient);
    const rearX = oBox.min.x, frontX = oBox.max.x, topY = oBox.max.y;
    const wheels = []; let wheelR = 0.5;
    const latW = new THREE.Vector3(0, 0, 1);
    truckSrc.traverse((o) => {
      if (o.isMesh && /_(Tire|Hub)_/.test(o.name)) {
        o.geometry.computeBoundingBox();
        const d = o.geometry.boundingBox.getSize(new THREE.Vector3());
        if (/_Tire_/.test(o.name)) wheelR = (Math.max(d.x, d.y, d.z) / 2) * tScale;
        const q = o.getWorldQuaternion(new THREE.Quaternion());
        let axisVec = new THREE.Vector3(1, 0, 0), sign = 1, best = -1;
        [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].forEach((e) => {
          const dot = e.clone().applyQuaternion(q).dot(latW);
          if (Math.abs(dot) > best) { best = Math.abs(dot); axisVec = e; sign = dot >= 0 ? 1 : -1; }
        });
        wheels.push({ o, axisVec, sign, baseQ: o.quaternion.clone() });
      }
    });
    const tailMats = [], lampMats = [];
    truckSrc.traverse((o) => {
      if (!o.isMesh) return;
      if (/_Tail_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff2213); o.material.emissiveIntensity = 0.25; tailMats.push(o.material); }
      if (/_Lamp_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffd9a0); o.material.emissiveIntensity = 2.4; lampMats.push(o.material); }
    });
    const cargoMesh = truckSrc.getObjectByName('CollectionTruck_CargoBox');
    const cargoBB = new THREE.Box3().setFromObject(cargoMesh || orient);
    const floorY = Math.max(0.9, cargoBB.min.y + 0.1);
    const openW = 2.1, openH = 1.75;
    const faceX = Math.min(rearX + 0.35, cargoBB.min.x);
    const doorway = new THREE.Mesh(new THREE.PlaneGeometry(openW, openH), new THREE.MeshBasicMaterial({ color: 0x0a0e1c }));
    doorway.rotation.y = -Math.PI / 2; doorway.position.set(faceX - 0.1, floorY + openH / 2, 0); body.add(doorway);
    const doorG = new THREE.Group(); doorG.position.set(faceX - 0.14, floorY + openH, 0); body.add(doorG);
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: 0.5, metalness: 0.6 });
    const slatMat2 = new THREE.MeshStandardMaterial({ color: 0x6e7382, roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, openH / 8 - 0.015, openW), i % 2 ? slatMat : slatMat2);
      slat.position.y = -openH / 16 - i * (openH / 8); doorG.add(slat);
    }
    {
      const trim = new THREE.MeshStandardMaterial({ color: 0x1a1e2e, roughness: 0.6, metalness: 0.4 });
      [-1, 1].forEach((s) => { const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, openH + 0.14, 0.09), trim); jamb.position.set(faceX - 0.08, floorY + openH / 2, s * (openW / 2 + 0.05)); body.add(jamb); });
      const header = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, openW + 0.28), trim); header.position.set(faceX - 0.08, floorY + openH + 0.06, 0); body.add(header);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, openW + 0.28), trim); sill.position.set(faceX - 0.08, floorY - 0.04, 0); body.add(sill);
    }
    const RAMP_LEN = 2.0;
    const rampG = new THREE.Group(); rampG.position.set(rearX + 0.05, floorY - 0.14, 0); body.add(rampG);
    const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(RAMP_LEN, 0.06, 1.3), new THREE.MeshStandardMaterial({ color: 0x5a648f, roughness: 0.4, metalness: 0.7 }));
    rampG.add(rampPlate);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ opacity: 0 }, glowMatBase, { color: 0xffa020 })));
    beacon.scale.set(1.6, 1.6, 1); beacon.position.set(frontX - 1.1, topY + 0.28, 0); body.add(beacon);
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0xcc7a1a }));
    beaconBase.position.set(frontX - 1.1, topY + 0.08, 0); body.add(beaconBase);
    const beaconLight = new THREE.PointLight(0xffa020, 0, 9, 1.8); beaconLight.position.set(frontX - 1.1, topY + 0.5, 0); body.add(beaconLight);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beams = new THREE.Group();
    [-0.95, 0.95].forEach((dz) => {
      const geo = new THREE.CylinderGeometry(0.5, 0.06, 6, 18, 1, true); geo.translate(0, 3, 0);
      const cone = new THREE.Mesh(geo, beamMat);
      cone.rotation.z = -Math.PI / 2 - 0.05;
      cone.position.set(frontX - 0.25, 0.95, dz); beams.add(cone);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ opacity: 0.65 }, glowMatBase)));
      spr.scale.set(1.1, 1.1, 1); spr.position.set(frontX + 0.05, 0.95, dz); beams.add(spr);
    });
    body.add(beams);
    const truckGlow = new THREE.PointLight(0xbfc9ef, 12, 16, 1.7); truckGlow.position.set(0, 6.2, 3.5); root.add(truckGlow);
    // cotton load grafted from the loaded CAD variant — appears once the cart is inside
    const cottonG = new THREE.Group();
    {
      const host = truckSrc.getObjectByName('CollectionTruck') || truckSrc;
      ['CollectionTruck_CottonHeap', 'CollectionTruck_CottonLump_1', 'CollectionTruck_CottonLump_2', 'CollectionTruck_CottonLump_3'].forEach((n) => {
        const m = loadedSrc.getObjectByName(n);
        if (m) cottonG.add(m.clone(true));
      });
      host.add(cottonG);
      cottonG.visible = false;
    }
    const workLight = new THREE.PointLight(0xfff0dc, 22, 14, 1.7); workLight.position.set(5.0, 4.6, -3.0); scene.add(workLight);
    // ── cart with fabric bolts ───────────────────────────────────
    const cart = new THREE.Group(); scene.add(cart);
    {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x7d87a8, roughness: 0.45, metalness: 0.6 });
      const meshMat = new THREE.MeshStandardMaterial({ color: 0x9aa3c0, roughness: 0.7, metalness: 0.3, transparent: true, opacity: 0.38 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 1.0), frameMat); base.position.y = 0.32; cart.add(base);
      [[-0.71, -0.46], [0.71, -0.46], [-0.71, 0.46], [0.71, 0.46]].forEach(([x, z]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.07), frameMat); post.position.set(x, 0.72, z); cart.add(post);
        const cast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), frameMat);
        cast.rotation.x = Math.PI / 2; cast.position.set(x, 0.1, z); cart.add(cast);
      });
      [[0, -0.5, 1.48, 0], [0, 0.5, 1.48, 0], [-0.75, 0, 1.0, 1], [0.75, 0, 1.0, 1]].forEach(([x, z, len, rot]) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(rot ? 0.03 : len, 0.62, rot ? len : 0.03), meshMat);
        side.position.set(x, 0.72, z); cart.add(side);
      });
      // fabric bolts (store goods) + two soft bundles
      const fabCols = [0xb5485a, 0x4a6fa5, 0xd9c9a8, 0x6f8f6a, 0x8a6a9c, 0xc98a4e];
      for (let i = 0; i < 5; i++) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 1.3, 10), new THREE.MeshStandardMaterial({ color: fabCols[i % 6], roughness: 0.9 }));
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(0, 0.47 + Math.floor(i / 3) * 0.2, -0.28 + (i % 3) * 0.28);
        cart.add(bolt);
      }
      const rb = mulberry32(31);
      for (let i = 0; i < 2; i++) {
        const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), new THREE.MeshStandardMaterial({ color: fabCols[(i + 4) % 6], roughness: 0.95, flatShading: true }));
        blob.position.set(-0.35 + i * 0.7, 0.85, 0); blob.scale.y = 0.7; blob.rotation.set(rb() * 3, rb() * 3, rb() * 3);
        cart.add(blob);
      }
    }
    // ── people ───────────────────────────────────────────────────
    function makePerson(vestC, capC, skinC) {
      const p = { group: new THREE.Group(), armL: new THREE.Group(), armR: new THREE.Group(), legL: new THREE.Group(), legR: new THREE.Group(), foreL: new THREE.Group(), foreR: new THREE.Group(), shinL: new THREE.Group(), shinR: new THREE.Group(), lastRy: 0 };
      const vest = new THREE.MeshStandardMaterial({ color: vestC, roughness: 0.8 });
      const cloth = new THREE.MeshStandardMaterial({ color: 0x2e3448, roughness: 0.9 });
      const pants = new THREE.MeshStandardMaterial({ color: 0x23283b, roughness: 0.9 });
      const skin = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.8 });
      const hivis = new THREE.MeshStandardMaterial({ color: 0xf5f0d8, roughness: 0.6, emissive: 0x555239 });
      const g = p.group;
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.38), vest); chest.position.y = 1.31; g.add(chest);
      const waist = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.3), cloth); waist.position.y = 1.02; g.add(waist);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.06, 0.385), hivis); stripe.position.y = 1.24; g.add(stripe);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.07, 8), skin); neck.position.y = 1.51; g.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skin); head.position.y = 1.63; g.add(head);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.07, 12), new THREE.MeshStandardMaterial({ color: capC, roughness: 0.9 })); cap.position.y = 1.71; g.add(cap);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: capC, roughness: 0.9 })); brim.position.set(0.13, 1.685, 0); g.add(brim);
      [[p.armL, p.foreL, 0.235], [p.armR, p.foreR, -0.235]].forEach(([ag, fg, z]) => {
        const up = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), vest); up.position.y = -0.15; ag.add(up);
        fg.position.y = -0.3;
        const lo = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), cloth); lo.position.y = -0.13; fg.add(lo);
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.07), skin); hand.position.y = -0.29; fg.add(hand);
        ag.add(fg);
        ag.position.set(0, 1.44, z); g.add(ag);
      });
      [[p.legL, p.shinL, 0.1], [p.legR, p.shinR, -0.1]].forEach(([lg, sg, z]) => {
        const th = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.125), pants); th.position.y = -0.22; lg.add(th);
        sg.position.y = -0.44;
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.11), pants); sh.position.y = -0.21; sg.add(sh);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), cloth); boot.position.set(0.06, -0.42, 0); sg.add(boot);
        lg.add(sg);
        lg.position.set(0, 0.93, z); g.add(lg);
      });
      scene.add(g);
      return p;
    }
    const driver = makePerson(0xe8912a, 0x2e3448, 0xd9a06b);
    const worker = makePerson(0x3a7a6a, 0x8a2f3c, 0xc98f6a);
    const walkD_driver = walkDistFn(DRIVER_WP);
    const walkD_worker = walkDistFn(WORKER_WP);
    function animatePerson(p, pose, tt, walkD, opts) {
      const o = opts || {};
      p.group.visible = !!o.visible;
      if (!o.visible) return;
      p.group.position.set(pose.x, pose.y, pose.z);
      let targetRy = p.lastRy;
      if (o.forceDir) targetRy = Math.atan2(-o.forceDir.z, o.forceDir.x);
      else if (pose.moving) targetRy = Math.atan2(-pose.dz, pose.dx);
      else if (o.idleRy != null) targetRy = o.idleRy;
      let dr = targetRy - p.lastRy;
      while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
      p.lastRy += dr * 0.25;
      p.group.rotation.y = p.lastRy;
      const phase = walkD(tt) * 4.0;
      const moving = pose.moving || o.pushing;
      const sw = moving ? Math.sin(phase) * 0.5 : 0;
      p.legL.rotation.z = sw; p.legR.rotation.z = -sw;
      p.shinL.rotation.z = moving ? 0.35 * Math.max(0, Math.sin(phase + 0.7)) : 0;
      p.shinR.rotation.z = moving ? 0.35 * Math.max(0, Math.sin(phase + Math.PI + 0.7)) : 0;
      if (o.pushing) { p.armL.rotation.z = 0.95; p.armR.rotation.z = 0.95; p.foreL.rotation.z = 0.25; p.foreR.rotation.z = 0.25; }
      else { p.armL.rotation.z = -sw * 0.55 + 0.08; p.armR.rotation.z = sw * 0.55 + 0.08; p.foreL.rotation.z = 0.3; p.foreR.rotation.z = 0.3; }
      if (moving) p.group.position.y += Math.abs(Math.sin(phase)) * 0.035;
    }
    const CK = [
      { t: 4.2, p: [X_STOP + 2.7, 2.6, 13.5], l: [X_STOP + 2.3, 1.95, -2.2] },
      { t: 6.3, p: [3.5, 3.1, 6.0], l: [7.5, 1.7, -6.5] },
      { t: 9.0, p: [0.2, 2.4, 2.4], l: [6.4, 1.3, -3.6] },
      { t: 12.0, p: [1.5, 2.6, 3.4], l: [7.6, 1.5, -5.0] },
      { t: 16.3, p: [X_STOP - 15.5, 7.6, -2.5], l: [X_STOP + 8.5, 1.4, -4.6] },
    ];
    const x0 = truckX(0);
    let lastNight = -1, skyTex = null;
    function update(tt, tw) {
      const night = tw.nightDepth == null ? 0.18 : +tw.nightDepth;
      const heads = tw.headlights !== false;
      if (Math.abs(night - lastNight) > 0.001) {
        if (skyTex) skyTex.dispose();
        skyTex = skyTexture(THREE, night); scene.background = skyTex; lastNight = night;
        scene.fog.color.set(new THREE.Color(0x4a5a88).lerp(new THREE.Color(0x222b4c), night));
      }
      hemi.intensity = lerp(1.9, 0.85, night); moon.intensity = lerp(0.7, 0.42, night);
      rim.intensity = lerp(0.45, 0.15, night); fill.intensity = lerp(0.75, 0.4, night);
      renderer.toneMappingExposure = lerp(1.45, 1.12, night);
      streetLights.forEach((l) => { l.intensity = lerp(26, 44, night) * (l.color.getHex() === 0xffd9a0 ? 0.5 : 1); });
      // truck drive-in
      const tx = truckX(tt);
      root.position.x = tx;
      const sf = speedFac(tt);
      body.position.y = sf * 0.022 * Math.sin(tt * 12.5);
      let pitch = 0;
      if (tt > T1 && tt <= T2) pitch = -0.024 * Math.sin(Math.PI * clamp01((tt - T1) / (T2 - T1)));
      else if (tt > T2 && tt < T2 + 1.2) { const dt = tt - T2; pitch = 0.02 * Math.exp(-3.4 * dt) * Math.sin(9 * dt); }
      body.rotation.z = pitch;
      const dist = tx - x0;
      const spinQ = new THREE.Quaternion();
      wheels.forEach((w) => { spinQ.setFromAxisAngle(w.axisVec, -w.sign * dist / wheelR); w.o.quaternion.copy(w.baseQ).multiply(spinQ); });
      const brake = tt > T1 ? smooth((tt - T1) / 0.4) : 0;
      tailMats.forEach((m) => { m.emissiveIntensity = 0.3 + brake * (tt < T2 + 0.8 ? 2.6 : 0.4); });
      lampMats.forEach((m) => { m.emissiveIntensity = heads ? 2.4 : 0; });
      beams.visible = heads;
      const parked = tt > T2;
      const blink = Math.max(0, Math.sin(tt * 7.5));
      beacon.material.opacity = parked ? 0.25 + 0.75 * blink * blink : 0;
      beaconLight.intensity = parked ? 6 * blink * blink : 0;
      // rear door + ramp
      const dOpen = seg(tt, W.door[0], W.door[1]) - seg(tt, W.doorClose[0], W.doorClose[1]);
      doorG.scale.y = Math.max(0.02, 1 - dOpen * 0.92);
      const rOut = seg(tt, W.rampOut[0], W.rampOut[1]) - seg(tt, W.rampIn[0], W.rampIn[1]);
      const rTilt = seg(tt, W.rampTilt[0], W.rampTilt[1]) - seg(tt, W.rampIn[0] - 0.12, W.rampIn[0] + 0.18);
      const rampAng = Math.asin(Math.min(1, (floorY - 0.14) / RAMP_LEN));
      rampPlate.position.x = lerp(RAMP_LEN / 2 + 0.25, -RAMP_LEN / 2 + 0.02, clamp01(rOut));
      rampG.rotation.z = rampAng * clamp01(rTilt);
      // store door slides open / closed
      const sOpen = seg(tt, W.storeDoor[0], W.storeDoor[1]) - seg(tt, W.storeClose[0], W.storeClose[1]);
      storeDoor.position.x = 8.55 - 1.05 * sOpen;
      // cart
      const climb = seg(tt, W.climb[0], W.climb[1]);
      cottonG.visible = climb >= 1;
      const rearWX = X_STOP + rearX;
      const hingeX = rearWX + 0.1, tipX = rearWX - RAMP_LEN * Math.cos(rampAng) - 0.05;
      let cpx, cpy, cpz, cRy = 0, cRz = 0;
      const cpos = poseFromWP(CARTP, tt);
      if (climb > 0) {
        cpz = TRUCK_Z;
        cpx = lerp(tipX - 0.25, rearWX + 2.45, climb);
        const onRamp = clamp01((cpx - tipX) / (hingeX - tipX));
        cpy = 0.02 + (floorY - 0.12) * onRamp;
        if (cpx > hingeX) cpy = floorY + 0.02;
        cRz = rampAng * Math.sin(Math.PI * onRamp) * (cpx < hingeX ? 1 : 0);
        cRy = 0;
      } else {
        cpx = cpos.x; cpz = cpos.z; cpy = 0.02;
        if (cpos.moving) cRy = Math.atan2(-cpos.dz, cpos.dx);
        else if (tt >= CARTP[CARTP.length - 1].t) cRy = 0;
        else cRy = Math.PI / 2 * 0; // resting inside store
      }
      cart.position.set(cpx, cpy, cpz);
      cart.rotation.set(0, cRy, cRz);
      cart.visible = tt > 0 ? true : true;
      // driver
      const dp = poseFromWP(DRIVER_WP, tt);
      animatePerson(driver, dp, tt, walkD_driver, {
        visible: tt > 4.1 && tt < 14.9,
        idleRy: tt > 6.3 && tt < 12.2 ? Math.atan2(1, 0.15) : null,
      });
      // worker (glued behind cart while pushing)
      const wp = poseFromWP(WORKER_WP, tt);
      const pushing = tt > PUSH[0] && tt < PUSH[1] && climb <= 0 && cpos.moving;
      const wopts = { visible: tt > 6.85 && tt < 13.25, pushing };
      if (pushing) {
        const bx = cpx - cpos.dx * 1.5, bz = cpz - cpos.dz * 1.5;
        animatePerson(worker, { x: bx, z: bz, y: 0, dx: cpos.dx, dz: cpos.dz, moving: true }, tt, walkD_worker, Object.assign(wopts, { forceDir: { x: cpos.dx, z: cpos.dz } }));
      } else {
        animatePerson(worker, wp, tt, walkD_worker, Object.assign(wopts, { idleRy: tt < 11.6 ? Math.atan2(0.4, 1) : null }));
      }
      // camera: side tracking during the drive, then keyframes
      if (tt <= CK[0].t) {
        const push2 = smooth(tt / CK[0].t);
        const lead = 2.0 + 0.7 * smooth((tt - 1.55) / 1.15);
        const wob = 0.06 * (1 - clamp01((tt - 2.05) / 0.75));
        const cx = tx + lead + wob * 0.8 * Math.sin(tt * 1.35 + 2);
        const cy = lerp(2.85, 2.6, push2) + wob * Math.sin(tt * 1.8);
        camera.position.set(cx, cy, lerp(15.2, 13.5, push2));
        camera.lookAt(cx - 0.4, 1.95, -2.2);
      } else {
        let k = 0; while (k < CK.length - 2 && tt > CK[k + 1].t) k++;
        const cu = smooth((tt - CK[k].t) / (CK[k + 1].t - CK[k].t));
        const P = CK[k].p.map((v, i) => lerp(v, CK[k + 1].p[i], cu));
        const L = CK[k].l.map((v, i) => lerp(v, CK[k + 1].l[i], cu));
        camera.position.set(P[0], P[1], P[2]);
        camera.lookAt(L[0], L[1], L[2]);
      }
      renderer.render(scene, camera);
    }
    function dispose() { renderer.dispose(); }
    return { update, dispose, canvas: renderer.domElement, resize(w, h) { if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  }
  window.__tfBuilders = window.__tfBuilders || {};
  window.__tfBuilders['donation'] = { D: 16.3, build: buildWorld };
})();
