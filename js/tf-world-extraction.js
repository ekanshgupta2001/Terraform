(function () {
  const D = 24.5;
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => smooth((t - a) / (b - a));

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
  function labelTexture(THREE, text) {
    const c = document.createElement('canvas'); c.width = 760; c.height = 110; const g = c.getContext('2d');
    g.clearRect(0, 0, 760, 110);
    g.font = '600 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(43,46,54,0.92)'; g.fillText(text, 380, 50);
    g.fillStyle = 'rgba(43,46,54,0.55)'; g.fillRect(380 - g.measureText(text).width / 2, 92, g.measureText(text).width, 4);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  async function buildWorld() {
    await window.__tf3Ready;
    const THREE = window.__TF3.THREE;
    const [convSrc, openSrc, washSrc, pressSrc, refSrc, rampSrc, fabricSrc, celluSrc] = await Promise.all([
      loadGLB('assets/conveyor.glb'), loadGLB('assets/opener.glb'), loadGLB('assets/washer.glb'), loadGLB('assets/dryer.glb'), loadGLB('assets/refiner.glb'), loadGLB('assets/conveyor-ramp-up-end.glb'), loadGLB('assets/fabric-stages.glb'), loadGLB('assets/cellulose.glb')
    ]);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd4d7dd);
    scene.fog = new THREE.Fog(0xd4d7dd, 34, 95);
    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 240);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setSize(1280, 720, false); renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa0ab, 1.0); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 0.85); key.position.set(8, 14, 12); scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.35); rim.position.set(0, 9, -14); scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.28); fill.position.set(-12, 6, 8); scene.add(fill);
    // ── factory shell ─────────────────────────────────────────
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 70), new THREE.MeshStandardMaterial({ color: 0xd8dbe0, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(4, -0.02, 4); scene.add(floor);
    const laneMat = new THREE.MeshBasicMaterial({ color: 0x3a3e46 });
    [-3.0, 3.0].forEach((z) => { const s = new THREE.Mesh(new THREE.BoxGeometry(120, 0.015, 0.12), laneMat); s.position.set(4, 0.008, z); scene.add(s); });
    const hazard = new THREE.Mesh(new THREE.BoxGeometry(120, 0.015, 0.3), new THREE.MeshBasicMaterial({ color: 0xd9b64e }));
    hazard.position.set(4, 0.006, 3.6); scene.add(hazard);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(150, 9, 0.5), new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 1 }));
    wall.position.set(4, 4.5, -8.5); scene.add(wall);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xf6f8fb });
    const mullMat = new THREE.MeshStandardMaterial({ color: 0xb9bdc6, roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const x = -34 + i * 7.4;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6), winMat); win.position.set(x, 4.6, -8.24); scene.add(win);
      const mv = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.06), mullMat); mv.position.set(x, 4.6, -8.22); scene.add(mv);
      const mh = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.1, 0.06), mullMat); mh.position.set(x, 4.6, -8.22); scene.add(mh);
    }
    const colMat = new THREE.MeshStandardMaterial({ color: 0xc6c9d0, roughness: 0.9 });
    for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9, 0.55), colMat); c.position.set(-30 + i * 12, 4.5, -8.0); scene.add(c); }
    const fixMat = new THREE.MeshStandardMaterial({ color: 0x9ba0aa, roughness: 0.7 });
    const fixGlow = new THREE.MeshBasicMaterial({ color: 0xfdfefe });
    for (let x = -18; x <= 42; x += 7.5) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.6), fixMat); f.position.set(x, 6.3, 0); scene.add(f);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), fixGlow); p.rotation.x = Math.PI / 2; p.position.set(x, 6.22, 0); scene.add(p);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 6), fixMat); rod.position.set(x, 7.5, 0); scene.add(rod);
    }
    // ── helpers ───────────────────────────────────────────────
    function nodeCenter(root, name) { const o = root.getObjectByName(name); if (!o) return null; return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); }
    function setupMachine(src, fitVal, inName, outName, x, alignLong) {
      const g = new THREE.Group(); g.add(src);
      g.updateMatrixWorld(true);
      if (alignLong) {
        const s = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
        if (s.z > s.x) g.rotation.y = Math.PI / 2;
        g.updateMatrixWorld(true);
        const a1 = nodeCenter(g, inName), b1 = nodeCenter(g, outName);
        if (a1 && b1 && a1.x > b1.x) g.rotation.y += Math.PI;
      } else {
        const a = nodeCenter(src, inName), b = nodeCenter(src, outName);
        if (a && b) g.rotation.y = Math.atan2(b.z - a.z, b.x - a.x);
      }
      fitAndGround(THREE, g, fitVal, 'y');
      g.position.x += x; g.updateMatrixWorld(true);
      scene.add(g); return g;
    }
    function portOf(root, name, mode, fb) {
      root.updateMatrixWorld(true);
      const o = root.getObjectByName(name); if (!o) return fb;
      const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3());
      if (mode === 'top') return [c.x, b.max.y, c.z];
      if (mode === 'bot') return [c.x, b.min.y, c.z];
      if (mode === 'xmax') return [b.max.x, c.y, c.z];
      if (mode === 'xmin') return [b.min.x, c.y, c.z];
      return [c.x, c.y, c.z];
    }
    function firstMesh(root, name) { const o = root.getObjectByName(name); if (!o) return null; if (o.isMesh) return o; let m = null; o.traverse((k) => { if (!m && k.isMesh) m = k; }); return m; }
    function spinner(root, name, mode) {
      const m = firstMesh(root, name); if (!m) return null;
      m.geometry.computeBoundingBox();
      const d = m.geometry.boundingBox.getSize(new THREE.Vector3());
      const arr = [['x', d.x], ['y', d.y], ['z', d.z]].sort((p, q) => p[1] - q[1]);
      const ax = mode === 'max' ? arr[2][0] : arr[0][0];
      return { m, v: new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), baseQ: m.quaternion.clone() };
    }
    const spinQ = new THREE.Quaternion();
    function setSpin(sp, ang) { if (!sp) return; spinQ.setFromAxisAngle(sp.v, ang); sp.m.quaternion.copy(sp.baseQ).multiply(spinQ); }
    function screenMat(root, name) { const m = firstMesh(root, name); if (!m) return null; m.material = m.material.clone(); m.material.emissive = new THREE.Color(0x8fe0a4); m.material.emissiveIntensity = 0.15; return m.material; }
    // ── conveyors ─────────────────────────────────────────────
    const convProto = new THREE.Group(); convProto.add(convSrc);
    {
      convSrc.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(convSrc); const s = b.getSize(new THREE.Vector3());
      if (s.z > s.x) convProto.rotation.y = Math.PI / 2;
    }
    fitAndGround(THREE, convProto, 6.6, 'x');
    const sortConv = convProto; sortConv.position.x += -16.4; sortConv.updateMatrixWorld(true); scene.add(sortConv);
    const SORT_Y = new THREE.Box3().setFromObject(firstMesh(sortConv, 'Conveyor_Belt') || sortConv).max.y;
    // ramp transfer conveyor (ConveyorRampUpEnd CAD): flat run, kicked-up discharge end
    // native: spans x -2.09..2.09, flat belt top 0.45, kick starts x 0.33, tip top 0.85
    const rampProto = new THREE.Group(); rampProto.add(rampSrc);
    function rampConveyor(tipX, s) {
      const c = rampProto.clone(true);
      c.scale.setScalar(s);
      c.position.x = tipX - 2.07 * s;
      c.updateMatrixWorld(true); scene.add(c);
      return { lowX: tipX - 2.07 * s - 2.09 * s, flatY: 0.45 * s, kickX: tipX - 2.07 * s + 0.33 * s, tipX, tipY: 0.85 * s };
    }
    // ── machines ──────────────────────────────────────────────
    const opener = setupMachine(openSrc, 2.4, 'Opener_InletDuct', 'Opener_OutletDuct', -7);
    const washer1 = setupMachine(washSrc, 2.2, 'Washer_InletDuct', 'Washer_Outlet', 1.5);
    const press1 = setupMachine(pressSrc, 1.9, 'Dryer_Mouth_In', 'Dryer_Mouth_Out', 10, true);
    const refiner = setupMachine(refSrc, 2.2, 'Refiner_FeedPipe_V', 'Refiner_OutletDuct', 35.5);
    const washer2 = washer1.clone(true); washer2.position.x += 17; washer2.updateMatrixWorld(true); scene.add(washer2);
    const press2 = press1.clone(true); press2.position.x += 17; press2.updateMatrixWorld(true); scene.add(press2);
    // center each machine's flow ports on the z=0 line
    [[washer1, 'Washer_InletDuct'], [washer2, 'Washer_InletDuct'], [press1, 'Dryer_Mouth_In'], [press2, 'Dryer_Mouth_In'], [opener, 'Opener_HopperMouth']].forEach(([m, n]) => {
      const p = portOf(m, n, 'c', null); if (p) { m.position.z -= p[2]; m.updateMatrixWorld(true); }
    });
    // space the line so each transfer matches its conveyor CAD's natural length
    const RS = { h1: 1.4, dIn: 1.4, dOut: 1.4, ref: 1.4 }; // ONE uniform ramp size everywhere; only spacing varies
    {
      const pxOf = (m, n, mode) => portOf(m, n, mode, [m.position.x, 1, 0])[0];
      const move = (m, dx) => { m.position.x += dx; m.updateMatrixWorld(true); };
      const RAMP = (sv) => 4.16 * sv; // ConveyorRampUpEnd world length at scale sv
      move(washer1, (pxOf(opener, 'Opener_OutletDuct', 'xmax') + 0.1 + RAMP(RS.h1) + 0.45) - pxOf(washer1, 'Washer_InletDuct', 'c'));
      move(press1, (pxOf(washer1, 'Washer_Outlet', 'xmax') + 0.1 + 6.6 * 0.55 + 0.3) - pxOf(press1, 'Dryer_Mouth_In', 'c'));
      move(washer2, (pxOf(press1, 'Dryer_Mouth_Out', 'xmax') + 0.1 + RAMP(RS.dOut) + 0.45) - pxOf(washer2, 'Washer_InletDuct', 'c'));
      move(press2, (pxOf(washer2, 'Washer_Outlet', 'xmax') + 0.1 + 6.6 * 0.55 + 0.3) - pxOf(press2, 'Dryer_Mouth_In', 'c'));
      move(refiner, (pxOf(press2, 'Dryer_Mouth_Out', 'xmax') + 0.1 + RAMP(RS.ref) + 0.45) - pxOf(refiner, 'Refiner_FeedPipe_V', 'c'));
    }
    const refDelta = refiner.position.x - 35.5; // testing cluster + late camera follow the refiner
    // ports
    const opHop = portOf(opener, 'Opener_HopperMouth', 'top', [-7.6, 2.4, 0]);
    const opOut = portOf(opener, 'Opener_OutletDuct', 'xmax', [-5.8, 1.2, 0]);
    const w1In = portOf(washer1, 'Washer_InletDuct', 'c', [-2.1, 1.7, 0]);
    const w1Out = portOf(washer1, 'Washer_Outlet', 'xmax', [0.2, 0.7, 0]);
    const w1Top = portOf(washer1, 'Washer_Rim', 'top', [-1, 2.3, 0]);
    const w2In = portOf(washer2, 'Washer_InletDuct', 'c', [9.5, 1.7, 0]);
    const w2Out = portOf(washer2, 'Washer_Outlet', 'xmax', [11.8, 0.7, 0]);
    const w2Top = portOf(washer2, 'Washer_Rim', 'top', [10.6, 2.3, 0]);
    const p1Hop = portOf(press1, 'Dryer_Mouth_In', 'c', [4.1, 1.6, 0]);
    const p1Out = portOf(press1, 'Dryer_Mouth_Out', 'xmax', [6.3, 1.4, 0]);
    const p1Drip = portOf(press1, 'Dryer_StackCap_1', 'top', [4.8, 3.4, 0]);
    const p2Hop = portOf(press2, 'Dryer_Mouth_In', 'c', [15.5, 1.6, 0]);
    const p2Out = portOf(press2, 'Dryer_Mouth_Out', 'xmax', [17.7, 1.4, 0]);
    const p2Drip = portOf(press2, 'Dryer_StackCap_1', 'top', [15.9, 3.4, 0]);
    const refIn = portOf(refiner, 'Refiner_FeedPipe_V', 'top', [21.2, 2.6, 0]);
    const refOut = portOf(refiner, 'Refiner_OutletDuct', 'xmax', [23.4, 1.3, 0]);
    // ── transfer paths: drop from outlet onto ramp conveyor → ride → kicked end pours into inlet ──
    function gapPath(O, I, s) {
      const r = rampConveyor(I[0] - 0.45, s);
      return { O, A: [Math.max(r.lowX + 0.4, O[0] + 0.55), r.flatY, 0], flatY: r.flatY, kickX: r.kickX, tipX: r.tipX, tipY: r.tipY, I };
    }
    const FS = 0.55; // one uniform flat-conveyor size for the dryer in-feeds
    function flatPath(O, I) {
      const wrap = new THREE.Group();
      const cc = convProto.clone(true); cc.position.x -= -16.4; wrap.add(cc);
      wrap.scale.setScalar(FS);
      const tail = O[0] + 0.1, tipX = tail + 6.6 * FS;
      wrap.position.x = (tail + tipX) / 2;
      wrap.updateMatrixWorld(true); scene.add(wrap);
      const flatY = SORT_Y * FS;
      return { O, A: [tail + 0.45, flatY, 0], flatY, kickX: tipX - 0.001, tipX, tipY: flatY, I };
    }
    const C1 = rampConveyor(opHop[0] - 0.4, 1.15); C1.I = opHop;
    const G2 = gapPath(opOut, w1In, RS.h1);
    const G3 = flatPath(w1Out, p1Hop);
    const G4 = gapPath(p1Out, w2In, RS.dOut);
    const G5 = flatPath(w2Out, p2Hop);
    const G6 = gapPath(p2Out, refIn, RS.ref);
    // spinners / screens / water nodes
    const drumSp = spinner(opener, 'Opener_Drum', 'min');
    const shaft1 = spinner(washer1, 'Washer_Shaft', 'max'), valve1 = spinner(washer1, 'Washer_ValveWheel', 'min');
    const shaft2 = spinner(washer2, 'Washer_Shaft', 'max'), valve2 = spinner(washer2, 'Washer_ValveWheel', 'min');
    const hubF = spinner(refiner, 'Refiner_Hub_F', 'min'), hubR = spinner(refiner, 'Refiner_Hub_R', 'min');
    const scrConv = screenMat(sortConv, 'Conveyor_Screen'), scrOp = screenMat(opener, 'Opener_Screen');
    const scrW1 = screenMat(washer1, 'Washer_Screen'), scrW2 = screenMat(washer2, 'Washer_Screen');
    const scrP1 = screenMat(press1, 'Dryer_Screen'), scrP2 = screenMat(press2, 'Dryer_Screen');
    function heatMats(root) { const out = []; ['Dryer_Heat_In', 'Dryer_Heat_Out'].forEach((n) => { const m = firstMesh(root, n); if (m) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xff7a2a); m.material.emissiveIntensity = 0.1; out.push(m.material); } }); return out; }
    const heat1 = heatMats(press1), heat2 = heatMats(press2);
    const scrRef = screenMat(refiner, 'Refiner_Screen');
    const water1 = washer1.getObjectByName('Washer_Water'), water2 = washer2.getObjectByName('Washer_Water');
    const w1WaterY = water1 ? water1.position.y : 0, w2WaterY = water2 ? water2.position.y : 0;
    const tray1 = null, tray2 = null;
    const t1Y = tray1 ? tray1.position.y : 0, t2Y = tray2 ? tray2.position.y : 0;
    if (tray1) tray1.visible = false; if (tray2) tray2.visible = false;
    const opBaseY = opener.position.y, p1BaseY = press1.position.y, p2BaseY = press2.position.y, refBaseY = refiner.position.y;
    // ── inspection gate + pusher + reject crate ───────────────
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.6, metalness: 0.3 });
    const GX = -14.6;
    [-1.15, 1.15].forEach((z) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), gateMat); p.position.set(GX, 1.1, z); scene.add(p); });
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.44), gateMat); cross.position.set(GX, 2.2, 0); scene.add(cross);
    const scanMat = new THREE.MeshBasicMaterial({ color: 0x8fe0a4, transparent: true, opacity: 0 });
    const scanBar = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 2.0), scanMat);
    scanBar.rotation.y = Math.PI / 2; scanBar.position.set(GX, 1.15, 0); scanBar.scale.z = 1; scene.add(scanBar);
    const pusher = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.7), gateMat); pusher.position.set(GX, SORT_Y + 0.22, -1.35); scene.add(pusher);
    function crate(x, z, w, d) {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: 0xcfd3d9, roughness: 0.9 });
      const rimM = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.7 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), m); base.position.y = 0.05; g.add(base);
      [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, 1], [w / 2, 0, d, 1]].forEach(([px, pz, len, r]) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(r ? 0.05 : len, 0.55, r ? len : 0.05), m); s.position.set(px, 0.32, pz); g.add(s);
        const rr = new THREE.Mesh(new THREE.BoxGeometry(r ? 0.07 : len + 0.02, 0.06, r ? len + 0.02 : 0.07), rimM); rr.position.set(px, 0.6, pz); g.add(rr);
      });
      g.position.set(x, 0, z); scene.add(g); return g;
    }
    crate(GX, 2.3, 1.4, 1.1);
    crate(37.9 + refDelta, 0, 1.6, 1.3); // pulp tote at refiner outlet
    const trimTray = crate(-5.9, 1.5, 1.0, 0.8); trimTray.scale.set(0.8, 0.6, 0.8);
    // ── test bench ────────────────────────────────────────────
    const bench = new THREE.Group(); scene.add(bench); bench.position.set(40.5 + refDelta, 0, 0);
    {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.0), new THREE.MeshStandardMaterial({ color: 0xe8eaee, roughness: 0.8 })); top.position.y = 1.0; bench.add(top);
      const legM = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.7 });
      [[-0.8, -0.4], [0.8, -0.4], [-0.8, 0.4], [0.8, 0.4]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), legM); l.position.set(x, 0.5, z); bench.add(l); });
    }
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 14), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.1, transparent: true, opacity: 0.35 }));
    jar.position.set(-0.35, 1.2, 0.15); bench.add(jar);
    const jarPulp = new THREE.Group(); jarPulp.position.set(-0.35, 1.06, 0.15); jarPulp.visible = false; bench.add(jarPulp);
    const monCanvas = document.createElement('canvas'); monCanvas.width = 200; monCanvas.height = 140;
    const monTex = new THREE.CanvasTexture(monCanvas); monTex.colorSpace = THREE.SRGBColorSpace;
    let monLast = -1;
    function drawMonitor(u) {
      const g = monCanvas.getContext('2d');
      g.fillStyle = '#10141c'; g.fillRect(0, 0, 200, 140);
      g.strokeStyle = 'rgba(140,150,170,0.25)'; g.lineWidth = 1;
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * 28); g.lineTo(200, i * 28); g.stroke(); }
      g.strokeStyle = '#7de08a'; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= 184 * u; x += 4) { const y = 84 - 26 * Math.sin(x * 0.05) - 14 * Math.sin(x * 0.13 + 2); x === 0 ? g.moveTo(8 + x, y) : g.lineTo(8 + x, y); }
      g.stroke();
      if (u >= 1) {
        g.fillStyle = 'rgba(16,20,28,0.85)'; g.fillRect(0, 0, 200, 140);
        g.strokeStyle = '#37d67a'; g.lineWidth = 6;
        g.beginPath(); g.arc(100, 66, 32, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(84, 66); g.lineTo(96, 80); g.lineTo(118, 52); g.stroke();
      }
      monTex.needsUpdate = true;
    }
    drawMonitor(0);
    {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), new THREE.MeshStandardMaterial({ color: 0x3a3e46 })); stand.position.set(0.4, 1.14, -0.15); bench.add(stand);
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.05), new THREE.MeshStandardMaterial({ color: 0x2b2e36, roughness: 0.5 })); shell.position.set(0.4, 1.48, -0.15); shell.rotation.y = -0.35; bench.add(shell);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.39), new THREE.MeshBasicMaterial({ map: monTex })); scr.position.set(0.4, 1.48, -0.12); scr.rotation.y = -0.35; scr.translateZ(0.017); bench.add(scr);
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x555a64, emissive: new THREE.Color(0x37d67a), emissiveIntensity: 0 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), lampMat); lamp.position.set(0.05, 1.1, 0.3); bench.add(lamp);
    // ── payload representations (Blender FabricStages + Cellulose CADs) ──
    const rf = mulberry32(21);
    function stageProto(root, name, targetW) {
      const n = root.getObjectByName(name) || root;
      const w = new THREE.Group(); const c = n.clone(true); c.position.set(0, 0, 0); w.add(c);
      fitAndGround(THREE, w, targetW, 'x'); w.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(w); const h = bb.getSize(new THREE.Vector3()).y;
      c.position.y -= h / 2; // origin at CENTER so the existing belt-offset math holds
      w.userData.half = h / 2;
      w.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return w;
    }
    const fsRoot = fabricSrc.getObjectByName('FabricStages') || fabricSrc;
    const cellRoot = celluSrc.getObjectByName('Cellulose') || celluSrc;
    const preCutProto = stageProto(fsRoot, 'Fabric_PreCut', 0.98);
    const cutProto = stageProto(fsRoot, 'Fabric_Cut', 1.35);
    const wetProto = stageProto(fsRoot, 'Fabric_Wet', 1.0);
    const driedProto = stageProto(fsRoot, 'Fabric_Dried', 1.0);
    function spawn(proto) { const g = new THREE.Group(); g.add(proto.clone(true)); g.visible = false; scene.add(g); g.userData.rest = proto.userData.half; return g; }
    const lumps = [0, 1, 2, 3].map((k) => { const g = spawn(preCutProto); g.visible = true; g.rotation.y = (k % 2 ? 0.3 : -0.25) + rf() * 0.3; return g; });
    const reject = spawn(preCutProto); reject.visible = true;
    reject.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(0x2f333a); o.material.roughness = 0.85; } });
    const trims = [];
    {
      const btnM = new THREE.MeshStandardMaterial({ color: 0x3a3e48, roughness: 0.5, metalness: 0.5 });
      const zipM = new THREE.MeshStandardMaterial({ color: 0x9aa2b2, roughness: 0.35, metalness: 0.8 });
      trims.push(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 10), btnM));
      trims.push(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.07), zipM));
      trims.push(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), btnM));
      trims.forEach((t) => { t.visible = false; scene.add(t); });
    }
    const shreds = spawn(cutProto);   // after opener: cut confetti
    const clumpC = spawn(wetProto);   // after wash 1
    const matD = spawn(driedProto);   // after dry 1
    const clumpE = spawn(wetProto);   // after wash 2
    const matF = spawn(driedProto);   // after dry 2
    const cellProtos = [0, 1, 2].map((i) => {
      const w = new THREE.Group();
      ['Cellulose_Clump_', 'Cellulose_Fibers_'].forEach((pre) => { const nd = cellRoot.getObjectByName(pre + 'ABC'[i]); if (nd) { const c = nd.clone(true); c.position.set(0, 0, 0); w.add(c); } });
      fitAndGround(THREE, w, 0.5, 'x'); w.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return w;
    });
    { const jp = cellProtos[2].clone(true); jp.scale.setScalar(0.42); jarPulp.add(jp); }
    const pulpBlobs = [];
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.add(cellProtos[i % 3].clone(true)); g.visible = false; scene.add(g); pulpBlobs.push(g); }
    const sample = new THREE.Group(); sample.add(cellProtos[2].clone(true)); sample.scale.setScalar(0.55); sample.visible = false; scene.add(sample);
    // splash + drip particles
    const splashMat = new THREE.MeshStandardMaterial({ color: 0xbcd3e8, roughness: 0.2 });
    function particleSet(n) { const arr = []; for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), splashMat); p.visible = false; scene.add(p); arr.push(p); } return arr; }
    const splash1 = particleSet(5), splash2 = particleSet(5);
    const steamMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false });
    function steamSet(n) { const arr = []; for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), steamMat); p.visible = false; scene.add(p); arr.push(p); } return arr; }
    const drips1 = steamSet(4), drips2 = steamSet(4);
    // ── stage labels ──────────────────────────────────────────
    const labels = [];
    [['01 · SORTING & INSPECTION', -16], ['02 · CUTTING & OPENING', -7], ['03 · WASH + DRY · PASS 1', (washer1.position.x + press1.position.x) / 2], ['04 · WASH + DRY · PASS 2', (washer2.position.x + press2.position.x) / 2], ['05 · REFINING', 35.5 + refDelta], ['06 · TESTING', 40.5]].forEach(([txt, x]) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(THREE, txt), transparent: true, depthWrite: false }));
      sp.scale.set(4.6, 0.67, 1); sp.position.set(x, 4.15, 0); scene.add(sp); labels.push(sp);
    });
    // ── choreography ──────────────────────────────────────────
    const W = {
      push: [1.55, 2.05], drop: 4.35,
      drum: [4.6, 7.8], trims: [[5.5, 6.05], [5.8, 6.35], [6.15, 6.7]],
      shredOut: [6.8, 7.6], toW1: [7.6, 8.6], w1InW: [8.6, 9.15], w1Act: [8.7, 10.35],
      w1OutW: [10.35, 10.95], toP1: [10.95, 11.6], p1InW: [11.6, 12.15], p1Act: [11.8, 13.0],
      p1OutW: [13.0, 13.6], toW2: [13.6, 14.3], w2InW: [14.3, 14.85], w2Act: [14.4, 16.0],
      w2OutW: [16.0, 16.6], toP2: [16.6, 17.3], p2InW: [17.3, 17.85], p2Act: [17.5, 18.7],
      p2OutW: [18.7, 19.3], toRef: [19.3, 20.0], refInW: [20.0, 20.55], refAct: [20.1, 21.7],
      pulp: 21.3, sample: [22.0, 22.6], mon: [22.3, 23.5],
    };
    const arc = (A, B, u, h) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u) + h * Math.sin(Math.PI * u), lerp(A[2], B[2], u)];
    const setP = (o, p) => { o.position.set(p[0], p[1], p[2]); };
    // quadratic toss: leaves P0 along slope m0, arrives at P1 falling straight down
    function toss(P0, m0, P1, u, minAbove) {
      const cx = P1[0], a = 1 - u;
      const cy = Math.max(P0[1] + (P1[0] - P0[0]) * m0, P1[1] + (minAbove == null ? 0.05 : minAbove));
      return [a * a * P0[0] + 2 * a * u * cx + u * u * P1[0], a * a * P0[1] + 2 * a * u * cy + u * u * P1[1], lerp(P0[2], P1[2], u)];
    }
    function tossRot(P0, m0, P1, u, minAbove) {
      const e = 0.04, q0 = toss(P0, m0, P1, Math.max(0, u - e), minAbove), q1 = toss(P0, m0, P1, Math.min(1, u + e), minAbove);
      return Math.max(-1.1, Math.min(1.1, Math.atan2(q1[1] - q0[1], q1[0] - q0[0])));
    }
    // 3-leg journey: pour/slide out of port → ride ramp conveyor → carried over the tip into next inlet
    function journey(o, tt, outW, rideW, inW, p) {
      const u1 = (tt - outW[0]) / (outW[1] - outW[0]);
      if (u1 < 0) { o.visible = false; return; }
      o.visible = true;
      const R = o.userData.rest == null ? 0.1 : o.userData.rest;
      const rideY = (x) => (x < p.kickX ? p.flatY : lerp(p.flatY, p.tipY, (x - p.kickX) / (p.tipX - p.kickX))) + R;
      const land = [p.A[0], rideY(p.A[0]), 0];
      if (u1 <= 1) {
        o.scale.setScalar(lerp(0.5, 1, Math.min(1, u1 * 2.5)));
        if (p.O[1] > land[1] + 0.15) { // elevated outlet: pours down onto the belt tail
          o.rotation.z = tossRot(p.O, -0.75, land, u1) * 0.5;
          setP(o, toss(p.O, -0.75, land, u1));
        } else { // low outlet: small hop up onto the belt tail
          const s = smooth(u1);
          o.rotation.z = 0.3 * Math.sin(Math.PI * s);
          setP(o, [lerp(p.O[0], land[0], s), lerp(p.O[1], land[1], s) + 0.22 * Math.sin(Math.PI * s), lerp(p.O[2], land[2], s)]);
        }
        return;
      }
      const u2 = (tt - rideW[0]) / (rideW[1] - rideW[0]);
      if (u2 <= 0) { o.rotation.z = 0; o.scale.set(1, 1, 1); setP(o, land); return; }
      if (u2 <= 1) {
        const k = u2 < 0.14 ? Math.sin(Math.PI * u2 / 0.14) : 0; // landing squash
        o.scale.set(1 + 0.08 * k, 1 - 0.14 * k, 1 + 0.08 * k);
        const x = lerp(p.A[0], p.tipX, u2);
        o.rotation.z = 0.245 * seg(x, p.kickX - 0.2, p.kickX + 0.35);
        setP(o, [x, rideY(x), 0]);
        return;
      }
      const u3 = (tt - inW[0]) / (inW[1] - inW[0]);
      if (u3 <= 0) { o.rotation.z = 0.245; o.scale.set(1, 1, 1); setP(o, [p.tipX, rideY(p.tipX), 0]); return; }
      if (u3 <= 1) { // carried over the tip at belt speed, drops into the inlet
        const start = [p.tipX, p.tipY + R, 0];
        o.scale.setScalar(u3 > 0.72 ? lerp(1, 0.3, (u3 - 0.72) / 0.28) : 1);
        o.rotation.z = tossRot(start, 0.245, p.I, u3, 0.06);
        setP(o, toss(start, 0.245, p.I, u3, 0.06));
        return;
      }
      o.visible = false;
    }
    // camera keys
    const CK = [
      { t: 0, p: [-21.9, 2.8, 7.2], l: [-16.1, 1.1, 0] },
      { t: 2.2, p: [-18.9, 2.6, 6.2], l: [-14.8, 1.1, 0] },
      { t: 4.9, p: [-11.8, 3.0, 6.8], l: [-7.1, 1.8, 0] },
      { t: 8.7, p: [-3.6, 2.9, 6.8], l: [1.7, 1.6, 0] },
      { t: 11.7, p: [4.9, 2.8, 6.6], l: [10.0, 1.5, 0] },
      { t: 14.4, p: [13.4, 2.9, 6.8], l: [18.6, 1.6, 0] },
      { t: 17.4, p: [21.9 + refDelta, 2.8, 6.6], l: [27.1 + refDelta, 1.5, 0] },
      { t: 20.0, p: [30.0 + refDelta, 3.0, 7.2], l: [35.4 + refDelta, 1.8, 0] },
      { t: 22.2, p: [35.2 + refDelta, 2.5, 6.4], l: [39.4 + refDelta, 1.3, 0] },
      { t: 23.4, p: [36.6 + refDelta, 2.6, 6.6], l: [40.3 + refDelta, 1.4, 0] },
      { t: 24.5, p: [40.5 + refDelta, 6.4, 13.5], l: [41.5 + refDelta, 1.3, 0] },
    ];
    // Catmull-Rom so the dolly has continuous velocity across keys (no per-key stop, no snap-back)
    function ckAt(tt) {
      let k = 0; while (k < CK.length - 2 && tt > CK[k + 1].t) k++;
      const u = clamp01((tt - CK[k].t) / (CK[k + 1].t - CK[k].t));
      const g = (i) => CK[Math.max(0, Math.min(CK.length - 1, i))];
      const cr = (a, b, c, d) => {
        const u2 = u * u, u3 = u2 * u;
        return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      };
      const P = [], L = [];
      for (let i = 0; i < 3; i++) {
        P.push(cr(g(k - 1).p[i], g(k).p[i], g(k + 1).p[i], g(k + 2).p[i]));
        L.push(cr(g(k - 1).l[i], g(k).l[i], g(k + 1).l[i], g(k + 2).l[i]));
      }
      return { P: P, L: L };
    }
    function update(tt, tw) {
      const warmth = tw.warmth == null ? 0.35 : +tw.warmth;
      key.color.setHex(0xffffff).lerp(new THREE.Color(0xffe2bf), warmth);
      hemi.groundColor.setHex(0x9aa0ab).lerp(new THREE.Color(0xa89e8e), warmth);
      const bg = new THREE.Color(0xd4d7dd).lerp(new THREE.Color(0xdcd5cb), warmth * 0.6);
      scene.background = bg; scene.fog.color.copy(bg);
      labels.forEach((l) => { l.visible = tw.showLabels !== false; });
      // ── sorting ──
      const gx = lerp(-18.6, C1.tipX, clamp01(tt / W.drop));
      const lumpY = (x) => {
        let y = lerp(SORT_Y, C1.flatY, seg(x, -13.05, -12.55));
        if (x > C1.kickX) y = lerp(C1.flatY, C1.tipY, (x - C1.kickX) / (C1.tipX - C1.kickX));
        return y + preCutProto.userData.half;
      };
      lumps.forEach((l, k) => {
        const slotX = Math.min(gx + (k - 1.5) * 0.58, C1.tipX);
        const a = W.drop + 0.1 + k * 0.24, b = a + 0.5;
        const u = (tt - a) / (b - a);
        if (u >= 1) { l.visible = false; return; }
        l.visible = true;
        if (u <= 0) { setP(l, [slotX, lumpY(slotX), 0]); l.scale.set(1, 0.75, 1); }
        else {
          const f = u > 0.65 ? lerp(1, 0.35, (u - 0.65) / 0.35) : 1;
          l.scale.set(f, 0.75 * f, f);
          setP(l, toss([C1.tipX, C1.tipY + 0.13, 0], 0.245, opHop, u, 0.06));
        }
      });
      // scan pulse
      scanMat.opacity = (tt > 0.5 && tt < 3.6) ? 0.35 + 0.3 * Math.sin(tt * 12) : 0;
      // reject: rides until gate, pusher shoves it across the belt, then it tumbles into the crate
      const holdT = (18.6 - 14.6) / ((C1.tipX + 18.6) / W.drop);
      const pushA = holdT + 0.25, pushB = pushA + 0.6;
      const rx = tt < holdT ? gx + 0.05 : GX;
      const pu = seg(tt, pushA, pushB);
      const shove = seg(pu, 0, 0.55), fall = seg(pu, 0.55, 1);
      reject.visible = true;
      reject.position.set(rx, lerp(SORT_Y + 0.14, 0.47, fall * fall), lerp(0.12, 1.0, shove) + fall * 1.3);
      reject.rotation.x = fall * 1.4;
      pusher.position.z = pu < 0.55 ? lerp(-1.35, 0.7, smooth(pu / 0.55)) : lerp(0.7, -1.35, smooth((pu - 0.55) / 0.45));
      // ── opener ──
      const opAct = seg(tt, W.drum[0], W.drum[0] + 0.3) - seg(tt, W.drum[1] - 0.3, W.drum[1]);
      const tc = Math.min(Math.max(tt, W.drum[0]), W.drum[1]);
      setSpin(drumSp, 13 * (tc - W.drum[0]));
      opener.position.y = opBaseY + 0.012 * Math.sin(tt * 42) * opAct;
      if (scrOp) scrOp.emissiveIntensity = 0.15 + 1.4 * opAct;
      if (scrConv) scrConv.emissiveIntensity = 0.15 + 1.4 * (seg(tt, 0.2, 0.5) - seg(tt, 4.4, 4.8));
      W.trims.forEach(([a, b], i) => {
        const t = trims[i]; const u = (tt - a) / (b - a);
        if (u < 0) { t.visible = false; return; }
        t.visible = true;
        const dst = [-5.9 + (i - 1) * 0.22, 0.42, 1.5 + (i % 2) * 0.18];
        if (u >= 1) { setP(t, dst); t.rotation.set(0, i, 0); return; }
        setP(t, arc([opHop[0] + 0.3, opHop[1], opHop[2] + 0.2], dst, smooth(u), 1.1));
        t.rotation.set(u * 9 + i, u * 7, u * 5);
      });
      // ── shreds journey: opener → washer1 ──
      journey(shreds, tt, W.shredOut, W.toW1, W.w1InW, G2);
      // ── washers ──
      [[washer1, shaft1, valve1, water1, w1WaterY, scrW1, splash1, w1Top, W.w1Act], [washer2, shaft2, valve2, water2, w2WaterY, scrW2, splash2, w2Top, W.w2Act]].forEach(([w, sh, vl, wat, watY, scr, spl, top, win]) => {
        const act = seg(tt, win[0], win[0] + 0.3) - seg(tt, win[1] - 0.3, win[1]);
        const tw2 = Math.min(Math.max(tt, win[0]), win[1]);
        setSpin(sh, 11 * (tw2 - win[0])); setSpin(vl, 5 * (tw2 - win[0]));
        if (wat) wat.position.y = watY + 0.02 * Math.sin(tt * 16) * act;
        if (scr) scr.emissiveIntensity = 0.15 + 1.4 * act;
        spl.forEach((p, i) => {
          if (act < 0.4) { p.visible = false; return; }
          const ph = (tt * 1.7 + i * 0.21) % 1;
          p.visible = ph < 0.75;
          p.position.set(top[0] + Math.sin(i * 2.4) * 0.4, top[1] + 0.5 * Math.sin(Math.PI * ph), top[2] + Math.cos(i * 1.9) * 0.4);
        });
      });
      journey(clumpC, tt, W.w1OutW, W.toP1, W.p1InW, G3);
      // ── dryers ──
      [[press1, p1BaseY, scrP1, heat1, drips1, p1Drip, W.p1Act], [press2, p2BaseY, scrP2, heat2, drips2, p2Drip, W.p2Act]].forEach(([p, baseY, scr, heat, dr, steamP, win]) => {
        const act = seg(tt, win[0], win[0] + 0.25) - seg(tt, win[1] - 0.25, win[1]);
        p.position.y = baseY + 0.006 * Math.sin(tt * 30) * act;
        if (scr) scr.emissiveIntensity = 0.15 + 1.4 * act;
        heat.forEach((h) => { h.emissiveIntensity = 0.1 + 1.6 * act; });
        dr.forEach((d, i) => {
          if (act < 0.4) { d.visible = false; return; }
          const ph = (tt * 0.9 + i * 0.27) % 1;
          d.visible = ph < 0.85;
          const drift = 0.12 * ph;
          d.position.set(steamP[0] + (i - 1.5) * 0.5 + drift, steamP[1] + 0.06 + ph * 1.1, steamP[2] + Math.sin(i * 2.6) * 0.1);
          const s = (0.6 + ph * 1.8) * (1 - ph * 0.35);
          d.scale.setScalar(s);
        });
      });
      journey(matD, tt, W.p1OutW, W.toW2, W.w2InW, G4);
      journey(clumpE, tt, W.w2OutW, W.toP2, W.p2InW, G5);
      journey(matF, tt, W.p2OutW, W.toRef, W.refInW, G6);
      // ── refiner ──
      const rAct = seg(tt, W.refAct[0], W.refAct[0] + 0.3) - seg(tt, W.refAct[1] - 0.3, W.refAct[1]);
      const tr = Math.min(Math.max(tt, W.refAct[0]), W.refAct[1]);
      setSpin(hubF, 22 * (tr - W.refAct[0])); setSpin(hubR, 22 * (tr - W.refAct[0]));
      refiner.position.y = refBaseY + 0.012 * Math.sin(tt * 45) * rAct;
      if (scrRef) scrRef.emissiveIntensity = 0.15 + 1.4 * rAct;
      pulpBlobs.forEach((b, i) => {
        const a = W.pulp + i * 0.13, bnd = a + 0.55;
        const u = (tt - a) / (bnd - a);
        if (u < 0) { b.visible = false; return; }
        b.visible = true;
        const dst = [37.9 + refDelta + Math.sin(i * 2.1) * 0.35, 0.42 + (i % 3) * 0.16, Math.cos(i * 1.7) * 0.3];
        if (u >= 1) { setP(b, dst); b.rotation.z = 2.2; return; }
        b.rotation.z = u * 2.2;
        setP(b, toss(refOut, -0.7, dst, u));
      });
      // ── testing ──
      const su = (tt - W.sample[0]) / (W.sample[1] - W.sample[0]);
      if (su < 0) { sample.visible = false; jarPulp.visible = false; }
      else if (su <= 1) { sample.visible = true; jarPulp.visible = false; setP(sample, arc([37.9 + refDelta, 0.6, 0], [40.15 + refDelta, 1.28, 0.15], smooth(su), 0.8)); }
      else { sample.visible = false; jarPulp.visible = true; }
      const mu = clamp01((tt - W.mon[0]) / (W.mon[1] - W.mon[0]));
      const mq = Math.round(mu * 50);
      if (mq !== monLast) { monLast = mq; drawMonitor(mu); }
      lampMat.emissiveIntensity = tt > W.mon[1] ? 1.8 : 0;
      // ── camera ──
      const cam = ckAt(tt);
      const P = cam.P, L = cam.L;
      camera.position.set(P[0], P[1], P[2]);
      camera.lookAt(L[0], L[1], L[2]);
      renderer.render(scene, camera);
    }
    function dispose() { renderer.dispose(); }
    return { update, dispose, canvas: renderer.domElement, resize(w, h) { if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  }
  window.__tfBuilders = window.__tfBuilders || {};
  window.__tfBuilders['extraction'] = { D: 24.5, build: buildWorld };
})();
