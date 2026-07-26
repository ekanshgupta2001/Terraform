(function () {
  const D6 = 6; // choreography design length (s)

  // deterministic rng
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
  const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;

  // ── stars (static, deterministic) ─────────────────────────────
  const STARS = (() => { const r = mulberry32(7); const out = []; for (let i = 0; i < 70; i++) out.push({ x: r() * 100, y: r() * 34, s: r() < 0.8 ? 1.5 : 2.5, o: 0.25 + r() * 0.6 }); return out; })();

  // ── truck motion profile (design-time seconds) ────────────────
  const T1 = 2.6, T2 = 3.95, X_STOP = 6.9, DECEL = 4.6;
  const V = 3 * DECEL / (T2 - T1);
  function truckX(tt) {
    if (tt <= T1) return X_STOP - DECEL - V * (T1 - tt);
    if (tt >= T2) return X_STOP;
    return X_STOP - DECEL * (1 - easeOutCubic((tt - T1) / (T2 - T1)));
  }
  function speedFac(tt) { if (tt <= T1) return 1; if (tt >= T2) return 0; return Math.pow(1 - (tt - T1) / (T2 - T1), 2); }

  // ── world construction ────────────────────────────────────────
  function facadeTexture(THREE, rnd, wM, hM, litProb, tone, winTone) {
    const px = 26; const w = Math.max(48, Math.round(wM * px)), h = Math.max(48, Math.round(hM * px));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    const cols = Math.max(2, Math.round(wM / 1.9)), rows = Math.max(2, Math.round(hM / 2.3));
    const mx = w * 0.09, my = h * 0.07, cw = (w - 2 * mx) / cols, ch = (h - 2 * my) / rows;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const x = mx + col * cw + cw * 0.22, y = my + r * ch + ch * 0.2, ww = cw * 0.56, wh = ch * 0.6;
      if (rnd() < litProb) { const warm = rnd() < 0.82; g.fillStyle = warm ? `rgba(255,${185 + Math.floor(rnd() * 40)},110,${0.75 + rnd() * 0.25})` : 'rgba(190,215,255,0.8)'; }
      else g.fillStyle = winTone;
      g.fillRect(x, y, ww, wh);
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
    const mix = (a, b, u) => '#' + [0, 1, 2].map((i) => Math.round(lerp(parseInt(a.substr(1 + i * 2, 2), 16), parseInt(b.substr(1 + i * 2, 2), 16), u)).toString(16).padStart(2, '0')).join('');
    const day = ['#41598f', '#54699f', '#7b81ab', '#a97e6e', '#d08a5c', '#eda36e', '#ffc088'];
    const dusk = ['#0a1130', '#182550', '#2f3a6e', '#6f4d60', '#b06a50', '#e0935a', '#f7b070'];
    const stops = [0, 0.18, 0.30, 0.40, 0.50, 0.62, 1];
    const gr = g.createLinearGradient(0, 0, 0, 288);
    stops.forEach((s, i) => gr.addColorStop(s, mix(day[i], dusk[i], night)));
    g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
    STARS.forEach((s) => { g.fillStyle = `rgba(223,232,255,${s.o * (0.1 + night * 0.9)})`; g.fillRect(s.x * 5.12, s.y * 2.88 * 0.9, s.s * 0.7, s.s * 0.7); });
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
    const s = target / size[dim]; obj.scale.setScalar(s); obj.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(obj); const c = b2.getCenter(new THREE.Vector3());
    obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
    obj.updateMatrixWorld(true);
    return s;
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

    // lights
    const hemi = new THREE.HemisphereLight(0x4a5f9e, 0x141828, 0.8); scene.add(hemi);
    const moon = new THREE.DirectionalLight(0x8fa3e0, 0.5); moon.position.set(-14, 26, -10); scene.add(moon);
    const rim = new THREE.DirectionalLight(0xff9a5a, 0.32); rim.position.set(-40, 6, 8); scene.add(rim);
    const fill = new THREE.DirectionalLight(0x8a97c4, 0.3); fill.position.set(8, 10, 24); scene.add(fill);

    // ground + road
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

    // buildings — two parallax rows
    function buildingRow(z, x0, x1, hMin, hMax, litProb, tone, winTone, sideTone) {
      let x = x0;
      while (x < x1) {
        const w = 6 + rnd() * 7, h = hMin + rnd() * (hMax - hMin), d = 6;
        const tex = facadeTexture(THREE, rnd, w, h, litProb, tone, winTone);
        const side = new THREE.MeshBasicMaterial({ color: sideTone });
        const front = new THREE.MeshBasicMaterial({ map: tex });
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, side]);
        m.position.set(x + w / 2, h / 2, z); scene.add(m);
        x += w + 0.6 + rnd() * 3.4;
      }
    }
    buildingRow(-17, -110, 55, 5, 8.5, 0.34, '#1a2240', '#0e1428', 0x131931);
    buildingRow(-28, -115, 60, 8, 13, 0.26, '#131a30', '#0b1022', 0x0e1426);

    // streetlights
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
      return g;
    }
    for (let i = 0; i < 9; i++) { const x = -74 + i * 12; lamppost(x, -7.3, 1); if (x >= -12 && x <= 12) { const pl = new THREE.PointLight(0xffc182, 30, 14, 1.9); pl.position.set(x, 5.4, -5.6); scene.add(pl); streetLights.push(pl); } }
    for (let i = 0; i < 5; i++) lamppost(-58 + i * 24, 0.9, -1);
    const binLight = new THREE.PointLight(0xffc99a, 22, 11, 1.9); binLight.position.set(7, 4.6, -6.4); scene.add(binLight); streetLights.push(binLight);

    // collection bins on the far sidewalk
    {
      const binProto = new THREE.Group(); binProto.add(binSrc);
      fitAndGround(THREE, binSrc, 2.55, 'y');
      const flap = binSrc.getObjectByName('CollectionBin_Flap');
      if (flap) {
        const fb = new THREE.Box3().setFromObject(flap).getCenter(new THREE.Vector3());
        const bb = new THREE.Box3().setFromObject(binSrc).getCenter(new THREE.Vector3());
        binProto.rotation.y = -Math.atan2(fb.x - bb.x, fb.z - bb.z); // face the road (+z)
      }
      [[4.2, -0.05], [6.9, 0.04], [9.6, -0.02]].forEach(([x, dr], i) => {
        const b = binProto.clone(true); b.rotation.y += dr; b.position.set(x, 0.22, -7.35); scene.add(b);
      });
    }

    // foreground + scattered trees
    {
      fitAndGround(THREE, treeSrc, 8.4, 'y');
      const rt = mulberry32(9);
      for (let i = 0; i < 7; i++) {
        const t = treeSrc.clone(true);
        const s = 0.78 + rt() * 0.42; t.scale.multiplyScalar(s);
        t.rotation.y = rt() * Math.PI * 2;
        let x = -72 + i * 15 + rt() * 4;
        if (x > -9 && x < 14) x = x < 2 ? -10.5 : 15.5; // keep truck stop + bins clear
        t.position.set(x, 0.2, 2.5);
        scene.add(t);
      }
      for (let i = 0; i < 3; i++) { const t = treeSrc.clone(true); t.scale.multiplyScalar(0.6 + i * 0.08); t.rotation.y = i * 2.1; t.position.set(-40 + i * 26, 0.2, -10.6); scene.add(t); }
    }

    // ── truck ─────────────────────────────────────────────────
    const root = new THREE.Group(); scene.add(root); root.position.z = -2.5;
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
    // spinning wheels — axle = the local axis that maps to the truck's lateral (world z)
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
    // tail + head lamp emissives
    const tailMats = [], lampMats = [];
    truckSrc.traverse((o) => {
      if (!o.isMesh) return;
      if (/_Tail_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff2213); o.material.emissiveIntensity = 0.25; tailMats.push(o.material); }
      if (/_Lamp_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffd9a0); o.material.emissiveIntensity = 0; lampMats.push(o.material); }
    });
    // headlight beams + pool + spot
    const orientBox = new THREE.Box3().setFromObject(orient);
    const frontX = orientBox.max.x;
    // closed rear roll-up slat door (matches the other clips), framed into the box
    {
      const rearX2 = orientBox.min.x;
      const cargoM = truckSrc.getObjectByName('CollectionTruck_CargoBox');
      const cBB = new THREE.Box3().setFromObject(cargoM || orient);
      const faceX = Math.min(rearX2 + 0.35, cBB.min.x);
      const bBot = cBB.min.y + 0.03;
      const oW = 2.1, oH = 1.75;
      const dG = new THREE.Group(); dG.position.set(faceX + 0.012, bBot + oH, 0); body.add(dG);
      const sm1 = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: 0.5, metalness: 0.6 });
      const sm2 = new THREE.MeshStandardMaterial({ color: 0x6e7382, roughness: 0.5, metalness: 0.6 });
      for (let i = 0; i < 8; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, oH / 8 - 0.015, oW), i % 2 ? sm1 : sm2);
        slat.position.y = -oH / 16 - i * (oH / 8); dG.add(slat);
      }
      const trim = new THREE.MeshStandardMaterial({ color: 0x1a1e2e, roughness: 0.6, metalness: 0.4 });
      [-1, 1].forEach((s) => { const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.09, oH + 0.14, 0.09), trim); jamb.position.set(faceX - 0.015, bBot + oH / 2, s * (oW / 2 + 0.05)); body.add(jamb); });
      const header = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, oW + 0.28), trim); header.position.set(faceX - 0.015, bBot + oH + 0.06, 0); body.add(header);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, oW + 0.28), trim); sill.position.set(faceX - 0.015, bBot - 0.02, 0); body.add(sill);
    }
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
    const hPool = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: 0xffc078, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    hPool.rotation.x = -Math.PI / 2; hPool.scale.set(1.8, 1, 1); hPool.position.set(frontX + 4.2, 0.035, 0); root.add(hPool);
    const spot = new THREE.SpotLight(0xffd2a0, 90, 20, 0.5, 0.6, 1.6);
    spot.position.set(frontX, 1.1, 0); spot.target.position.set(frontX + 12, 0, 0);
    root.add(spot); root.add(spot.target);
    const truckGlow = new THREE.PointLight(0xbfc9ef, 12, 16, 1.7); truckGlow.position.set(0, 6.2, 3.5); root.add(truckGlow);

    const x0 = truckX(0);
    let lastNight = -1, skyTex = null;
    function update(tt, tw) {
      const night = tw.nightDepth == null ? 0.45 : +tw.nightDepth;
      if (Math.abs(night - lastNight) > 0.001) {
        if (skyTex) skyTex.dispose();
        skyTex = skyTexture(THREE, night); scene.background = skyTex; lastNight = night;
        scene.fog.color.set(new THREE.Color(0x4a5a88).lerp(new THREE.Color(0x222b4c), night));
      }
      const heads = tw.headlights !== false;
      hemi.intensity = lerp(3.0, 0.85, night); moon.intensity = lerp(0.9, 0.42, night);
      rim.intensity = lerp(0.7, 0.15, night); fill.intensity = lerp(1.1, 0.4, night);
      renderer.toneMappingExposure = lerp(1.6, 1.12, night);
      streetLights.forEach((l) => { l.intensity = l === binLight ? lerp(16, 28, night) : lerp(26, 44, night); });
      const tx = truckX(tt);
      root.position.x = tx;
      const sf = speedFac(tt);
      const bob = sf * 0.022 * Math.sin(tt * 12.5);
      body.position.y = bob;
      // braking nose-dip + settle rebound
      let pitch = 0;
      if (tt > T1 && tt <= T2) pitch = -0.024 * Math.sin(Math.PI * clamp01((tt - T1) / (T2 - T1)));
      else if (tt > T2) { const dt = tt - T2; pitch = 0.02 * Math.exp(-3.4 * dt) * Math.sin(9 * dt); }
      body.rotation.z = pitch + sf * 0.004 * Math.sin(tt * 9.3 + 1);
      const dist = tx - x0;
      const spinQ = new THREE.Quaternion();
      wheels.forEach((w) => { spinQ.setFromAxisAngle(w.axisVec, -w.sign * dist / wheelR); w.o.quaternion.copy(w.baseQ).multiply(spinQ); });
      // lights
      const brake = tt > T1 ? smooth((tt - T1) / 0.5) : 0;
      tailMats.forEach((m) => { m.emissiveIntensity = 0.3 + brake * 2.6; });
      lampMats.forEach((m) => { m.emissiveIntensity = heads ? 2.4 : 0; });
      beams.visible = heads; hPool.visible = heads; spot.visible = heads;
      spot.intensity = heads ? lerp(60, 100, night) : 0;
      // camera — side tracking, then crane up & over to behind the truck
      const push = smooth(tt / D6);
      const lead = 2.0 + 0.7 * smooth((tt - 2.4) / 1.7);
      const wob = 0.06 * (1 - clamp01((tt - 3.1) / 1.1));
      const cx = tx + lead + wob * 0.8 * Math.sin(tt * 1.35 + 2);
      const cy = lerp(2.85, 2.5, push) + wob * Math.sin(tt * 1.8);
      const pz = lerp(15.2, 12.8, push);
      const u = smooth((tt - 4.3) / 1.6);
      const arc = Math.sin(Math.PI * u) * 2.4;
      camera.position.set(lerp(cx, X_STOP - 15.5, u), lerp(cy, 7.6, u) + arc, lerp(pz, -2.5, u));
      camera.lookAt(lerp(cx - 0.4, X_STOP + 8.5, u), lerp(1.95, 1.4, u), lerp(-4.6, -4.6, u));
      renderer.render(scene, camera);
    }
    function dispose() { renderer.dispose(); }
    return { update, dispose, canvas: renderer.domElement, resize(w, h) { if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  }
  window.__tfBuilders = window.__tfBuilders || {};
  window.__tfBuilders['drive'] = { D: 6, build: buildWorld };
})();
