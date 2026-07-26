(function () {
  const D = 6;
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => smooth((t - a) / (b - a));
  const STARS = (() => { const r = mulberry32(7); const out = []; for (let i = 0; i < 70; i++) out.push({ x: r() * 100, y: r() * 34, s: r() < 0.8 ? 1.5 : 2.5, o: 0.25 + r() * 0.6 }); return out; })();

  // ── backing maneuver: hermite segments (x,z) + yaw ────────────
  function herm(s, p0, t0, p1, t1) {
    const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    return [h00 * p0[0] + h10 * t0[0] + h01 * p1[0] + h11 * t1[0], h00 * p0[1] + h10 * t0[1] + h01 * p1[1] + h11 * t1[1]];
  }
  const A0 = [6.9, -2.5], A1 = [11.3, -1.2], TA0 = [5.5, 0], TA1 = [4.64, 1.87];
  const B1 = [6.9, 0.85], TB0 = [-5.57, -2.24], TB1 = [0, -5];
  const YAW_A = -22 * Math.PI / 180, YAW_B = -90 * Math.PI / 180;
  function pose(tt) {
    if (tt <= 1.05) { const s = seg(tt, 0, 1.05); const p = herm(s, A0, TA0, A1, TA1); return { x: p[0], z: p[1], yaw: YAW_A * s, phase: 'fwd', s }; }
    if (tt <= 1.35) return { x: A1[0], z: A1[1], yaw: YAW_A, phase: 'pause', s: 0 };
    if (tt <= 2.75) { const s = seg(tt, 1.35, 2.75); const p = herm(s, A1, TB0, B1, TB1); return { x: p[0], z: p[1], yaw: lerp(YAW_A, YAW_B, s), phase: 'rev', s }; }
    return { x: B1[0], z: B1[1], yaw: YAW_B, phase: 'parked', s: 1 };
  }
  // signed wheel distance lookup
  const DIST = (() => {
    const N = 240, out = new Float64Array(N + 1); let d = 0, prev = pose(0);
    for (let i = 1; i <= N; i++) { const t = (i / N) * D; const p = pose(t); const dl = Math.hypot(p.x - prev.x, p.z - prev.z); d += (p.phase === 'rev' ? -dl : dl); out[i] = d; prev = p; }
    return (tt) => { const f = clamp01(tt / D) * N; const i = Math.floor(f); return out[Math.min(N, i)] + (out[Math.min(N, i + 1)] - out[Math.min(N, i)]) * (f - i); };
  })();

  // ── choreography windows ──────────────────────────────────────
  const W = { door: [2.75, 3.3], rampOut: [3.25, 3.7], rampTilt: [3.6, 3.95], flap: [3.0, 3.5], drops: [[3.05, 3.35], [3.27, 3.57], [3.49, 3.79]], roll: [3.95, 4.5], climb: [4.55, 5.25], rampIn: [5.3, 5.65], doorClose: [5.55, 5.95] };
  const CART_X0 = 4.2, CART_X1 = 6.9, CART_Z = -5.55;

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
    // bins — flap of the 3rd bin animates
    let flap3 = null, flap3Base = 0;
    {
      const binProto = new THREE.Group(); binProto.add(binSrc);
      fitAndGround(THREE, binSrc, 2.55, 'y');
      const flap = binSrc.getObjectByName('CollectionBin_Flap');
      if (flap) {
        const fb = new THREE.Box3().setFromObject(flap).getCenter(new THREE.Vector3());
        const bb = new THREE.Box3().setFromObject(binSrc).getCenter(new THREE.Vector3());
        binProto.rotation.y = -Math.atan2(fb.x - bb.x, fb.z - bb.z);
      }
      [[4.2, -0.05], [6.9, 0.04], [9.6, -0.02]].forEach(([x, dr], i) => {
        const b = binProto.clone(true); b.rotation.y += dr; b.position.set(x, 0.22, -7.35); scene.add(b);
        if (i === 0) { flap3 = b.getObjectByName('CollectionBin_Flap'); if (flap3) flap3Base = flap3.rotation.x; }
      });
    }
    {
      fitAndGround(THREE, treeSrc, 8.4, 'y');
      const rt = mulberry32(9);
      for (let i = 0; i < 7; i++) {
        const t = treeSrc.clone(true);
        t.scale.multiplyScalar(0.78 + rt() * 0.42); t.rotation.y = rt() * Math.PI * 2;
        let x = -72 + i * 15 + rt() * 4;
        if (x > -9 && x < 18) x = x < 2 ? -10.5 : 18.5; // clear the maneuver zone
        t.position.set(x, 0.2, 2.5); scene.add(t);
      }
      for (let i = 0; i < 3; i++) { const t = treeSrc.clone(true); t.scale.multiplyScalar(0.6 + i * 0.08); t.rotation.y = i * 2.1; t.position.set(-40 + i * 26, 0.2, -10.6); scene.add(t); }
    }
    // ── truck (same orientation logic as scene 1) ─────────────
    const root = new THREE.Group(); scene.add(root);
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
    // open rear — measure bed floor height from the cargo box
    const cargoMesh = truckSrc.getObjectByName('CollectionTruck_CargoBox');
    const cargoBB = new THREE.Box3().setFromObject(cargoMesh || orient);
    const floorY = Math.max(0.9, cargoBB.min.y + 0.1);
    const rimY = cargoBB.max.y + 0.04;
    const openW = 2.1, openH = 1.75;
    // rear doorway + roll-up slat door + slide-out ramp, framed into the box face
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
    // beacon + reverse lamps
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ opacity: 0 }, glowMatBase, { color: 0xffa020 })));
    beacon.scale.set(1.6, 1.6, 1); beacon.position.set(frontX - 1.1, topY + 0.28, 0); body.add(beacon);
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0xcc7a1a }));
    beaconBase.position.set(frontX - 1.1, topY + 0.08, 0); body.add(beaconBase);
    const beaconLight = new THREE.PointLight(0xffa020, 0, 9, 1.8); beaconLight.position.set(frontX - 1.1, topY + 0.5, 0); body.add(beaconLight);
    const revSprites = [];
    [-0.85, 0.85].forEach((z) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ opacity: 0 }, glowMatBase, { color: 0xf2f6ff })));
      s.scale.set(1.0, 1.0, 1); s.position.set(rearX + 0.02, 0.85, z); body.add(s); revSprites.push(s.material);
    });
    // headlight beams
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
    // ── cart with fabric mound ─────────────────────────────────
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
    const mound = new THREE.Group(); cart.add(mound);
    const moundBlobs = [];
    const fabCols = [0xb5485a, 0x4a6fa5, 0xd9c9a8, 0x6f8f6a, 0x8a6a9c, 0xc98a4e];
    const rf = mulberry32(21);
    for (let i = 0; i < 9; i++) {
      const r = 0.24 + rf() * 0.16;
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: fabCols[i % 6], roughness: 0.95, flatShading: true }));
      blob.position.set((rf() - 0.5) * 0.8, 0.52 + rf() * 0.28, (rf() - 0.5) * 0.5);
      blob.scale.y = 0.72; blob.rotation.set(rf() * 3, rf() * 3, rf() * 3);
      mound.add(blob); moundBlobs.push(blob);
    }
    // drop lumps (from bin flap into cart)
    const lumps = W.drops.map((_, i) => {
      const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: fabCols[(i + 1) % 6], roughness: 0.95, flatShading: true }));
      l.visible = false; scene.add(l); return l;
    });
    const workLight = new THREE.PointLight(0xfff0dc, 28, 15, 1.7); workLight.position.set(6.6, 5.0, -6.8); scene.add(workLight);
    // resting pile holder (mound reparents here once tipped into the bed)
    const moundHolder = new THREE.Group(); scene.add(moundHolder);
    moundHolder.position.set(6.9, floorY + 0.18, -3.9);
    moundHolder.scale.set(1.25, 0.7, 1.15);
    // camera keys — swing left to watch the tailgate/bin gap
    const CK = [
      { t: 0, p: [-8.6, 7.6, -2.5], l: [15.4, 1.4, -4.6] },
      { t: 2.6, p: [-4.2, 3.8, -1.6], l: [8.0, 1.8, -4.6] },
      { t: 4.1, p: [-1.9, 2.7, -3.1], l: [7.0, 2.0, -5.8] },
      { t: 6, p: [-0.9, 2.6, -3.5], l: [7.0, 2.2, -5.7] },
    ];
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
      streetLights.forEach((l) => { l.intensity = l === binLight ? lerp(16, 28, night) : lerp(26, 44, night); });
      const ps = pose(tt);
      root.position.set(ps.x, 0, ps.z); root.rotation.y = ps.yaw;
      const moving = ps.phase === 'fwd' || ps.phase === 'rev';
      body.position.y = moving ? 0.018 * Math.sin(tt * 11) : 0;
      let pitch = 0;
      if (tt > 0.9 && tt < 1.35) pitch = -0.02 * Math.sin(Math.PI * seg(tt, 0.9, 1.35));
      if (tt > 2.5 && tt < 2.95) pitch = 0.018 * Math.sin(Math.PI * seg(tt, 2.5, 2.95));
      body.rotation.z = pitch;
      const dist = DIST(tt);
      const spinQ = new THREE.Quaternion();
      wheels.forEach((w) => { spinQ.setFromAxisAngle(w.axisVec, -w.sign * dist / wheelR); w.o.quaternion.copy(w.baseQ).multiply(spinQ); });
      // lights
      const braking = (tt > 0.9 && tt < 1.35) || (tt > 2.5 && tt < 3.1);
      tailMats.forEach((m) => { m.emissiveIntensity = 0.3 + (braking ? 2.6 : ps.phase === 'rev' ? 1.2 : 0); });
      lampMats.forEach((m) => { m.emissiveIntensity = heads ? 2.4 : 0; });
      beams.visible = heads;
      const rev = ps.phase === 'rev' ? 1 : 0;
      revSprites.forEach((m) => { m.opacity = rev * (0.65 + 0.1 * Math.sin(tt * 20)); });
      const blink = Math.max(0, Math.sin(tt * 7.5));
      beacon.material.opacity = 0.25 + 0.75 * blink * blink;
      beaconLight.intensity = 6 * blink * blink;
      // rear door + ramp (deploys toward the bins once parked)
      const dOpen = seg(tt, W.door[0], W.door[1]) - seg(tt, W.doorClose[0], W.doorClose[1]);
      doorG.scale.y = Math.max(0.02, 1 - dOpen * 0.92);
      const rOut = seg(tt, W.rampOut[0], W.rampOut[1]) - seg(tt, W.rampIn[0], W.rampIn[1]);
      const rTilt = seg(tt, W.rampTilt[0], W.rampTilt[1]) - seg(tt, W.rampIn[0] - 0.12, W.rampIn[0] + 0.18);
      const rampAng = Math.asin(Math.min(1, (floorY - 0.14) / RAMP_LEN));
      rampPlate.position.x = lerp(RAMP_LEN / 2 + 0.25, -RAMP_LEN / 2 + 0.02, clamp01(rOut));
      rampG.rotation.z = rampAng * clamp01(rTilt);
      // bin flap + drops
      const fOpen = seg(tt, W.flap[0], W.flap[1]) - seg(tt, 4.0, 4.4);
      if (flap3) flap3.rotation.x = flap3Base - 0.85 * fOpen;
      const flapMouth = new THREE.Vector3(CART_X0, 1.95, -6.75);
      W.drops.forEach(([d0, d1], i) => {
        const l = lumps[i];
        const u = (tt - d0) / (d1 - d0);
        if (u <= 0 || tt > W.roll[0]) { l.visible = false; return; }
        l.visible = true;
        const fall = Math.min(1, u) * Math.min(1, u);
        l.position.set(flapMouth.x + (i - 1) * 0.08, lerp(flapMouth.y, 0.85, fall), lerp(flapMouth.z, CART_Z, Math.min(1, u) * 0.9));
        const sq = u > 0.92 ? 1 - (u - 0.92) * 3 : 1;
        l.scale.set(1 / sq, sq, 1 / sq);
      });
      // cart: roll to the ramp → climb into the bed (fabric rides along)
      const roll = seg(tt, W.roll[0], W.roll[1]);
      const climb = seg(tt, W.climb[0], W.climb[1]);
      const rearWZ = B1[1] - 4.4; // world z of the truck rear face
      const hingeZ = rearWZ + 0.1, tipZ = rearWZ - RAMP_LEN * Math.cos(rampAng) - 0.05;
      const rampBaseZ = tipZ - 0.3;
      let cpx, cpy, cpz, cRx = 0, cRy = 0;
      if (climb > 0) {
        cpx = CART_X1;
        cpz = lerp(rampBaseZ, rearWZ + 1.35, climb);
        const onRamp = clamp01((cpz - tipZ) / (hingeZ - tipZ));
        cpy = 0.02 + (floorY - 0.12) * onRamp;
        if (cpz > hingeZ) cpy = floorY - 0.1 + 0.12;
        cRx = -rampAng * Math.sin(Math.PI * Math.min(1, Math.max(0, (cpz - tipZ) / (hingeZ - tipZ)) )) * (cpz < hingeZ ? 1 : 0);
        cRy = Math.PI / 2;
      } else {
        cpx = lerp(CART_X0, CART_X1, roll);
        cpz = lerp(CART_Z, rampBaseZ, roll);
        cpy = 0.02;
        cRy = (Math.PI / 2) * seg(roll, 0.55, 1);
      }
      cart.position.set(cpx, cpy, cpz);
      cart.rotation.set(cRx, cRy, 0);
      if (mound.parent !== cart) { cart.add(mound); }
      mound.position.set(0, 0, 0); mound.rotation.set(0, 0, 0);
      mound.visible = true;
      // cart arrives empty; blobs appear as the bin dispenses
      const dropsDone = seg(tt, W.drops[0][0], W.drops[0][1]) + seg(tt, W.drops[1][0], W.drops[1][1]) + seg(tt, W.drops[2][0], W.drops[2][1]);
      moundBlobs.forEach((b, i) => { b.visible = dropsDone * 3 >= i + 1; });
      const grow = 1 + 0.06 * dropsDone;
      mound.scale.set(grow, grow, grow);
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
  window.__tfBuilders['loading'] = { D: 6, build: buildWorld };
})();
