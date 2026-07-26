(function () {
  const D = 32;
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
  function labelTexture(THREE, text, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.font = '600 ' + Math.round(h * 0.44) + 'px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(8,14,8,0.85)'; g.shadowBlur = 9;
    g.fillStyle = 'rgba(238,246,232,0.94)'; g.fillText(text, w / 2, h * 0.48);
    g.shadowBlur = 0;
    const tw = g.measureText(text).width;
    g.fillStyle = 'rgba(212,230,200,0.6)'; g.fillRect(w / 2 - tw / 2, h * 0.8, tw, Math.max(3, h * 0.04));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  function grassTexture(THREE) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#4e6b3c'; g.fillRect(0, 0, 256, 256);
    const r = mulberry32(5);
    for (let i = 0; i < 6000; i++) {
      const x = r() * 256, y = r() * 256, l = 1 + r() * 2.6; const shade = r();
      g.strokeStyle = shade < 0.5 ? 'rgba(96,122,66,0.5)' : (shade < 0.82 ? 'rgba(142,168,98,0.45)' : 'rgba(68,92,50,0.5)');
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5), y - l); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(34, 22); tex.anisotropy = 8; return tex;
  }
  function soilTexture(THREE) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#6f5c40'; g.fillRect(0, 0, 128, 128);
    const r = mulberry32(8);
    for (let i = 0; i < 1400; i++) { const x = r() * 128, y = r() * 128, s = 1 + r() * 3; g.fillStyle = r() < 0.5 ? 'rgba(60,46,30,0.5)' : 'rgba(120,100,72,0.4)'; g.fillRect(x, y, s, s); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2); return tex;
  }
  function skyTexture(THREE, sun) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    const mix = (a, b, u) => '#' + [0, 1, 2].map((i) => Math.round(lerp(parseInt(a.substr(1 + i * 2, 2), 16), parseInt(b.substr(1 + i * 2, 2), 16), u)).toString(16).padStart(2, '0')).join('');
    const clear = ['#2f5b86', '#4d7f9c', '#8aa9a4', '#d0b184', '#f0cf9a'];
    const golden = ['#243f63', '#3d6377', '#8f9b7e', '#e8a765', '#ffcf98'];
    const stops = [0, 0.34, 0.62, 0.84, 1];
    const gr = g.createLinearGradient(0, 0, 0, 320);
    stops.forEach((s, i) => gr.addColorStop(s, mix(clear[i], golden[i], sun)));
    g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    const sx = 424, sy = 58 + sun * 22;
    const halo = g.createRadialGradient(sx, sy, 4, sx, sy, 110);
    halo.addColorStop(0, 'rgba(255,250,230,0.95)'); halo.addColorStop(0.4, 'rgba(255,242,205,0.32)'); halo.addColorStop(1, 'rgba(255,242,205,0)');
    g.fillStyle = halo; g.fillRect(sx - 110, sy - 110, 220, 220);
    g.fillStyle = 'rgba(255,253,242,0.98)'; g.beginPath(); g.arc(sx, sy, 19, 0, Math.PI * 2); g.fill();
    const cr = mulberry32(13);
    for (let i = 0; i < 5; i++) {
      const cx = 40 + cr() * 430, cy = 42 + cr() * 96, s = 20 + cr() * 24;
      for (let k = 0; k < 6; k++) {
        const ex = cx + (k - 2.5) * s * 0.62, ey = cy + (cr() - 0.5) * s * 0.28, rx = s * (0.55 + cr() * 0.4), ry = s * 0.46;
        const cg = g.createRadialGradient(ex, ey - ry * 0.3, ry * 0.2, ex, ey, rx);
        cg.addColorStop(0, 'rgba(255,255,255,0.95)'); cg.addColorStop(0.7, 'rgba(246,250,255,0.8)'); cg.addColorStop(1, 'rgba(226,238,250,0.05)');
        g.fillStyle = cg; g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  async function buildWorld() {
    await window.__tf3Ready;
    const THREE = window.__TF3.THREE;
    const [truckSrc, treeSrc, bushSrc, flowersSrc, grassSrc, mulchSrc, rocksSrc, terraSrc, packSrc, bagSrc, celluSrc] = await Promise.all(['truck', 'tree', 'bush', 'flowers', 'grass-patch', 'mulch', 'rocks', 'terraform', 'packaging', 'mulch-bag', 'cellulose'].map((n) => loadGLB('assets/' + n + '.glb')));
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x24301c, 0.013);
    const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 320);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(1280, 720, false); renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const rf = mulberry32(21);
    // ── Blender asset prototypes ────────────────────────────────
    function protoOf(s, target, dim) { const g = new THREE.Group(); g.add(s); fitAndGround(THREE, g, target, dim); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; }
    function nodeBox(root, name) { root.updateMatrixWorld(true); const n = root.getObjectByName(name); return n ? new THREE.Box3().setFromObject(n) : null; }
    const bushProto = protoOf(bushSrc, 1, 'y');
    const grassProto = protoOf(grassSrc, 1.2, 'x');
    grassProto.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const mulchProto = protoOf(mulchSrc, 1.0, 'x');
    const rocksProto = protoOf(rocksSrc, 1.8, 'x');
    const mulchMats = []; mulchProto.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.roughness = 1; o.material.metalness = 0; if ('specularIntensity' in o.material) o.material.specularIntensity = 0; o.material.flatShading = false; o.material.needsUpdate = true; mulchMats.push(o.material); } });
    const mulchBase = mulchMats.map((m) => m.color.clone());
    const flowerRoot = flowersSrc.getObjectByName('Flowers') || flowersSrc.children[0] || flowersSrc;
    const flowerProtos = flowerRoot.children.slice().map((ch) => { const w = new THREE.Group(); const c = ch.clone(true); c.position.set(0, 0, 0); w.add(c); fitAndGround(THREE, w, 1, 'y'); w.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return w; });
    function makeFlower(H, withBloom, seedv) { const r = mulberry32(seedv | 0); const outer = new THREE.Group(); const inner = flowerProtos[Math.floor(r() * flowerProtos.length)].clone(true); inner.rotation.y = r() * 6.28; inner.scale.multiplyScalar(H * (0.8 + r() * 0.3)); outer.add(inner); return outer; }
    // Scatter helper: draws N copies of a prototype as one InstancedMesh per mesh
    // inside it, rather than N cloned hierarchies. The meadow alone cloned the grass
    // GLB 1,270 times, which was the largest single cost in this scene. Placement is
    // produced by posing the prototype itself and reading its world matrices, so the
    // result is identical to the clone-and-place code this replaces.
    function scatter(proto, max) {
      const parts = [];
      proto.traverse((o) => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, max);
        im.castShadow = o.castShadow; im.receiveShadow = o.receiveShadow;
        parts.push({ im, src: o });
      });
      const baseS = proto.scale.clone(), baseR = proto.rotation.clone();
      let n = 0;
      return {
        add(x, z, rotY, s) {
          if (n >= max) return;
          proto.position.set(x, 0, z);
          proto.rotation.set(baseR.x, rotY, baseR.z);
          proto.scale.copy(baseS).multiplyScalar(s);
          proto.updateMatrixWorld(true);
          for (const p of parts) p.im.setMatrixAt(n, p.src.matrixWorld);
          n++;
        },
        commit() {
          proto.position.set(0, 0, 0); proto.rotation.copy(baseR); proto.scale.copy(baseS);
          // Bound the filled instances so three.js can still cull the scatter as a
          // whole; without this the default geometry sphere sits at the origin and
          // culls wrongly, and disabling culling would draw every off-camera copy.
          for (const p of parts) {
            p.im.count = n;
            p.im.instanceMatrix.needsUpdate = true;
            p.im.computeBoundingSphere();
            scene.add(p.im);
          }
        },
      };
    }

    // ── lights ─────────────────────────────────────────────────
    const hemi = new THREE.HemisphereLight(0x9bba80, 0x2f3a1c, 1.22); scene.add(hemi);
    scene.add(new THREE.AmbientLight(0x5c6e50, 0.4));
    const bayFill = new THREE.DirectionalLight(0xffdcae, 0.5); bayFill.position.set(-8, 10, 22); scene.add(bayFill);
    const sun = new THREE.DirectionalLight(0xffd6a2, 1.52); sun.position.set(26, 34, 20); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -34; sun.shadow.camera.right = 30; sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 120; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
    scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 0, -1);
    const fill = new THREE.DirectionalLight(0x6aa878, 0.34); fill.position.set(-24, 14, 26); scene.add(fill);
    const warmBounce = new THREE.DirectionalLight(0xb5503c, 0.12); warmBounce.position.set(30, 4, 20); scene.add(warmBounce);
    const rim = new THREE.DirectionalLight(0xffb56a, 0.34); rim.position.set(-10, 8, -18); scene.add(rim);
    // ── ground ─────────────────────────────────────────────────
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(360, 200), new THREE.MeshStandardMaterial({ map: grassTexture(THREE), color: 0x6f8f5c, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2; grass.position.set(4, 0, -10); grass.receiveShadow = true; scene.add(grass);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xc2c6cd, roughness: 0.96 }));
    apron.position.set(-17, 0.06, 0); apron.receiveShadow = true; scene.add(apron);
    // the road (truck stays on this — never on the grass)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 1 });
    const road = new THREE.Mesh(new THREE.BoxGeometry(60, 0.08, 3.6), roadMat); road.position.set(0, 0.055, 0); road.receiveShadow = true; scene.add(road);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x9a9384, roughness: 1 });
    [-1.85, 1.85].forEach((z) => { const e = new THREE.Mesh(new THREE.BoxGeometry(60, 0.1, 0.14), edgeMat); e.position.set(0, 0.07, z); scene.add(e); });
    // ── hedge backdrop ─────────────────────────────────────────
    function hedgerow(x0, x1, z, hMin, seed) {
      const r = mulberry32(seed); const grp = new THREE.Group(); scene.add(grp);
      for (let x = x0; x < x1; x += 1.15 + r() * 0.6) {
        const b = bushProto.clone(true); b.scale.multiplyScalar(hMin * (0.55 + r() * 0.3)); b.rotation.y = r() * 6.28; b.position.set(x + r() * 0.4, 0, z + (r() - 0.5) * 1.2); grp.add(b);
      }
      return grp;
    }
    hedgerow(-34, 30, -16.5, 3.2, 31);
    { const rt2 = mulberry32(617);
      [[-30, -21, 1.05], [-19, -25, 0.82], [-8, -20, 1.15], [2, -27, 0.9], [9, -21.5, 1.0],
       [21, -24, 1.1], [30, -20, 0.88], [-25, -33, 0.72], [6, -35, 0.78], [26, -32, 0.7]].forEach(([px, pz, sc]) => {
        const t2 = treeSrc.clone(true);
        t2.scale.copy(treeSrc.scale).multiplyScalar(sc * (0.9 + rt2() * 0.25));
        t2.rotation.y = rt2() * 6.28; t2.position.set(px + (rt2() - 0.5) * 2, 0.02, pz + (rt2() - 0.5) * 2);
        t2.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(t2);
      });
    }
    // distant tree-ridge silhouettes hide the ground-plane seam (homepage pattern)
    const fbm2 = (x) => Math.sin(x) * 0.55 + Math.sin(x * 2.13 + 1.7) * 0.3 + Math.sin(x * 4.7 + 0.4) * 0.15;
    [[-72, 420, 10.5, 0x11221a], [-56, 360, 7.2, 0x18301f], [-40, 300, 4.6, 0x1e3a24]].forEach(([rz, rw, rh, rc]) => {
      const geo = new THREE.PlaneGeometry(rw, rh, 150, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i);
        if (p.getY(i) > 0) p.setY(i, rh * 0.28 + fbm2(px * 0.055 + rz) * rh * 0.42);
        else p.setY(i, -3);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: rc, fog: true, side: THREE.DoubleSide }));
      m.position.set(4, 0, rz); scene.add(m);
    });
    // instanced wind grass across the lawn
    const windU = { value: 0 };
    {
      const bladeGeo = new THREE.ConeGeometry(0.034, 0.44, 4); bladeGeo.translate(0, 0.2, 0);
      const bladeMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
      bladeMat.onBeforeCompile = (sh) => {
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
      const N = 34000, dummy = new THREE.Object3D(), rg = mulberry32(1234);
      const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, N);
      const cols = [0x24522f, 0x2e663c, 0x38784a, 0x459158, 0x2a5231].map((c) => new THREE.Color(c));
      let n = 0;
      while (n < N) {
        const x = -34 + rg() * 78, z = 8 - rg() * 46;
        if (Math.abs(z) < 2.2) continue;                                  // road
        if (x < -5 && z > -9 && z < 9) continue;                          // apron
        if (Math.abs(x - 13) < 4.5 && Math.abs(z + 5.5) < 2.3) continue;   // hero bed (literals: GBX/GBZ declared later)
        if (Math.abs(x - 14) < 3.4 && Math.abs(z + 9.8) < 1.8) continue;   // second bed
        const fade = Math.min(1, Math.max(0.4, (14 - z) / 20));
        dummy.position.set(x, 0, z);
        dummy.rotation.set((rg() - 0.5) * 0.9, rg() * 6.3, (rg() - 0.5) * 0.9);
        dummy.scale.set((0.5 + rg() * 0.35) * fade, (0.3 + rg() * 0.55) * fade, (0.5 + rg() * 0.35) * fade);
        dummy.updateMatrix(); blades.setMatrixAt(n, dummy.matrix);
        blades.setColorAt(n, cols[(rg() * cols.length) | 0]); n++;
      }
      blades.instanceMatrix.needsUpdate = true; scene.add(blades);
    }
    { const rt = mulberry32(9);
      for (let i = 0; i < 5; i++) { const t = treeSrc.clone(true); fitAndGround(THREE, t, 8 + rt() * 3, 'y'); t.rotation.y = rt() * 6.28; t.position.set(-36 + i * 8 + rt() * 4, 0, -26 - rt() * 8); t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(t); }
    }
    // ── deep vista dressing (reads on the final pull-out) ──────
    { const rv = mulberry32(1207);
      const clearOf = (x, z) => !(x > 4 && x < 22 && z > -9 && z < 1) && !(x > -25 && x < -12 && z > -6 && z < 6) && Math.abs(z) > 2.2;
      // Instanced scatters for the three protos placed in bulk below. Each .add() call
      // binds its random values to locals first, so the mulberry32 draw order — and
      // therefore the exact layout — matches the clone-based code it replaces.
      const gScat = scatter(grassProto, 1270), bScat = scatter(bushProto, 107), rScat = scatter(rocksProto, 27);
      // blue-noise sampler: rejects any pick that lands too close to an earlier one,
      // so growth spreads across the whole plain instead of bunching near the bed
      const placed = [];
      // keep-out cone along the finale camera sightline (cam [4.6,7.6] -> look [13,-4]),
      // widening with distance so the pull-out keeps sky and a clean horizon
      const CO = [4.6, 7.6], CD = [0.5866, -0.8100];
      function inSightline(x, z, extra) {
        const vx = x - CO[0], vz = z - CO[1];
        const s = vx * CD[0] + vz * CD[1];
        if (s < 1) return false;
        const lat = Math.abs(vx * CD[1] - vz * CD[0]);
        return lat < Math.min(30, 6.5 + s * 0.27) + (extra || 0);
      }
      function pick(x0, x1, z0, z1, minGap, tries, tall) {
        for (let a = 0; a < (tries || 26); a++) {
          const x = x0 + rv() * (x1 - x0), z = z0 + rv() * (z1 - z0);
          if (!clearOf(x, z)) continue;
          if (tall && inSightline(x, z)) continue;
          let ok = true;
          for (let i = 0; i < placed.length; i++) {
            const dx = placed[i][0] - x, dz = placed[i][1] - z;
            const g = Math.max(minGap, placed[i][2]);
            if (dx * dx + dz * dz < g * g) { ok = false; break; }
          }
          if (ok) { placed.push([x, z, minGap]); return [x, z]; }
        }
        return null;
      }
      // canopy trees across the full plain, sparser and larger toward the horizon
      for (let i = 0; i < 54; i++) {
        const band = i / 54;
        const zNear = -10 - band * 62, zFar = zNear - 16;
        const s = pick(-78 + band * 8, 92 - band * 8, zFar, zNear, 11 + band * 9, 30, true);
        if (!s) continue;
        const depth = Math.min(1, Math.abs(s[1]) / 74);
        const t = treeSrc.clone(true); fitAndGround(THREE, t, 6.4 + depth * 6.2 + rv() * 3.4, 'y');
        t.rotation.y = rv() * 6.28; t.position.set(s[0], 0, s[1]);
        t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(t);
      }
      // far treeline silhouetting the horizon edge (skips the sightline so sky stays open)
      for (let i = 0; i < 30; i++) {
        const x = -110 + (i + rv() * 0.7) * 7.4, z = -80 - rv() * 26;
        if (inSightline(x, z, 4)) continue;
        const t = treeSrc.clone(true); fitAndGround(THREE, t, 8.5 + rv() * 5, 'y');
        t.rotation.y = rv() * 6.28; t.position.set(x, 0, z); scene.add(t);
      }
      // isolated specimen trees near the camera edges, framing without crowding
      [[-30, -14], [-44, -26], [-58, -44], [-26, 6], [-40, 14], [40, 16]].forEach(([x, z]) => {
        if (inSightline(x, z, 2)) return;
        const t = treeSrc.clone(true); fitAndGround(THREE, t, 7.6 + rv() * 3.2, 'y');
        t.rotation.y = rv() * 6.28; t.position.set(x + (rv() - 0.5) * 6, 0, z + (rv() - 0.5) * 6);
        t.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(t);
        placed.push([x, z, 12]);
      });
      // shrubs, well separated, wrapping around to the camera-side ground
      for (let i = 0; i < 96; i++) {
        const s = pick(-86, 96, -74, 16, 7);
        if (!s) continue;
        const bs = 0.8 + rv() * 1.6, br = rv() * 6.28;
        bScat.add(s[0], s[1], br, bs);
      }
      // meadow grass carpeting the whole plain, including the near foreground
      for (let i = 0; i < 560; i++) {
        const x = -92 + rv() * 190, z = 20 - Math.pow(rv(), 0.72) * 100;
        if (!clearOf(x, z)) continue;
        const gr = rv() * 6.28, gs = 0.85 + rv() * 1.9;
        gScat.add(x, z, gr, gs);
      }
      // dense low tufts hugging the camera-side ground so the closing frame is never bare
      for (let i = 0; i < 240; i++) {
        const x = -34 + rv() * 76, z = -2 + rv() * 20;
        if (!clearOf(x, z)) continue;
        const gr = rv() * 6.28, gs = 1.1 + rv() * 1.5;
        gScat.add(x, z, gr, gs);
      }
      // wildflowers in loose drifts, each drift far from the others
      for (let d = 0; d < 20; d++) {
        const c = pick(-70, 82, -62, 14, 15);
        if (!c) continue;
        for (let i = 0; i < 8; i++) {
          const x = c[0] + (rv() - 0.5) * 9, z = c[1] + (rv() - 0.5) * 8;
          if (!clearOf(x, z)) continue;
          const fl = makeFlower(0.4 + rv() * 0.35, rv() < 0.7, rv() * 1e6);
          fl.position.set(x, 0, z); scene.add(fl);
        }
      }
      // stone outcrops
      for (let i = 0; i < 20; i++) {
        const s = pick(-78, 88, -68, 12, 13);
        if (!s) continue;
        const rs = 0.5 + rv() * 1.3, rr = rv() * 6.28;
        rScat.add(s[0], s[1], rr, rs);
      }
      // ── camera-side foreground wedge (bottom third of the finale frame) ──
      // exempt from clearOf: this is the open ground BETWEEN the bed and the camera,
      // so only the fill-station footprint needs avoiding here
      { const freeFg = (x, z) => !(x > -25 && x < -12 && z > -6 && z < 6);
        for (let i = 0; i < 320; i++) {
          const x = 0 + rv() * 20, z = 1.2 + rv() * 8.5;
          if (!freeFg(x, z)) continue;
          const gr = rv() * 6.28, gs = 1.25 + rv() * 1.5;
          gScat.add(x, z, gr, gs);
        }
        for (let i = 0; i < 150; i++) {
          const x = -14 + rv() * 44, z = 1.5 + rv() * 14;
          if (!freeFg(x, z)) continue;
          const gr = rv() * 6.28, gs = 1.1 + rv() * 1.6;
          gScat.add(x, z, gr, gs);
        }
        for (let d = 0; d < 9; d++) {
          const cx = 1 + rv() * 17, cz = 1.6 + rv() * 7.5;
          for (let i = 0; i < 7; i++) {
            const x = cx + (rv() - 0.5) * 5, z = cz + (rv() - 0.5) * 4;
            if (!freeFg(x, z)) continue;
            const fl = makeFlower(0.42 + rv() * 0.34, rv() < 0.7, rv() * 1e6);
            fl.position.set(x, 0, z); scene.add(fl);
          }
        }
        for (let i = 0; i < 11; i++) {
          const x = -2 + rv() * 22, z = 2 + rv() * 7.5;
          if (!freeFg(x, z)) continue;
          const bs = 0.5 + rv() * 0.62, br = rv() * 6.28;
          bScat.add(x, z, br, bs);
        }
        for (let i = 0; i < 7; i++) {
          const x = -4 + rv() * 26, z = 1.8 + rv() * 8;
          if (!freeFg(x, z)) continue;
          const rs = 0.32 + rv() * 0.5, rr = rv() * 6.28;
          rScat.add(x, z, rr, rs);
        }
      }
      gScat.commit(); bScat.commit(); rScat.commit();
    }
    // ── fill-station bay (x ≈ -19) ─────────────────────────────
    const STX = -19;
    const steelD = new THREE.MeshStandardMaterial({ color: 0x7f8793, roughness: 0.5, metalness: 0.55 });
    const steelL = new THREE.MeshStandardMaterial({ color: 0xb9bfc8, roughness: 0.45, metalness: 0.4 });
    const bay = new THREE.Group(); bay.position.set(STX, 0, 0); scene.add(bay);
    function corrugated(col) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { const v = 0.72 + 0.28 * Math.sin(i / 64 * Math.PI * 22); g.fillStyle = 'rgba(' + Math.round(((col >> 16) & 255) * v) + ',' + Math.round(((col >> 8) & 255) * v) + ',' + Math.round((col & 255) * v) + ',1)'; g.fillRect(i, 0, 1, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2); return t; }
    const wallMat = new THREE.MeshStandardMaterial({ map: corrugated(0xa6b0bc), color: 0xbcc5d0, roughness: 0.7, metalness: 0.2 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.4, 5.4, 0.25), wallMat); backWall.position.set(0, 2.7, -3.4); backWall.castShadow = true; backWall.receiveShadow = true; bay.add(backWall);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.4, 6.8), wallMat); sideWall.position.set(-3.4, 2.7, -0.1); sideWall.castShadow = true; sideWall.receiveShadow = true; bay.add(sideWall);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 7.2), new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.6, metalness: 0.35 })); canopy.position.set(0, 5.35, -0.2); canopy.rotation.z = 0.04; canopy.castShadow = true; bay.add(canopy);
    const bandBrand = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 0.12), new THREE.MeshStandardMaterial({ color: 0x3c5a34, roughness: 0.7 })); bandBrand.position.set(0, 4.85, 3.42); bay.add(bandBrand);
    { const sign = protoOf(terraSrc, 6.2, 'x'); sign.position.set(STX, 4.55, 3.6); scene.add(sign); }
    [[3.4, 3.4], [3.4, -3.4], [-3.4, 3.4]].forEach(([dx, dz]) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.3, 0.18), steelD); leg.position.set(dx, 2.65, dz); leg.castShadow = true; bay.add(leg); });
    // bagging machine (Blender Packaging CAD)
    const packM = new THREE.Group(); scene.add(packM);
    { packM.add(packSrc); fitAndGround(THREE, packM, 2.5, 'y'); }
    packM.position.set(STX + 0.35, 0, 0); packM.rotation.y = Math.PI / 2;
    packM.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    packM.updateMatrixWorld(true);
    ['Packaging_Bag', 'Packaging_BagFill'].forEach((n) => { const o = packM.getObjectByName(n); if (o) o.visible = false; });
    const packScreenMat = (() => { const m = packM.getObjectByName('Packaging_Screen'); if (!m) return null; m.material = m.material.clone(); m.material.emissive = new THREE.Color(0x37d67a); m.material.emissiveIntensity = 0.2; return m.material; })();
    const packLampMat = (() => { const m = packM.getObjectByName('Packaging_LightLamp'); if (!m) return null; m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xffc24a); m.material.emissiveIntensity = 0; return m.material; })();
    const spoutBox = nodeBox(packM, 'Packaging_Spout');
    const rollBox = nodeBox(packM, 'Packaging_Roller_4');
    const hopRimBox = nodeBox(packM, 'Packaging_HopperRim');
    const spoutC = spoutBox ? spoutBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(STX + 0.35, 1.3, 0);
    const SPOUT = [spoutC.x, spoutBox ? spoutBox.min.y : 1.25, spoutC.z];
    const BAG_SEAT = rollBox ? rollBox.max.y : 0.66;
    const STAX = SPOUT[0], STAZ = SPOUT[2];
    const hopCols = [0xe9e3d2, 0x4a3a2a, 0xb7aa8e];
    const hopNames = ['CELLULOSE', 'COMPOST', 'MINERALS'];
    const hoppers = []; const stLabels = [];
    { const rimY = hopRimBox ? hopRimBox.max.y : 1.95;
      const rimC = hopRimBox ? hopRimBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(STAX, rimY, STAZ);
      [-0.36, 0, 0.36].forEach((fx, i) => {
        hoppers.push({ mouth: [rimC.x + fx * 0.55, rimY + 0.04, rimC.z + 0.12], col: hopCols[i] });
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(THREE, hopNames[i], 340, 84), transparent: true, depthWrite: false, opacity: 0 }));
        sp.scale.set(1.15, 0.28, 1);
      });
    }
    // ── hero mulch bag (Blender MulchBag CAD) ───────────────────
    const mbRoot = bagSrc.getObjectByName('MulchBag') || bagSrc;
    const BAG_H = Math.max(0.44, Math.min(0.62, SPOUT[1] - BAG_SEAT));
    function bagPart(name, h) {
      const n = mbRoot.getObjectByName(name);
      const w = new THREE.Group(); const c = n.clone(true); c.position.set(0, 0, 0); w.add(c);
      fitAndGround(THREE, w, h || BAG_H, 'y'); w.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return w;
    }
    const bag = new THREE.Group(); scene.add(bag);
    const bagOpen = bagPart('Bag_Open'); bag.add(bagOpen);
    const bagSealed = bagPart('Bag_Sealed'); bagSealed.visible = false; bag.add(bagSealed);
    const bagFill = new THREE.Group(); bagOpen.add(bagFill);
    { const f = bagOpen.getObjectByName('Bag_Open_Fill'); if (f) { bagFill.add(f); } }
    const fillMats = []; bagFill.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); fillMats.push(o.material); } });
    const bedBags = [bagPart('Bag_Sealed'), bagPart('Bag_Sealed')]; bedBags.forEach((bb) => { bb.visible = false; });
    const bucket = bagPart('Bucket', 0.5); scene.add(bucket);
    // ── ingredient streams ──────────────────────────────────────
    function streamSet(col, n) { const arr = []; for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115 + rf() * 0.055, 0), new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, flatShading: true })); b.visible = false; b.castShadow = true; scene.add(b); arr.push(b); } return arr; }
    const streams = hoppers.map((h) => streamSet(h.col, 6));
    // ── worker character ────────────────────────────────────────
    function makeWorker(shirt, pants, skin, hat) {
      const g = new THREE.Group();
      const mSkin = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 });
      const mShirt = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.85 });
      const mPants = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
      const mBoot = new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 0.9 });
      const hipY = 0.9;
      const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.26), mPants); pelvis.position.y = hipY + 0.02; pelvis.castShadow = true; g.add(pelvis);
      // upper body pivots at hips so it can lean
      const torsoPivot = new THREE.Group(); torsoPivot.position.y = hipY; g.add(torsoPivot);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.28), mShirt); torso.position.y = 0.32; torso.castShadow = true; torsoPivot.add(torso);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, transparent: true, opacity: 0.15 })); collar.position.y = 0.58; torsoPivot.add(collar);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), mSkin); neck.position.y = 0.64; torsoPivot.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), mSkin); head.position.y = 0.82; head.castShadow = true; torsoPivot.add(head);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), mSkin); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.8, 0.17); torsoPivot.add(nose);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: hat, roughness: 0.75 })); cap.position.y = 0.85; torsoPivot.add(cap);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 14), new THREE.MeshStandardMaterial({ color: hat, roughness: 0.75 })); brim.position.set(0, 0.85, 0.02); torsoPivot.add(brim);
      function limb(px, py, upLen, loLen, upR, loR, upMat, endMat, endGeo) {
        const sh = new THREE.Group(); sh.position.set(px, py, 0);
        const up = new THREE.Mesh(new THREE.CylinderGeometry(upR, upR * 0.92, upLen, 8), upMat); up.position.y = -upLen / 2; up.castShadow = true; sh.add(up);
        const el = new THREE.Group(); el.position.y = -upLen; sh.add(el);
        const lo = new THREE.Mesh(new THREE.CylinderGeometry(loR * 0.92, loR * 0.82, loLen, 8), upMat); lo.position.y = -loLen / 2; lo.castShadow = true; el.add(lo);
        const end = new THREE.Mesh(endGeo, endMat); end.position.y = -loLen - 0.02; end.castShadow = true; el.add(end);
        return { sh, el, end };
      }
      // arms (children of torsoPivot). shoulder at y 0.52 above hip
      const larm = limb(-0.28, 0.52, 0.3, 0.3, 0.08, 0.07, mShirt, mSkin, new THREE.SphereGeometry(0.075, 8, 6)); torsoPivot.add(larm.sh);
      const rarm = limb(0.28, 0.52, 0.3, 0.3, 0.08, 0.07, mShirt, mSkin, new THREE.SphereGeometry(0.075, 8, 6)); torsoPivot.add(rarm.sh);
      // legs (children of g). hip at y 0.9
      const lleg = limb(-0.12, hipY, 0.46, 0.42, 0.1, 0.09, mPants, mBoot, new THREE.BoxGeometry(0.15, 0.12, 0.3)); g.add(lleg.sh);
      const rleg = limb(0.12, hipY, 0.46, 0.42, 0.1, 0.09, mPants, mBoot, new THREE.BoxGeometry(0.15, 0.12, 0.3)); g.add(rleg.sh);
      lleg.end.position.z = 0.06; rleg.end.position.z = 0.06;
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(g); g.visible = false;
      return { group: g, torsoPivot, larm, rarm, lleg, rleg };
    }
    const loader = makeWorker(0x4a6fa5, 0x35485f, 0xd8a67e, 0xdc7b3a);
    const gardener = makeWorker(0x4a7840, 0x5a4632, 0xc98a5e, 0xcaa24a);
    // pose helpers
    function legsWalk(w, ph, amp) { const a = amp == null ? 1 : amp; w.lleg.sh.rotation.x = Math.sin(ph) * 0.5 * a; w.rleg.sh.rotation.x = Math.sin(ph + Math.PI) * 0.5 * a; w.lleg.el.rotation.x = 0.4 * a * (1 - Math.cos(ph)); w.rleg.el.rotation.x = 0.4 * a * (1 - Math.cos(ph + Math.PI)); }
    function legsStand(w) { w.lleg.sh.rotation.x = 0.06; w.rleg.sh.rotation.x = -0.06; w.lleg.el.rotation.x = 0.05; w.rleg.el.rotation.x = 0.05; }
    function armsSwing(w, ph) { w.larm.sh.rotation.set(Math.sin(ph + Math.PI) * 0.42, 0, 0.08); w.rarm.sh.rotation.set(Math.sin(ph) * 0.42, 0, -0.08); w.larm.el.rotation.x = 0.3; w.rarm.el.rotation.x = 0.3; }
    function armsCarry(w) { w.larm.sh.rotation.set(-0.85, 0, 0.1); w.larm.el.rotation.x = -0.55; w.rarm.sh.rotation.set(-0.4, 0, -0.14); w.rarm.el.rotation.x = -0.55; }
    // continuous blend from the carry pose into the tipping pose
    function armsBlend(w, k, tip) {
      const L = (a, b) => a + (b - a) * k;
      w.larm.sh.rotation.set(L(-0.85, -1.24 + 0.1 * tip), 0, L(0.1, 0.3)); w.larm.el.rotation.x = L(-0.55, -0.42);
      w.rarm.sh.rotation.set(L(-0.4, -1.52 - 0.3 * tip), 0, L(-0.14, -0.3)); w.rarm.el.rotation.x = L(-0.55, -0.5);
    }
    function armsReach(w, a) { w.larm.sh.rotation.set(-1.4 * a - 0.1, 0, 0.22); w.rarm.sh.rotation.set(-1.4 * a - 0.1, 0, -0.22); w.larm.el.rotation.x = -0.25; w.rarm.el.rotation.x = -0.25; }
    // tipping a sack: far hand hoists the base, near hand steadies the mouth
    function armsTip(w, tip) {
      w.rarm.sh.rotation.set(-1.52 - 0.3 * tip, 0, -0.3); w.rarm.el.rotation.x = -0.5;
      w.larm.sh.rotation.set(-1.24 + 0.1 * tip, 0, 0.3); w.larm.el.rotation.x = -0.42;
    }
    function place(w, x, z, face) { w.group.position.x = x; w.group.position.z = z; w.group.rotation.y = face; }
    function handPos(w, which) { w.group.updateWorldMatrix(true, true); return (which === 'r' ? w.rarm : w.larm).end.getWorldPosition(new THREE.Vector3()); }
    function frontAnchor(w, up, fwd, side) { const f = w.group.rotation.y; return [w.group.position.x + Math.sin(f) * fwd + Math.cos(f) * (side || 0), up, w.group.position.z + Math.cos(f) * fwd - Math.sin(f) * (side || 0)]; }
    const faceTo = (fx, fz, tx2, tz2) => Math.atan2(tx2 - fx, tz2 - fz);
    function lerpAng(a, b, u) { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * clamp01(u); }
    function walkPath(w, tt, t0, t1, pts, startFace, endFace, carry) {
      const lens = []; let total = 0;
      for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 0.001; lens.push(L); total += L; }
      let acc = 0, k = lens.length - 1, ta = t0, tb = t1;
      for (let i = 0; i < lens.length; i++) {
        const a = t0 + (acc / total) * (t1 - t0); acc += lens[i];
        const b = t0 + (acc / total) * (t1 - t0);
        if (tt < b || i === lens.length - 1) { k = i; ta = a; tb = b; break; }
      }
      walkSeg(w, tt, ta, tb, pts[k], pts[k + 1], k === 0 ? startFace : null, k === lens.length - 1 ? endFace : null, carry);
    }
    function walkSeg(w, tt, t0, t1, from, to, prevFace, endFace, carry) {
      const u = seg(tt, t0, t1);
      const x = lerp(from[0], to[0], u), z = lerp(from[1], to[1], u);
      const dir = Math.atan2(to[0] - from[0], to[1] - from[1]);
      let face = dir;
      if (prevFace != null && u < 0.14) face = lerpAng(prevFace, dir, u / 0.14);
      if (endFace != null && u > 0.86) face = lerpAng(dir, endFace, (u - 0.86) / 0.14);
      place(w, x, z, face);
      const ph = tt * 8.5;
      const env = 0.2 + 0.8 * Math.sin(Math.PI * u); // strides ramp in and out
      legsWalk(w, ph, env); if (carry) armsCarry(w); else armsSwing(w, ph);
      w.group.position.y = 0.03 * env * Math.abs(Math.sin(ph));
      w.torsoPivot.rotation.x = 0.02 + 0.05 * env;
    }
    // ── truck ───────────────────────────────────────────────────
    const root = new THREE.Group(); scene.add(root); root.position.z = 0;
    const bodyG = new THREE.Group(); root.add(bodyG);
    const orient = new THREE.Group(); bodyG.add(orient); orient.add(truckSrc);
    truckSrc.updateMatrixWorld(true);
    let tbox = new THREE.Box3().setFromObject(truckSrc); let tsize = tbox.getSize(new THREE.Vector3());
    const longDim = tsize.x >= tsize.z ? 'x' : 'z';
    const tScale = 8.8 / tsize[longDim]; truckSrc.scale.setScalar(tScale);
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
    truckSrc.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
    const tailMats = [];
    truckSrc.traverse((o) => { if (o.isMesh && /_Tail_/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff2213); o.material.emissiveIntensity = 0.25; tailMats.push(o.material); } });
    const cargoMesh = truckSrc.getObjectByName('CollectionTruck_CargoBox');
    const cargoBB = new THREE.Box3().setFromObject(cargoMesh || orient);
    const cargoC = cargoBB.getCenter(new THREE.Vector3());
    const bedFloorY = Math.max(0.9, cargoBB.min.y + 0.12);
    const bedLocalX = cargoC.x;
    const rearFaceX = cargoBB.min.x;
    // ── rear roll-up door: animate the truck CAD's OWN door meshes ──
    const openH = 1.72, doorBotY = Math.max(0.9, cargoBB.min.y + 0.05);
    const doorMeshes = [];
    truckSrc.traverse((o) => { if (o.isMesh && /_(RearDoor|DoorSlat_)/.test(o.name)) doorMeshes.push(o); });
    const doorPivot = new THREE.Group();
    { const dbb = new THREE.Box3(); doorMeshes.forEach((m) => dbb.expandByObject(m));
      const dc = dbb.getCenter(new THREE.Vector3());
      doorPivot.position.set(dc.x, dbb.max.y, dc.z); bodyG.add(doorPivot);
      doorMeshes.forEach((m) => doorPivot.attach(m));
    }
    // cargo recess: an opening with a floor the cargo rests on, jambs and a dark back wall.
    // Faces tile the doorway without overlapping and sit just proud of the rear skin, so they
    // punch a believable hole instead of being occluded by the solid CargoBox mesh.
    const RW = 2.05, RH = openH, RDy = RH * 0.2, RBz = RW * 0.31;
    const recess = new THREE.Group(); recess.position.set(rearFaceX - 0.015, doorBotY, 0); bodyG.add(recess);
    function quad(pts, col) {
      const g = new THREE.BufferGeometry();
      const v = new Float32Array([...pts[0], ...pts[1], ...pts[2], ...pts[0], ...pts[2], ...pts[3]]);
      g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, side: THREE.DoubleSide }));
      recess.add(m); return m;
    }
    const recessFloor = quad([[0, 0, -RW / 2], [0, 0, RW / 2], [0, RDy, RBz], [0, RDy, -RBz]], 0x4a3d2c);
    quad([[0, RH, -RW / 2], [0, RH, RW / 2], [0, RH - RDy, RBz], [0, RH - RDy, -RBz]], 0x1c1710);
    quad([[0, 0, -RW / 2], [0, RH, -RW / 2], [0, RH - RDy, -RBz], [0, RDy, -RBz]], 0x2a2318);
    quad([[0, 0, RW / 2], [0, RH, RW / 2], [0, RH - RDy, RBz], [0, RDy, RBz]], 0x332b20);
    quad([[0, RDy, -RBz], [0, RDy, RBz], [0, RH - RDy, RBz], [0, RH - RDy, -RBz]], 0x181309);
    const cargoLight = new THREE.PointLight(0xffe9c8, 2.6, 6.5, 1.6);
    cargoLight.position.set(rearFaceX + 1.3, doorBotY + openH * 0.85, 0); bodyG.add(cargoLight);
    // ── garden (set BACK from the road) ─────────────────────────
    const GBX = 13, GBZ = -5.5;
    const soilTex = soilTexture(THREE);
    const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, color: 0x8a7a5f, roughness: 1 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5836, roughness: 0.9 });
    const woodMat2 = new THREE.MeshStandardMaterial({ color: 0x8c6842, roughness: 0.9 });
    function raisedBed(cx, cz, w, d, soilMaterial) {
      const bd = new THREE.Group(); bd.position.set(cx, 0, cz); scene.add(bd);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.5, d - 0.3), soilMaterial); soil.position.y = 0.27; soil.receiveShadow = true; bd.add(soil);
      [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, 1], [w / 2, 0, d, 1]].forEach(([px, pz, len, r], i) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(r ? 0.24 : len, 0.64, r ? len : 0.24), i % 2 ? woodMat : woodMat2); s.position.set(px, 0.32, pz); s.castShadow = true; s.receiveShadow = true; bd.add(s);
        const capw = new THREE.Mesh(new THREE.BoxGeometry(r ? 0.3 : len + 0.1, 0.08, r ? len + 0.1 : 0.3), woodMat2); capw.position.set(px, 0.66, pz); bd.add(capw);
      });
      return bd;
    }
    const GBW = 8.4, GBD = 4.0, soilTopY = 0.5;
    const bed = raisedBed(GBX, GBZ, GBW, GBD, soilMat);
    const bed2Soil = new THREE.MeshStandardMaterial({ map: soilTex, color: 0x4a3a28, roughness: 1 });
    const bed2 = raisedBed(GBX + 1.0, GBZ - 4.3, 6.2, 3.0, bed2Soil);
    // detailed plant factory
    // pre-planted secondary bed
    { const rp = mulberry32(77);
      for (let i = 0; i < 15; i++) { const pl = makeFlower(0.6 + rp() * 0.28, rp() < 0.55, rp() * 1e6); pl.position.set(-2.5 + (i % 5) * 1.05 + (rp() - 0.5) * 0.3, soilTopY + 0.04, -0.85 + Math.floor(i / 5) * 0.9); bed2.add(pl); }
    }
    // ── mulch (forms IN PLACE on the soil — no flying) ──────────
    // mulch (Blender Mulch CAD) — patches form IN PLACE on the soil
    const mounds = [];
    { // patch scale is DERIVED from the clearance to the timber, so a footprint can never overrun the bed
      const protoBB = new THREE.Box3().setFromObject(mulchProto);
      const pSize = protoBB.getSize(new THREE.Vector3());
      const INNER_X = GBW / 2 - 0.15 - 0.24, INNER_Z = GBD / 2 - 0.15 - 0.24; // soil face minus timber
      for (let i = 0; i < 12; i++) {
        const m = mulchProto.clone(true);
        const mx = -GBW / 2 + 1.05 + (i % 6) * ((GBW - 2.1) / 5);
        const mz = -GBD / 2 + 1.3 + Math.floor(i / 6) * (GBD - 2.6);
        // bound by the horizontal circumscribed radius so the fit holds at ANY yaw
        const pRad = Math.hypot(pSize.x, pSize.z) / 2;
        const fitX = (INNER_X - Math.abs(mx)) / pRad;
        const fitZ = (INNER_Z - Math.abs(mz)) / pRad;
        const s = Math.max(0.35, Math.min(1.8 + rf() * 0.6, fitX, fitZ));
        m.position.set(mx, soilTopY + 0.005, mz); m.rotation.y = rf() * 6.28; m.scale.setScalar(0.001); m.visible = false; bed.add(m);
        mounds.push({ m, x: mx, s });
      }
    }
    // pour trickle: short blobs falling from the bag mouth straight down onto soil
    const trickle = [];
    { const cA = mulchProto.getObjectByName('Mulch_Chunk_A');
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group(); const c = cA.clone(true); c.position.set(0, 0, 0); g.add(c);
        const bb = new THREE.Box3().setFromObject(g); const s = bb.getSize(new THREE.Vector3()).length() || 1;
        g.scale.setScalar(0.3 / s); g.visible = false; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); trickle.push(g);
      }
    }
    // ── seedlings (hero bed) ────────────────────────────────────
    const seedlings = [];
    { const rows = 3, cols = 5;
      for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++) {
        const withBloom = rf() < 0.55;
        const g = makeFlower(0.66 + rf() * 0.3, withBloom, rf() * 1e6);
        const px = -GBW / 2 + 1.1 + c2 * ((GBW - 2.2) / (cols - 1)) + (rf() - 0.5) * 0.28;
        const pz = -GBD / 2 + 1.0 + r * ((GBD - 2.0) / (rows - 1)) + (rf() - 0.5) * 0.28;
        g.position.set(px, soilTopY + 0.04, pz); g.scale.setScalar(0.001); g.visible = false; bed.add(g);
        seedlings.push({ g, t0: 24.6 + (r * cols + c2) * 0.14 + rf() * 0.2 });
      }
    }
    // ── hero tree — present from the start ──────────────────────
    fitAndGround(THREE, treeSrc, 6.6, 'y');
    const tree = treeSrc; tree.position.set(GBX + 5.0, 0.05, GBZ - 1.6);
    tree.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(tree);
    // ── garden dressing ─────────────────────────────────────────
    { const fenceMat = new THREE.MeshStandardMaterial({ color: 0xe4ddca, roughness: 0.85 });
      const railZ = GBZ - GBD / 2 - 4.6;
      [0.55, 0.95].forEach((y) => { const r = new THREE.Mesh(new THREE.BoxGeometry(17, 0.1, 0.08), fenceMat); r.position.set(GBX, y, railZ); r.castShadow = true; scene.add(r); });
      for (let x = GBX - 8.5; x <= GBX + 8.5; x += 0.7) { const pk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.2, 0.09), fenceMat); pk.position.set(x, 0.6, railZ); pk.castShadow = true; scene.add(pk); }
    }
    // stepping stones from road to hero bed
    { const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb7b2a4, roughness: 1 });
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), stoneMat); s.scale.set(1, 1, 0.8); s.position.set(GBX - 1.5, 0.05, -2.0 - i * 0.6); s.receiveShadow = true; scene.add(s); }
    }
    // grass patches (Blender GrassPatch CAD) + rocks
    { const rt = mulberry32(51);
      for (let i = 0; i < 80; i++) {
        const tx = -32 + rt() * 60, tz = -2.6 - rt() * 13;
        if (Math.abs(tz) < 2 && tx > -6) continue;
        const p = grassProto.clone(true); p.rotation.y = rt() * 6.28; p.scale.multiplyScalar(1.0 + rt() * 1.3); p.position.set(tx, 0, tz); scene.add(p);
      }
      for (let i = 0; i < 18; i++) { const p = grassProto.clone(true); p.rotation.y = rt() * 6.28; p.scale.multiplyScalar(0.55 + rt() * 0.8); p.position.set(-30 + rt() * 58, 0, 2.4 + rt() * 6); scene.add(p); }
      for (let i = 0; i < 14; i++) { const p = grassProto.clone(true); p.rotation.y = rt() * 6.28; p.scale.multiplyScalar(0.6 + rt() * 0.7); p.position.set(GBX - 10 + rt() * 20, 0, GBZ - GBD / 2 - 0.9 - rt() * 2.8); scene.add(p); }
      const r1 = rocksProto.clone(true); r1.rotation.y = 0.7; r1.position.set(GBX + 7.6, 0, GBZ + GBD / 2 + 1.6); scene.add(r1);
      const r2 = rocksProto.clone(true); r2.scale.multiplyScalar(0.55); r2.rotation.y = 2.4; r2.position.set(GBX - GBW / 2 - 3.8, 0, GBZ - 0.8); scene.add(r2);
      const r3 = rocksProto.clone(true); r3.scale.multiplyScalar(0.4); r3.rotation.y = 4.2; r3.position.set(-8.5, 0, 3.0); scene.add(r3);
    }
    // flower borders + clumps around the hero bed
    const swayFlowers = [];
    { const rb = mulberry32(88);
      const line = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { const fl = makeFlower(0.42 + rb() * 0.24, true, rb() * 1e6); fl.position.set(lerp(x0, x1, i / (n - 1)) + (rb() - 0.5) * 0.2, 0.02, lerp(z0, z1, i / (n - 1)) + (rb() - 0.5) * 0.25); scene.add(fl); swayFlowers.push(fl); } };
      line(GBX - GBW / 2, GBZ - GBD / 2 - 0.7, GBX + GBW / 2, GBZ - GBD / 2 - 0.7, 12);
      line(GBX - GBW / 2 - 0.7, GBZ - GBD / 2, GBX - GBW / 2 - 0.7, GBZ + GBD / 2, 5);
      line(GBX + GBW / 2 + 0.7, GBZ - GBD / 2, GBX + GBW / 2 + 0.7, GBZ + GBD / 2, 5);
      for (let c = 0; c < 3; c++) { const cx = GBX - GBW / 2 - 2.4 + rb() * 1.2, cz = GBZ + (rb() - 0.5) * GBD; for (let k = 0; k < 3; k++) { const fl = makeFlower(0.38 + rb() * 0.22, true, rb() * 1e6); fl.position.set(cx + (rb() - 0.5) * 0.8, 0.02, cz + (rb() - 0.5) * 0.8); scene.add(fl); swayFlowers.push(fl); } }
    }
    // bushes (Blender Bush CAD) + dwarf trees
    { const rd = mulberry32(44);
      function makeBush(sz, seedv) { const r = mulberry32(seedv | 0); const g = new THREE.Group(); const inner = bushProto.clone(true); inner.rotation.y = r() * 6.28; inner.scale.multiplyScalar(sz * (0.9 + r() * 0.2)); g.add(inner); scene.add(g); return g; }
      for (let i = 0; i < 6; i++) { const b = makeBush(1.15 + rd() * 0.5, rd() * 1e6); b.position.set(GBX - 6 + i * 2.5 + (rd() - 0.5), 0, GBZ - GBD / 2 - 1.6 + (rd() - 0.5)); b.rotation.y = rd() * 6.28; }
      makeBush(1.0, 421).position.set(GBX - GBW / 2 - 2.6, 0, GBZ + GBD / 2 + 0.6);
      makeBush(1.25, 422).position.set(GBX + GBW / 2 + 2.6, 0, GBZ + 0.6);
      for (let i = 0; i < 3; i++) { const mt = treeSrc.clone(true); mt.scale.copy(treeSrc.scale).multiplyScalar(0.26 + rd() * 0.1); mt.rotation.y = rd() * 6.28; mt.position.set([GBX - 8.6, GBX + 8.2, GBX + 3.5][i], 0.02, [-8.4, -7.6, -9.6][i]); mt.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(mt); }
    }
    // wheelbarrow near the bed (gardener's), + rake + watering can
    const rake = new THREE.Group();
    { const rMat = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 0.7 });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), rMat); handle.position.y = 0; handle.castShadow = true; rake.add(handle);
      const headM = new THREE.MeshStandardMaterial({ color: 0x555a64, roughness: 0.5, metalness: 0.6 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), headM); bar.position.y = -0.95; rake.add(bar);
      for (let i = 0; i < 6; i++) { const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.01, 0.24, 6), headM); tine.position.set(-0.3 + i * 0.12, -1.06, 0); rake.add(tine); }
      rake.rotation.order = 'YXZ'; rake.visible = false; scene.add(rake);
    }
    bucket.position.set(GBX - 4.5, 0, GBZ + GBD / 2 + 1.15); bucket.rotation.y = 0.5;
    { const can = new THREE.Group(); can.position.set(GBX - 5.4, 0, GBZ + GBD / 2 + 1.0); can.scale.setScalar(0.72); scene.add(can);
      const cMat = new THREE.MeshStandardMaterial({ color: 0x4a8f6a, roughness: 0.5, metalness: 0.3 });
      const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.6, 16), cMat); bd.position.y = 0.32; bd.castShadow = true; can.add(bd);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.8, 10), cMat); sp.rotation.z = -0.9; sp.position.set(0.5, 0.5, 0); sp.castShadow = true; can.add(sp);
      const hd = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16), cMat); hd.position.set(-0.32, 0.55, 0); hd.rotation.y = Math.PI / 2; can.add(hd);
    }
    // ── stage labels ────────────────────────────────────────────
    const labels = [
      { txt: '07 · BAGGING THE MULCH', x: STAX, y: 6.0, z: 3.4, win: [0.3, 6.4] },
      { txt: '08 · LOAD & HAUL', x: -4, y: 4.8, z: 3.0, win: [6.6, 17.2] },
      { txt: '09 · SPREAD & PLANT', x: GBX - 1, y: 5.4, z: -9.5, win: [18.4, 26.5] },
    ].map((L) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(THREE, L.txt, 760, 108), transparent: true, depthWrite: false, opacity: 0 })); sp.scale.set(2.75, 0.39, 1); sp.position.set(L.x, L.y, L.z); scene.add(sp); return { sp, win: L.win }; });
    // ── choreography ────────────────────────────────────────────
    const PARK1 = -11.5, PARK2 = (GBX + GBW / 2 + 1.7) - rearFaceX, DR0 = 12.8, DR1 = 17.4;
    function truckX(tt) { if (tt <= DR0) return PARK1; if (tt >= DR1) return PARK2; return lerp(PARK1, PARK2, smooth((tt - DR0) / (DR1 - DR0))); }
    const W = {
      pulp: [0.6, 3.4], compost: [1.5, 4.2], amend: [2.5, 4.8], fill: [0.6, 5.0], seal: [5.0, 6.0], label: [5.6, 6.4],
      ldWalk1: [6.3, 7.6], ldGrab: [7.6, 8.4], ldCarry: [8.4, 10.9], ldPlace: [10.9, 11.7], ldBack: [11.9, 13.0],
      doorLoad: [8.9, 9.8], doorLoadClose: [11.8, 12.6],
      drive: [DR0, DR1],
      gdWalk1: [17.4, 19.0], doorGarden: [17.8, 18.6], gdTake: [19.0, 19.9], gdCarry: [19.9, 21.2],
      pour: [21.2, 23.8], rake: [23.6, 26.0], sprout: [24.6, 30.2], enrich: [22.4, 30.0],
    };
    const bedRestX = (tt) => truckX(tt) + rearFaceX + 0.9;
    function arc3(P0, P1, u, h) { return [lerp(P0[0], P1[0], u), lerp(P0[1], P1[1], u) + h * Math.sin(Math.PI * u), lerp(P0[2], P1[2], u)]; }
    // camera keys
    const CK = [
      { t: 0, p: [STAX - 3.9, 2.4, 4.6], l: [STAX + 0.15, 1.6, 0.1] },
      { t: 3.4, p: [STAX - 3.4, 2.15, 4.1], l: [STAX + 0.15, 1.5, 0.1] },
      { t: 6.2, p: [STAX - 3.2, 2.0, 4.2], l: [STAX + 0.2, 1.28, 0.1] },
      { t: 8.6, p: [STAX - 2.6, 2.25, 4.7], l: [STAX + 1.4, 1.15, 0] },
      { t: 11.2, p: [STAX - 2.4, 2.35, 4.3], l: [STAX + 2.8, 1.25, 0] },
      { t: 12.9, p: [-9.5, 3.3, 8.2], l: [-11.5, 1.6, 0] },
      { t: 15.2, p: [3.0, 3.7, 9.6], l: [5.0, 1.7, 0] },
      { t: 17.8, p: [8.2, 2.7, 1.5], l: [15.4, 1.4, -2.2] },
      { t: 19.8, p: [9.4, 2.5, 0.9], l: [16.8, 1.25, -2.5] },
      { t: 22.4, p: [8.4, 2.45, 0.7], l: [14.6, 1.2, -2.9] },
      { t: 25.6, p: [7.4, 2.4, 0.9], l: [12.9, 1.1, -3.0] },
      { t: 29.0, p: [5.8, 4.4, 4.8], l: [13.0, 1.1, -3.6] },
      { t: 32, p: [4.2, 6.9, 8.6], l: [13.0, 3.5, -4.0] },
    ];
    let lastSun = -1, skyTex = null;
    const __windU = windU;
    function update(tt, tw) {
      const s = tw.sun == null ? 0.5 : +tw.sun;
      if (Math.abs(s - lastSun) > 0.001) { if (skyTex) skyTex.dispose(); skyTex = skyTexture(THREE, s); scene.background = skyTex; lastSun = s; scene.fog.color.copy(new THREE.Color(0xcadcec).lerp(new THREE.Color(0xf2ddbe), s)); }
      sun.color.setHex(0xffffff).lerp(new THREE.Color(0xffdca6), s); sun.intensity = lerp(1.28, 1.45, s);
      hemi.intensity = lerp(1.14, 1.0, s); renderer.toneMappingExposure = lerp(1.2, 1.31, s);
      __windU.value = tt;
      const showL = tw.showLabels !== false;
      labels.forEach((L) => { L.sp.material.opacity = showL ? (seg(tt, L.win[0], L.win[0] + 0.6) - seg(tt, L.win[1] - 0.6, L.win[1])) : 0; });
      stLabels.forEach((l) => { l.material.opacity = (showL ? 1 : 0) * (seg(tt, 0.3, 0.9) - seg(tt, 5.8, 6.4)); });
      // ── bagging ──
      const bagPos0Y = BAG_SEAT;
      const fu = clamp01((tt - W.fill[0]) / (W.fill[1] - W.fill[0]));
      const fillH = 0.1 + 0.8 * fu;
      bagFill.scale.set(1, Math.max(0.06, fillH), 1); bagFill.visible = tt < W.seal[1];
      fillMats.forEach((m) => m.color.setHex(0xe9e3d2).lerp(new THREE.Color(0x6b563a), smooth(fu)));
      const streamDefs = [W.pulp, W.compost, W.amend];
      const bagStation = tt < W.ldGrab[1];
      streams.forEach((set, si) => {
        const [a, b] = streamDefs[si]; const mouth = hoppers[si].mouth;
        set.forEach((p, i) => {
          const span = (b - a), t0 = a + (i / set.length) * span * 0.9, dur = 0.42; const u = (tt - t0) / dur;
          if (u <= 0 || u >= 1 || !bagStation) { p.visible = false; return; }
          p.visible = true;
          p.position.set(mouth[0] + (rf() - 0.5) * 0.05, lerp(mouth[1] + 0.62, mouth[1] - 0.16, u * u), mouth[2] + (rf() - 0.5) * 0.05);
          p.rotation.set(u * 6, u * 5, u * 4);
        });
      });
      const sealU = seg(tt, W.seal[0], W.seal[1]);
      bagOpen.visible = sealU < 0.5; bagSealed.visible = sealU >= 0.5;
      if (packScreenMat) packScreenMat.emissiveIntensity = 0.2 + 1.5 * (seg(tt, 0.4, 0.9) - seg(tt, 6.0, 6.6));
      if (packLampMat) packLampMat.emissiveIntensity = (tt > W.fill[0] && tt < W.seal[1]) ? 1.6 + 1.2 * Math.sin(tt * 7) : 0;
      // ── truck rear door (open to load, closed to drive, open to unload) ──
      const doorOpen = clamp01(seg(tt, W.doorLoad[0], W.doorLoad[1]) - seg(tt, W.doorLoadClose[0], W.doorLoadClose[1]) + seg(tt, W.doorGarden[0], W.doorGarden[1]) - seg(tt, 25.6, 26.4));
      doorPivot.scale.y = Math.max(0.04, 1 - doorOpen * 0.96);
      cargoLight.intensity = 0.5 + 2.4 * doorOpen;
      // ── truck motion ──
      const tx = truckX(tt); root.position.x = tx;
      const moving = tt > DR0 && tt < DR1;
      bodyG.position.y = moving ? 0.02 * Math.sin(tt * 12) : 0;
      let pitch = 0;
      if (tt > DR0 && tt < DR0 + 0.5) pitch = 0.02 * Math.sin(Math.PI * seg(tt, DR0, DR0 + 0.5));
      else if (tt > DR1 - 0.5 && tt < DR1 + 0.4) pitch = -0.02 * Math.sin(Math.PI * seg(tt, DR1 - 0.5, DR1 + 0.4));
      bodyG.rotation.z = pitch;
      const dist = tx - PARK1; const spinQ = new THREE.Quaternion();
      wheels.forEach((w) => { spinQ.setFromAxisAngle(w.axisVec, -w.sign * dist / wheelR); w.o.quaternion.copy(w.baseQ).multiply(spinQ); });
      tailMats.forEach((m) => { m.emissiveIntensity = 0.3 + (tt > DR1 - 0.6 && tt < DR1 + 0.4 ? 2.4 : 0); });
      // ─── WORKERS + BAG ───
      const rearDoorX = tx + rearFaceX;
      const pourTipPrev = lerp(0.44, 1, clamp01(seg(tt, 21.3, 21.7) - seg(tt, 21.85, 22.15) + seg(tt, 22.5, 22.85) - seg(tt, 22.95, 23.25) + seg(tt, 23.5, 23.8)));
      const HOLD_UP = 0.66, HOLD_FWD = 0.5;
      const LID = [STAX + 2.3, -1.7], LPICK = [STAX - 0.15, 1.15], LDOOR = [PARK1 + rearFaceX - 1.35, 0];
      const bagPlatform = [STAX, BAG_SEAT, STAZ];
      const AISLE = 2.95, ENDX = STAX + 4.4; // open lane in front of the machine / around its +x end
      const bedInside = () => [tx + rearFaceX + 1.75, doorBotY + 0.01, 0.1]; // deep in the cargo box, out of sight
      const idleBob = (w, ph) => { w.torsoPivot.rotation.x = 0.02 * Math.sin(tt * 2 + ph); };
      loader.group.visible = true; loader.group.position.y = 0; loader.torsoPivot.rotation.x = 0;
      if (tt < W.ldWalk1[0]) { place(loader, LID[0], LID[1], faceTo(LID[0], LID[1], STAX, 0)); legsStand(loader); armsSwing(loader, 0); idleBob(loader, 0); }
      else if (tt < W.ldWalk1[1]) walkPath(loader, tt, W.ldWalk1[0], W.ldWalk1[1], [LID, [ENDX, LID[1]], [ENDX, AISLE], [LPICK[0] + 0.9, AISLE], LPICK], faceTo(LID[0], LID[1], ENDX, LID[1]), faceTo(LPICK[0], LPICK[1], STAX, 0));
      else if (tt < W.ldGrab[1]) { const u = seg(tt, W.ldGrab[0], W.ldGrab[1]); place(loader, LPICK[0], LPICK[1], faceTo(LPICK[0], LPICK[1], STAX, 0)); legsStand(loader); const bend = Math.sin(Math.min(1, u) * Math.PI); armsReach(loader, 0.45 + 0.5 * bend); loader.torsoPivot.rotation.x = 0.38 * bend; }
      else if (tt < W.ldCarry[1]) walkPath(loader, tt, W.ldCarry[0], W.ldCarry[1], [LPICK, [LPICK[0], AISLE], [LDOOR[0], AISLE], LDOOR], faceTo(LPICK[0], LPICK[1], LPICK[0], AISLE), Math.PI / 2, true);
      else if (tt < W.ldPlace[1]) { const u = seg(tt, W.ldPlace[0], W.ldPlace[1]); place(loader, LDOOR[0], LDOOR[1], Math.PI / 2); legsStand(loader); armsReach(loader, 0.9); loader.torsoPivot.rotation.x = 0.22 * Math.sin(Math.min(1, u) * Math.PI); }
      else if (tt < W.ldBack[1]) walkPath(loader, tt, W.ldBack[0], W.ldBack[1], [LDOOR, [LDOOR[0], AISLE], [LDOOR[0] - 3.2, AISLE]], Math.PI / 2, 0.6);
      else { place(loader, LDOOR[0] - 3.2, AISLE, 0.6); legsStand(loader); armsSwing(loader, 0); idleBob(loader, 0); }
      const GID = [GBX + 6.2, -2.6], GMID = [17.0, -1.4], GDOOR = [PARK2 + rearFaceX - 1.3, 0.1];
      const bedFrontZ = GBZ + GBD / 2 + 0.42;
      const POUR0 = [GBX + 2.4, bedFrontZ], POUR1 = [GBX - 1.8, bedFrontZ];
      const GEND = [GBX - GBW / 2 - 1.9, bedFrontZ + 0.5];
      gardener.group.visible = true; gardener.group.position.y = 0; gardener.torsoPivot.rotation.x = 0;
      if (tt < W.gdWalk1[0]) { place(gardener, GID[0], GID[1], faceTo(GID[0], GID[1], tx, 0)); legsStand(gardener); armsSwing(gardener, 0); idleBob(gardener, 1); }
      else if (tt < 18.5) walkSeg(gardener, tt, W.gdWalk1[0], 18.5, GID, GMID, faceTo(GID[0], GID[1], tx, 0), null);
      else if (tt < W.gdWalk1[1]) walkSeg(gardener, tt, 18.5, W.gdWalk1[1], GMID, GDOOR, null, Math.PI / 2);
      else if (tt < W.gdTake[1]) { const u = seg(tt, W.gdTake[0], W.gdTake[1]); place(gardener, GDOOR[0], GDOOR[1], Math.PI / 2); legsStand(gardener); armsReach(gardener, 0.9); gardener.torsoPivot.rotation.x = 0.18 * Math.sin(Math.min(1, u) * Math.PI); }
      else if (tt < W.gdCarry[1]) { walkSeg(gardener, tt, W.gdCarry[0], W.gdCarry[1], GDOOR, POUR0, Math.PI / 2, Math.PI, true); const lk = seg(tt, W.pour[0] - 0.45, W.pour[0]); if (lk > 0) armsBlend(gardener, lk, pourTipPrev); }
      else if (tt < W.pour[1]) {
        const spots = [POUR0[0], GBX, POUR1[0]];
        if (tt < 21.9 || (tt >= 22.4 && tt < 23.0) || tt >= 23.45) {
          const sx = tt < 21.9 ? spots[0] : (tt < 23.0 ? spots[1] : spots[2]);
          place(gardener, sx, bedFrontZ, Math.PI); legsStand(gardener); armsTip(gardener, pourTipPrev); gardener.torsoPivot.rotation.x = 0.14 + 0.03 * Math.sin(tt * 3);
        } else if (tt < 22.4) { walkSeg(gardener, tt, 21.9, 22.4, [spots[0], bedFrontZ], [spots[1], bedFrontZ], Math.PI, Math.PI, false); armsTip(gardener, pourTipPrev); }
        else { walkSeg(gardener, tt, 23.0, 23.45, [spots[1], bedFrontZ], [spots[2], bedFrontZ], Math.PI, Math.PI, false); armsTip(gardener, pourTipPrev); }
      }
      else if (tt < W.rake[1]) {
        const rakeArms = () => { const push = Math.sin(tt * 4.2) * 0.3; gardener.larm.sh.rotation.set(-0.7 + push, 0, 0.22); gardener.rarm.sh.rotation.set(-0.7 + push, 0, -0.22); gardener.larm.el.rotation.x = -0.4; gardener.rarm.el.rotation.x = -0.4; };
        if (tt < 24.1) { const b = Math.sin(seg(tt, W.rake[0], 24.1) * Math.PI); place(gardener, POUR1[0], bedFrontZ + 0.15, Math.PI - 0.5); legsStand(gardener); armsReach(gardener, 0.35 + 0.3 * b); gardener.torsoPivot.rotation.x = 0.3 * b; }
        else if (tt < 24.9) { place(gardener, POUR1[0] + 0.5, bedFrontZ + 0.15, Math.PI - 0.5); legsStand(gardener); rakeArms(); gardener.torsoPivot.rotation.x = 0.24; }
        else if (tt < 25.3) walkSeg(gardener, tt, 24.9, 25.3, [POUR1[0] + 0.5, bedFrontZ + 0.15], [GBX - 0.6, bedFrontZ + 0.15], Math.PI - 0.5, Math.PI - 0.5, true);
        else { place(gardener, GBX - 0.6, bedFrontZ + 0.15, Math.PI - 0.5); legsStand(gardener); rakeArms(); gardener.torsoPivot.rotation.x = 0.24; }
      }
      else if (tt < W.rake[1] + 1.0) walkSeg(gardener, tt, W.rake[1], W.rake[1] + 1.0, [GBX - 0.6, bedFrontZ + 0.15], GEND, Math.PI, faceTo(GEND[0], GEND[1], GBX, GBZ));
      else { place(gardener, GEND[0], GEND[1], faceTo(GEND[0], GEND[1], GBX, GBZ)); legsStand(gardener); armsSwing(gardener, 0); idleBob(gardener, 1); }
      // rake prop
      const raking = tt >= W.pour[1] && tt < W.rake[1];
      rake.visible = raking;
      if (raking) {
        const hA = new THREE.Vector3(); gardener.rarm.end.getWorldPosition(hA);
        const hB = new THREE.Vector3(); gardener.larm.end.getWorldPosition(hB);
        const hx = (hA.x + hB.x) / 2, hy = (hA.y + hB.y) / 2, hz = (hA.z + hB.z) / 2;
        rake.position.set(hx, hy, hz);
        // pitch is the SOLVED variable: lands the head on the soil while the grip stays in the hands
        const HEAD_LEN = 1.18, soilTarget = soilTopY + 0.07;
        const cp = Math.max(-1, Math.min(1, (hy - soilTarget) / HEAD_LEN));
        rake.rotation.set(-Math.acos(cp), gardener.group.rotation.y + 0.66, 0.16); // swung out past the hip
      }
      // bag follows hands smoothly — no teleports
      const gripBase = () => handPos(gardener, 'r').add(handPos(gardener)).multiplyScalar(0.5);
      const pourAim = () => new THREE.Vector3(gardener.group.position.x + 0.12, soilTopY + 0.1, bedFrontZ - 1.2);
      const loaderHand = () => { const p = handPos(loader); return [p.x, p.y - BAG_H * 0.5, p.z]; };
      const gardHand = () => { const p = handPos(gardener); return [p.x, p.y - BAG_H * 0.5, p.z]; };
      let bagPos, bagRotX = 0, bagRotZ = 0, bagScaleY = 1, pourTip = 0, bagFromCentre = true, bagSpan = null, bagLift = 1;
      const grabMid = W.ldGrab[0] + (W.ldGrab[1] - W.ldGrab[0]) * 0.45;
      const takeMid = W.gdTake[0] + (W.gdTake[1] - W.gdTake[0]) * 0.3;
      if (tt < grabMid) { bagPos = bagPlatform; bagFromCentre = false; }
      else if (tt < W.ldGrab[1]) { const u = seg(tt, grabMid, W.ldGrab[1]); const h = loaderHand(); bagPos = [lerp(bagPlatform[0], h[0], u), lerp(bagPlatform[1], h[1], u), lerp(bagPlatform[2], h[2], u)]; }
      else if (tt < W.ldPlace[0]) bagPos = loaderHand();
      else if (tt < W.ldPlace[1]) { const u = seg(tt, W.ldPlace[0], W.ldPlace[1]); const h = loaderHand(); const bi = bedInside(); bagPos = [lerp(h[0], bi[0], u), lerp(h[1], bi[1], u) + 0.4 * Math.sin(Math.PI * u), lerp(h[2], bi[2], u)]; }
      else if (tt < takeMid) { bagPos = bedInside(); bagFromCentre = false; }
      else if (tt < W.gdTake[1]) { const u = seg(tt, takeMid, W.gdTake[1]); const h = gardHand(); const bi = bedInside(); bagPos = [lerp(bi[0], h[0], u), lerp(bi[1], h[1], u) + 0.35 * Math.sin(Math.PI * u), lerp(bi[2], h[2], u)]; }
      else if (tt < W.pour[0]) { bagPos = gardHand(); const lk = seg(tt, W.pour[0] - 0.45, W.pour[0]); if (lk > 0) { bagSpan = [gripBase(), pourAim()]; bagLift = lk; } }
      else if (tt < W.pour[1]) { const tip = lerp(0.44, 1, clamp01(seg(tt, 21.3, 21.7) - seg(tt, 21.85, 22.15) + seg(tt, 22.5, 22.85) - seg(tt, 22.95, 23.25) + seg(tt, 23.5, 23.8))); pourTip = tip; bagSpan = [gripBase(), pourAim()]; bagScaleY = lerp(1, 0.58, seg(tt, W.pour[0] + 0.4, W.pour[1])); bagPos = gardHand(); }
      else if (tt < W.rake[1]) { bagFromCentre = true; const u = seg(tt, W.rake[0], W.rake[0] + 0.6); const rest = [GBX - 2.7, 0.18, bedFrontZ + 0.85]; const a1 = [POUR1[0], 1.3, bedFrontZ - 0.62]; bagPos = [lerp(a1[0], rest[0], u), lerp(a1[1], rest[1], u), lerp(a1[2], rest[2], u)]; bagRotX = lerp(-1.75, 0, u); bagRotZ = 1.62 * u; bagRotX = lerp(-1.75, -1.5, u); bagScaleY = lerp(0.58, 0.26, u); }
      else { bagFromCentre = true; const u = seg(tt, W.rake[1], W.rake[1] + 0.35); const rest = [GBX - 2.7, 0.18, bedFrontZ + 0.85]; const h = frontAnchor(gardener, 0.62, 0.4, 0.25); bagPos = [lerp(rest[0], h[0], u), lerp(rest[1], h[1], u), lerp(rest[2], h[2], u)]; bagRotZ = lerp(1.62, 1.25, u); bagScaleY = 0.3; }
      bag.scale.set(1, bagScaleY, 1);
      bag.visible = !(tt > W.ldPlace[1] - 0.02 && tt < takeMid + 0.02); // hidden the whole time it is stowed inside
      if (bagSpan) {
        // both hands hold the BASE face; the bag hangs from there with its mouth aimed at the soil
        const axis = bagSpan[1].clone().sub(bagSpan[0]).normalize();
        const spanQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
        const spanP = bagSpan[0].clone();
        if (bagLift < 1) {
          const hangP = new THREE.Vector3(bagPos[0], bagPos[1] - BAG_H * bagScaleY / 2, bagPos[2]);
          bag.quaternion.copy(new THREE.Quaternion()).slerp(spanQ, bagLift);
          bag.position.copy(hangP).lerp(spanP, bagLift);
        } else { bag.quaternion.copy(spanQ); bag.position.copy(spanP); }
      } else {
        bag.rotation.set(bagRotX, 0, bagRotZ);
        if (bagFromCentre) {
          const off = new THREE.Vector3(0, BAG_H * bagScaleY / 2, 0).applyEuler(bag.rotation);
          bag.position.set(bagPos[0] - off.x, bagPos[1] - off.y, bagPos[2] - off.z);
        } else bag.position.set(bagPos[0], bagPos[1], bagPos[2]);
      }
      bedBags.forEach((bb, i) => { bb.visible = doorOpen > 0.35 && tt > W.ldPlace[1] && tt < W.gdTake[1]; bb.position.set(tx + rearFaceX + 1.75, doorBotY + 0.01, i === 0 ? -0.4 : -0.92); });
      // ── mulch forms in place ──
      // trickle from the bag mouth straight down (only while pouring)
      const pouring = pourTip > 0.55;
      trickle.forEach((tk, i) => {
        if (!pouring) { tk.visible = false; return; }
        const ph = (tt * 2.4 + i * 0.3) % 1; tk.visible = ph < 0.9;
        const gb = gripBase(), ax = pourAim().sub(gb).normalize().multiplyScalar(BAG_H * bagScaleY);
        const mouthA = [gb.x + ax.x, gb.y + ax.y, gb.z + ax.z];
        tk.position.set(mouthA[0] + (rf() - 0.5) * 0.12, lerp(mouthA[1], soilTopY + 0.1, ph), mouthA[2] + (rf() - 0.5) * 0.12);
      });
      // mulch appears only where & when the bag actually pours
      const pourSt = [[POUR0[0], 21.3, 21.9, 2.4], [GBX, 22.5, 23.25, 2.4], [POUR1[0], 23.5, 24.3, 3.6]];
      mounds.forEach((md) => {
        const worldX = GBX + md.x; let on = 0;
        pourSt.forEach(([sx, a2, b2, rad]) => { on += seg(tt, a2 + 0.1, b2) * clamp01(1 - Math.abs(worldX - sx) / rad); });
        on = clamp01(on);
        md.m.visible = on > 0.01; md.m.scale.setScalar(lerp(0.001, md.s, smooth(on)));
      });
      // ── seedlings ──
      seedlings.forEach((sd) => {
        const u = clamp01((tt - sd.t0) / 2.6);
        if (u <= 0) { sd.g.visible = false; return; }
        sd.g.visible = true;
        const os = 1 + 0.1 * Math.sin(Math.PI * smooth(u)); // gentle sprout overshoot
        const gs = smooth(u) * os;
        sd.g.scale.set(lerp(0.001, 1, gs), lerp(0.001, 1, smooth(clamp01(u * 1.12)) * os), lerp(0.001, 1, gs));
        sd.g.rotation.z = 0.04 * Math.sin(tt * 1.5 + sd.t0);
      });
      // ── tree + flower sway (present throughout) ──
      tree.rotation.z = 0.015 * Math.sin(tt * 1.0);
      swayFlowers.forEach((fl, i) => { fl.rotation.z = 0.06 * Math.sin(tt * 1.4 + i); });
      // ── soil enrichment ──
      const enrich = seg(tt, W.enrich[0], W.enrich[1]);
      soilMat.color.setHex(0x8a7a5f).lerp(new THREE.Color(0x3f2f20), enrich);
      mulchMats.forEach((m, i) => m.color.copy(mulchBase[i]).lerp(new THREE.Color(0x4a2f18), 0.88).lerp(new THREE.Color(0x261a0f), enrich * 0.5));
      // ── camera ──
      // Catmull-Rom through the keys: continuous velocity, no per-key hitches
      let k = 0; while (k < CK.length - 2 && tt > CK[k + 1].t) k++;
      const cu = clamp01((tt - CK[k].t) / (CK[k + 1].t - CK[k].t));
      const k0 = Math.max(0, k - 1), k3 = Math.min(CK.length - 1, k + 2);
      const cr = (a, b, c, dd, t2) => { const t3 = t2 * t2, tc = t3 * t2; return 0.5 * (2 * b + (-a + c) * t2 + (2 * a - 5 * b + 4 * c - dd) * t3 + (-a + 3 * b - 3 * c + dd) * tc); };
      const P = [0, 1, 2].map((i) => cr(CK[k0].p[i], CK[k].p[i], CK[k + 1].p[i], CK[k3].p[i], cu));
      const L = [0, 1, 2].map((i) => cr(CK[k0].l[i], CK[k].l[i], CK[k + 1].l[i], CK[k3].l[i], cu));
      camera.position.set(P[0], P[1], P[2]); camera.lookAt(L[0], L[1], L[2]);
      // stage titles ride the lens: forward 4.2m, up 0.95 — always inside the frustum
      { const fwdV = new THREE.Vector3(); camera.getWorldDirection(fwdV);
        const rightV = new THREE.Vector3().crossVectors(fwdV, camera.up).normalize();
        const upV = new THREE.Vector3().crossVectors(rightV, fwdV).normalize();
        const at = (d2, up2, right2) => camera.position.clone().addScaledVector(fwdV, d2).addScaledVector(upV, up2).addScaledVector(rightV, right2);
        // band A (top centre): stage title
        const titleP = at(4.2, 0.95, 0);
        labels.forEach((Lb) => Lb.sp.position.copy(titleP));
        // band B (lower left, >=0.6 clear of band A): ingredient legend
        stLabels.forEach((sp, i) => sp.position.copy(at(4.2, -0.14 - i * 0.3, -1.5)));
      }
      renderer.render(scene, camera);
    }
    function dispose() { renderer.dispose(); }
    return { update, dispose, canvas: renderer.domElement, resize(w, h) { if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  }
  window.__tfBuilders = window.__tfBuilders || {};
  window.__tfBuilders['distribution'] = { D: 32, build: buildWorld };
})();
