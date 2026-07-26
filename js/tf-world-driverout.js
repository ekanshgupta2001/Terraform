(function () {
  const D = 7;
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => smooth((t - a) / (b - a));
  const STARS = (() => { const r = mulberry32(7); const out = []; for (let i = 0; i < 70; i++) out.push({ x: r() * 100, y: r() * 34, s: r() < 0.8 ? 1.5 : 2.5, o: 0.25 + r() * 0.6 }); return out; })();

  // driver waypoints {t, x, z, y} — piecewise linear, walk phase from cumulative distance
  const WP = [
    { t: 0.55, x: 10.9, z: -1.15, y: 0.55 },
    { t: 1.25, x: 10.55, z: -0.35, y: 0.24 },
    { t: 2.45, x: 2.1, z: -0.35, y: 0.24 },
    { t: 2.75, x: 1.3, z: -0.75, y: 0 },
    { t: 4.5, x: 1.3, z: -0.75, y: 0 },
    { t: 4.7, x: -1.55, z: -1.8, y: 0 },
    { t: 6.2, x: 3.3, z: -4.95, y: 0 },
    { t: 6.55, x: 10.3, z: -0.4, y: 0.24 },
    { t: 7.01, x: 10.9, z: -1.15, y: 0.55 },
  ];
  function driverPose(tt) {
    if (tt < WP[0].t) return { x: WP[0].x, z: WP[0].z, y: WP[0].y, vis: tt > 0.4, dx: -1, dz: 0, moving: false };
    let i = 0; while (i < WP.length - 2 && tt > WP[i + 1].t) i++;
    const a = WP[i], b = WP[i + 1];
    const u = clamp01((tt - a.t) / (b.t - a.t));
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), y: lerp(a.y, b.y, smooth(u)), vis: true, dx: d > 0.05 ? dx / d : 0, dz: d > 0.05 ? dz / d : 0, moving: d > 0.4 && u > 0.02 && u < 0.98 };
  }
  const WALKD = (() => { // cumulative walk distance
    const N = 280, out = new Float64Array(N + 1); let d = 0, p = driverPose(0);
    for (let i = 1; i <= N; i++) { const q = driverPose((i / N) * D); d += Math.hypot(q.x - p.x, q.z - p.z); out[i] = d; p = q; }
    return (tt) => { const f = clamp01(tt / D) * N; const i = Math.floor(f); return out[Math.min(N, i)] + (out[Math.min(N, i + 1)] - out[Math.min(N, i)]) * (f - i); };
  })();
  const W = { door: [2.55, 3.15], rampOut: [3.1, 3.55], rampTilt: [3.45, 3.8], out: [3.7, 4.15], down: [4.15, 4.6] };
  const PUSH = [4.7, 6.2], CART_END = { x: 4.2, z: -5.55 }, CART_GROUND = { x: -0.6, z: -2.5 };
  const TRUCK = { x: 6.9, z: -2.5 };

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
  function fitAndGround(THREE, obj, target, dim) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3());
    obj.scale.setScalar(target / size[dim]); obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(obj); const c = b2.getCenter(new THREE.Vector3());
    obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
    obj.updateMatrixWorld(true);
  }

  async function buildWorld() {
    await window.__tf3Ready;
    const THREE = window.__TF3.THREE;
    const [truckSrc, binSrc, treeSrc] = await Promise.all([loadGLB('assets/truck.glb'), loadGLB('assets/bin.glb'), loadGLB('assets/tree.glb')]);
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
    const binLight = new THREE.PointLight(0xffc99a, 22, 11, 1.9); binLight.position.set(7, 4.6, -6.4); scene.add(binLight); streetLights.push(binLight);
    {
      const binProto = new THREE.Group(); binProto.add(binSrc);
      fitAndGround(THREE, binSrc, 2.55, 'y');
      const flap = binSrc.getObjectByName('CollectionBin_Flap');
      if (flap) {
        const fb = new THREE.Box3().setFromObject(flap).getCenter(new THREE.Vector3());
        const bb = new THREE.Box3().setFromObject(binSrc).getCenter(new THREE.Vector3());
        binProto.rotation.y = -Math.atan2(fb.x - bb.x, fb.z - bb.z);
      }
      [[4.2, -0.05], [6.9, 0.04], [9.6, -0.02]].forEach(([x, dr]) => {
        const b = binProto.clone(true); b.rotation.y += dr; b.position.set(x, 0.22, -7.35); scene.add(b);
      });
    }
    {
      fitAndGround(THREE, treeSrc, 8.4, 'y');
      const rt = mulberry32(9);
      for (let i = 0; i < 7; i++) {
        const t = treeSrc.clone(true);
        t.scale.multiplyScalar(0.78 + rt() * 0.42); t.rotation.y = rt() * Math.PI * 2;
        let x = -72 + i * 15 + rt() * 4;
        if (x > -9 && x < 18) x = x < 2 ? -10.5 : 18.5;
        t.position.set(x, 0.2, 2.5); scene.add(t);
      }
      for (let i = 0; i < 3; i++) { const t = treeSrc.clone(true); t.scale.multiplyScalar(0.6 + i * 0.08); t.rotation.y = i * 2.1; t.position.set(-40 + i * 26, 0.2, -10.6); scene.add(t); }
    }
    // truck — static, parked at end-of-drive pose
    const root = new THREE.Group(); scene.add(root);
    root.position.set(TRUCK.x, 0, TRUCK.z);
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
    const tailMats = [], lampMats = [];
    truckSrc.traverse((o) => {
      if (!o.isMesh) return;
      if (/_Tail_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff2213); o.material.emissiveIntensity = 0.3; tailMats.push(o.material); }
      if (/_Lamp_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffd9a0); o.material.emissiveIntensity = 2.4; lampMats.push(o.material); }
    });
    const cargoMesh = truckSrc.getObjectByName('CollectionTruck_CargoBox');
    const cargoBB = new THREE.Box3().setFromObject(cargoMesh || orient);
    const floorY = Math.max(0.9, cargoBB.min.y + 0.1);
    const rimY = cargoBB.max.y + 0.04;
    const openW = 2.1, openH = 1.75;
    // rear doorway + roll-up slat door + slide-out ramp
    const doorway = new THREE.Mesh(new THREE.PlaneGeometry(openW, openH), new THREE.MeshBasicMaterial({ color: 0x0a0e1c }));
    doorway.rotation.y = -Math.PI / 2; doorway.position.set(rearX - 0.02, floorY + openH / 2, 0); body.add(doorway);
    const doorG = new THREE.Group(); doorG.position.set(rearX - 0.06, floorY + openH, 0); body.add(doorG);
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: 0.5, metalness: 0.6 });
    const slatMat2 = new THREE.MeshStandardMaterial({ color: 0x6e7382, roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, openH / 8 - 0.015, openW), i % 2 ? slatMat : slatMat2);
      slat.position.y = -openH / 16 - i * (openH / 8); doorG.add(slat);
    }
    const rampG = new THREE.Group(); rampG.position.set(rearX + 0.05, floorY - 0.14, 0); body.add(rampG);
    const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.3), new THREE.MeshStandardMaterial({ color: 0x5a648f, roughness: 0.4, metalness: 0.7 }));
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
    const workLight = new THREE.PointLight(0xfff0dc, 22, 14, 1.7); workLight.position.set(2.2, 4.6, -3.0); scene.add(workLight);
    // ── cart (empty) ───────────────────────────────────────────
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
    }
    // ── driver (low-poly but proportioned, faces +x at ry=0) ──
    const driver = new THREE.Group(); scene.add(driver);
    const armL = new THREE.Group(), armR = new THREE.Group(), legL = new THREE.Group(), legR = new THREE.Group();
    const foreL = new THREE.Group(), foreR = new THREE.Group(), shinL = new THREE.Group(), shinR = new THREE.Group();
    {
      const vest = new THREE.MeshStandardMaterial({ color: 0xe8912a, roughness: 0.8 });
      const cloth = new THREE.MeshStandardMaterial({ color: 0x2e3448, roughness: 0.9 });
      const pants = new THREE.MeshStandardMaterial({ color: 0x23283b, roughness: 0.9 });
      const skin = new THREE.MeshStandardMaterial({ color: 0xd9a06b, roughness: 0.8 });
      const hivis = new THREE.MeshStandardMaterial({ color: 0xf5f0d8, roughness: 0.6, emissive: 0x555239 });
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.38), vest); chest.position.y = 1.31; driver.add(chest);
      const waist = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.3), cloth); waist.position.y = 1.02; driver.add(waist);
      [[0.115, 0.09], [0.115, -0.09]].forEach(([x, z]) => { const strap = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.34, 0.07), hivis); strap.position.set(x, 1.31, z); driver.add(strap); });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.06, 0.385), hivis); stripe.position.y = 1.24; driver.add(stripe);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.07, 8), skin); neck.position.y = 1.51; driver.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skin); head.position.y = 1.63; driver.add(head);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.07, 12), cloth); cap.position.y = 1.71; driver.add(cap);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.12), cloth); brim.position.set(0.13, 1.685, 0); driver.add(brim);
      [[armL, foreL, 0.235], [armR, foreR, -0.235]].forEach(([g, fg, z]) => {
        const up = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), vest); up.position.y = -0.15; g.add(up);
        fg.position.y = -0.3;
        const lo = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), cloth); lo.position.y = -0.13; fg.add(lo);
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.07), skin); hand.position.y = -0.29; fg.add(hand);
        g.add(fg);
        g.position.set(0, 1.44, z); driver.add(g);
      });
      [[legL, shinL, 0.1], [legR, shinR, -0.1]].forEach(([g, sg, z]) => {
        const th = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.125), pants); th.position.y = -0.22; g.add(th);
        sg.position.y = -0.44;
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.11), pants); sh.position.y = -0.21; sg.add(sh);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), cloth); boot.position.set(0.06, -0.42, 0); sg.add(boot);
        g.add(sg);
        g.position.set(0, 0.93, z); driver.add(g);
      });
    }
    const CK = [
      { t: 0, p: [-8.6, 7.6, -2.5], l: [15.4, 1.4, -4.6] },
      { t: 1.7, p: [-4.6, 3.2, -0.1], l: [9.6, 1.2, -2.5] },
      { t: 3.6, p: [-5.2, 3.0, 1.0], l: [1.8, 1.1, -2.8] },
      { t: 5.5, p: [-3.2, 2.7, -0.6], l: [4.0, 1.0, -5.0] },
      { t: 7, p: [-8.6, 7.6, -2.5], l: [15.4, 1.4, -4.6] },
    ];
    let lastNight = -1, skyTex = null, lastRy = 0;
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
      streetLights.forEach((l) => { l.intensity = l === binLight ? lerp(16, 28, night) : lerp(26, 44, night); });
      tailMats.forEach((m) => { m.emissiveIntensity = 0.3; });
      lampMats.forEach((m) => { m.emissiveIntensity = heads ? 2.4 : 0; });
      beams.visible = heads;
      const blink = Math.max(0, Math.sin(tt * 7.5));
      beacon.material.opacity = 0.25 + 0.75 * blink * blink;
      beaconLight.intensity = 6 * blink * blink;
      // rear door rolls up, ramp slides out and tilts to the ground
      const dOpen = seg(tt, W.door[0], W.door[1]) - seg(tt, 6.55, 6.98);
      doorG.scale.y = Math.max(0.02, 1 - dOpen * 0.92);
      const rOut = seg(tt, W.rampOut[0], W.rampOut[1]) - seg(tt, 6.35, 6.8);
      const rTilt = seg(tt, W.rampTilt[0], W.rampTilt[1]) - seg(tt, 6.15, 6.45);
      const rampLen = 3.2;
      const rampAng = Math.asin(Math.min(1, (floorY - 0.14) / rampLen));
      rampPlate.position.x = lerp(1.55, -1.58, rOut);
      rampG.rotation.z = rampAng * rTilt;
      // cart: waits in bed → rolls out the door → down the ramp → pushed to bins
      const out = seg(tt, W.out[0], W.out[1]);
      const down = seg(tt, W.down[0], W.down[1]);
      const push = seg(tt, PUSH[0], PUSH[1]);
      const rearWX = TRUCK.x + rearX;
      const tipX = rearWX - rampLen * Math.cos(rampAng) - 0.15;
      let cx, cy, cz, cry = 0, ctilt = 0;
      if (push > 0) {
        cx = lerp(CART_GROUND.x, CART_END.x, push); cz = lerp(CART_GROUND.z, CART_END.z, push); cy = 0.02;
        const dir = Math.atan2(-(CART_END.z - CART_GROUND.z), CART_END.x - CART_GROUND.x);
        cry = dir * Math.sin(Math.PI * Math.min(1, push * 1.15));
        if (push > 0.85) cry = dir * Math.sin(Math.PI * Math.min(1, 0.9775 * 1.15)) * (1 - seg(push, 0.85, 1));
      } else {
        const bedX = rearWX + 1.1;
        cz = TRUCK.z;
        if (down <= 0) { cx = lerp(bedX, rearWX + 0.35, out); cy = floorY + 0.02; }
        else {
          const along = down; // travel down the slope, then roll clear
          cx = lerp(rearWX + 0.35, CART_GROUND.x, along);
          const onRamp = clamp01((rearWX - 0.2 - cx) / (rearWX - 0.2 - tipX));
          cy = Math.max(0.02, (floorY + 0.02) * (1 - (cx <= rearWX ? clamp01((rearWX - cx) / (rearWX - tipX)) : 0)));
          ctilt = rampAng * Math.sin(Math.PI * Math.min(1, onRamp)) * (cy > 0.05 ? 1 : 0);
        }
      }
      cart.position.set(cx, cy, cz);
      cart.rotation.set(0, cry, ctilt);
      // driver
      const dp = driverPose(tt);
      driver.visible = dp.vis;
      driver.position.set(dp.x, dp.y, dp.z);
      let targetRy = lastRy;
      if (dp.moving) targetRy = Math.atan2(-dp.dz, dp.dx);
      else if (tt > 2.55 && tt < 4.6) targetRy = Math.atan2(1, 0.15); // face the rear door / ramp
      let dr = targetRy - lastRy;
      while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
      lastRy = lastRy + dr * 0.25;
      driver.rotation.y = lastRy;
      const phase = WALKD(tt) * 4.0;
      const sw = dp.moving ? Math.sin(phase) * 0.5 : 0;
      const pushing = push > 0.02 && push < 0.98;
      legL.rotation.z = sw; legR.rotation.z = -sw;
      shinL.rotation.z = dp.moving ? 0.35 * Math.max(0, Math.sin(phase + 0.7)) : 0;
      shinR.rotation.z = dp.moving ? 0.35 * Math.max(0, Math.sin(phase + Math.PI + 0.7)) : 0;
      if (pushing) { armL.rotation.z = 0.95; armR.rotation.z = 0.95; foreL.rotation.z = 0.25; foreR.rotation.z = 0.25; }
      else { armL.rotation.z = -sw * 0.55 + 0.08; armR.rotation.z = sw * 0.55 + 0.08; foreL.rotation.z = 0.3; foreR.rotation.z = 0.3; }
      driver.position.y += dp.moving ? Math.abs(Math.sin(phase)) * 0.035 : 0;
      // while pushing, keep driver glued behind the cart
      if (pushing) {
        const dirv = { x: CART_END.x - CART_GROUND.x, z: CART_END.z - CART_GROUND.z };
        const dl = Math.hypot(dirv.x, dirv.z);
        driver.position.set(cx - (dirv.x / dl) * 1.5, dp.y, cz - (dirv.z / dl) * 1.5);
        driver.position.y += Math.abs(Math.sin(phase)) * 0.035;
        lastRy = Math.atan2(-dirv.z / dl, dirv.x / dl); driver.rotation.y = lastRy;
      }
      // camera
      let k = 0; while (k < CK.length - 2 && tt > CK[k + 1].t) k++;
      const cu = smooth((tt - CK[k].t) / (CK[k + 1].t - CK[k].t));
      const P = CK[k].p.map((v, i) => lerp(v, CK[k + 1].p[i], cu));
      const L = CK[k].l.map((v, i) => lerp(v, CK[k + 1].l[i], cu));
      camera.position.set(P[0], P[1], P[2]);
      camera.lookAt(L[0], L[1], L[2]);
      renderer.render(scene, camera);
    }
    function dispose() { renderer.dispose(); }
    return { update, dispose, canvas: renderer.domElement, resize(w, h) { if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  }
  window.__tfBuilders = window.__tfBuilders || {};
  window.__tfBuilders['driverout'] = { D: 7, build: buildWorld };
})();
