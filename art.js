// Lampblack: surfaces and models, all generated in code. Needs three.js r128.
const Art = (() => {
  const T = THREE, M = {}, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
  const col = h => new T.Color(h).convertSRGBToLinear();
  const clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  // ---- tiling noise
  const R = new Float32Array(65536); for (let i = 0; i < 65536; i++) R[i] = Math.random();
  function n2(x, y, px, py = px) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = (((yi % py) + py) % py) * 251, y1 = ((((yi + 1) % py) + py) % py) * 251;
    const a = R[(x0 + y0 + px * 17) & 65535], b = R[(x1 + y0 + px * 17) & 65535], c = R[(x0 + y1 + px * 17) & 65535], d = R[(x1 + y1 + px * 17) & 65535];
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
  }
  function fbm(u, v, f, o) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * n2(u * f, v * f, f); t += a; a *= .5; f *= 2; } return s / t; }

  // fn(u,v) gives [colour, height, roughness, metalness]; the relief becomes a normal map.
  function surf(fn, { size = 512, rep = [1, 1], bump = 3, paint } = {}) {
    const cv = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = size; return c; }), g = cv.map(c => c.getContext('2d'));
    const im = g.map(x => x.createImageData(size, size)), h = new Float32Array(size * size);
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const [c, ht, ro, me] = fn(x / size, y / size), j = i * 4; h[i] = ht;
      im[0].data[j] = c[0] * 255; im[0].data[j + 1] = c[1] * 255; im[0].data[j + 2] = c[2] * 255; im[0].data[j + 3] = 255;
      im[2].data[j] = 255; im[2].data[j + 1] = clamp(ro) * 255; im[2].data[j + 2] = clamp(me) * 255; im[2].data[j + 3] = 255;
    }
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const dx = (h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size]) * bump * size / 128, dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * bump * size / 128, l = Math.hypot(dx, dy, 1), j = i * 4;
      im[1].data[j] = (-dx / l * .5 + .5) * 255; im[1].data[j + 1] = (dy / l * .5 + .5) * 255; im[1].data[j + 2] = (1 / l * .5 + .5) * 255; im[1].data[j + 3] = 255;
    }
    g.forEach((x, i) => x.putImageData(im[i], 0, 0)); if (paint) paint(g[0], size);
    const t = cv.map(c => { const x = new T.CanvasTexture(c); x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(...rep); x.anisotropy = 8; return x; });
    t[0].encoding = T.sRGBEncoding;
    return { map: t[0], normalMap: t[1], roughnessMap: t[2], metalnessMap: t[2], roughness: 1, metalness: 1 };
  }
  function drawTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  const std = o => new T.MeshStandardMaterial({ side: T.DoubleSide, ...o });

  const toolSpot = (w, i) => w === 'me' ? V(.62 + (i % 3) * .48, 0, .8 + Math.floor(i / 3) * .5) : V(-.62 - (i % 3) * .46, 0, -.75 - Math.floor(i / 3) * .42);
  const lampSpot = (w, i) => w === 'me' ? V(-.62 - (i % 3) * .46, 0, .82 + Math.floor(i / 3) * .5) : V(.62 + (i % 3) * .44, 0, -.75 - Math.floor(i / 3) * .42);

  // Shared table: seats in order around the drum, x along the edge and r out from the middle.
  const place = (w, x, r) => w === 'me' ? V(x, 0, r + .1) : w === 'foe' ? V(-x, 0, .1 - r) : w === 'right' ? V(r, 0, .1 - x) : V(-r, 0, .1 + x);
  const seatLamp = (w, i) => place(w, (i - 2.5) * .34, w === 'me' ? 1.13 : .97), seatTool = (w, i) => place(w, (i - 2.5) * .37, w === 'me' ? 1.8 : 1.43);

  function materials() {
    const brassFn = tint => (u, v) => {
      const a = fbm(u, v, 4, 5), b = fbm(u + .37, v + .71, 16, 4), p = smooth(.57, .72, a), s = Math.pow(n2(u * 6, v * 256, 6, 256), 10);
      let c = mix(tint, [tint[0] * .55, tint[1] * .48, tint[2] * .42], smooth(.42, .72, b)); c = mix(c, [.24, .36, .32], p * .5);
      return [c, a * .16 + b * .1 - s * .04, .24 + b * .28 + p * .4 - s * .1, 1 - p * .5];
    };
    M.brass = std(surf(brassFn([.84, .62, .4]), { rep: [2, 1] }));
    M.copper = std({ color: col(0xc8693f), roughness: .3, metalness: 1 });
    M.iron = std(surf((u, v) => { const a = fbm(u, v, 8, 5), r = smooth(.55, .7, fbm(u + .2, v, 4, 4)); return [mix([.25, .28, .28], [.36, .2, .12], r * .8), a * .3, .42 + a * .35 + r * .25, .85 - r * .6]; }));
    M.wall = std({
      ...surf((u, v) => {
        const d = Math.min(u, 1 - u, v, 1 - v), a = fbm(u, v, 4, 5), f = fbm(u + .5, v + .2, 24, 3), run = n2(u * 48, v * 2, 48, 2) * (1 - v * .4);
        let h = a * .12 + f * .05 - smooth(.012, .002, d) * .5, riv = 0;
        const e = .055, q = 10; for (const [p, o] of [[u, v], [v, u]]) for (const c of [e, 1 - e]) { const k = Math.round(o * q - .5) + .5, r = Math.hypot(p - c, o - k / q); if (r < .017) { riv = 1; h += Math.sqrt(1 - (r / .017) ** 2) * .3; } }
        const chip = smooth(.6, .64, a * .6 + f * .4 + (riv ? .06 : 0) + smooth(.05, 0, d) * .05), rust = clamp(smooth(.62, .95, run) * .8 + smooth(.03, 0, d) * .5);
        let c = mix([.15, .33, .33], [.1, .22, .23], f); c = mix(c, [.33, .17, .09], rust * .85); c = mix(c, [.3, .22, .17], chip);
        return [c, h - chip * .05, .5 + f * .2 + rust * .3, .15 + chip * .45];
      }, { size: 1024, rep: [11, 4], bump: 2.2 }), side: T.BackSide
    });
    M.canvas = std(surf((u, v) => {
      const w = Math.sin(u * 2 * PI * 64) * .5 + Math.sin(v * 2 * PI * 64) * .5, a = fbm(u, v, 4, 5), s = smooth(.5, .72, fbm(u + .6, v + .1, 3, 4));
      return [mix(mix([.72, .6, .43], [.52, .42, .29], a), [.36, .31, .23], s * .4), w * .05 + a * .2, .92, 0];
    }, { rep: [3, 2] }));
    M.leather = std(surf((u, v) => { const a = fbm(u, v, 24, 3), b = fbm(u, v, 5, 4); return [mix([.4, .17, .12], [.2, .08, .06], b * .8 + a * .3), Math.abs(a - .5) * .5, .45 + b * .35, 0]; }));
    M.wood = std(surf((u, v) => { const g = fbm(u * 1, v, 3, 3), k = n2(u * 6 + g * 5, v * 90, 6, 90) * .6 + n2(u * 12, v * 180, 12, 180) * .4; return [mix([.33, .15, .08], [.15, .06, .035], k), k * .12, .3 + k * .25, 0]; }, { rep: [1, 1] }));
    M.felt = std(surf((u, v) => {
      const w = Math.sin(u * 1024 * PI / 3) * Math.sin(v * 1024 * PI / 3), a = fbm(u, v, 5, 5), f = fbm(u, v, 90, 2), r = Math.hypot(u - .5, v - .5) * 2;
      return [mix(mix([.36, .13, .23], [.21, .07, .14], a + (f - .5) * .5), [.13, .06, .07], smooth(.6, 1, r) * .55), w * .008 + f * .13 + a * .1, .95, 0];
    }, { size: 1024, bump: 1.6, paint: paintTable }));
    M.duelMap = M.felt.map; M.sharedMap = new T.CanvasTexture(M.sharedCloth); M.sharedMap.encoding = T.sRGBEncoding; M.sharedMap.anisotropy = 8;
    M.bone = std({ color: 0xffffff, vertexColors: true, roughness: .32 });
    M.red = std({ color: col(0xa8281c), roughness: .35, metalness: .15 });
    M.rope = std(surf((u, v) => { const s = Math.sin((u * 40 + v * 3) * 2 * PI) * .5 + .5, a = fbm(u, v, 16, 3); return [mix([.36, .27, .16], [.68, .55, .36], s * .7 + a * .3), s * .3 + a * .15, .9, 0]; }));
    M.kelp = std(surf((u, v) => { const a = fbm(u, v, 8, 4), s = Math.sin(v * 2 * PI * 6) * .5 + .5; return [mix([.16, .27, .07], [.4, .48, .13], a * .7 + s * .3), a * .3 + s * .1, .28 + a * .3, 0]; }));
    M.steel = std({ color: col(0xc3cbca), roughness: .22, metalness: 1 }); M.dark = std({ color: col(0x0b1212), roughness: .7, metalness: .3 });
    M.lead = std({ color: col(0x7c8488), roughness: .5, metalness: .8 }); M.salt = std({ color: col(0xf2efe6), roughness: .7, flatShading: true });
    M.pearl = new T.MeshPhysicalMaterial({ color: col(0xf5e6dc), roughness: .22, clearcoat: 1, clearcoatRoughness: .1 }); M.cork = std({ color: col(0xa67a4b), roughness: .95 });
    const glass = (c, opacity, o = {}) => new T.MeshPhysicalMaterial({ color: col(c), roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity, depthWrite: false, envMapIntensity: 2.2, ...o });
    M.glass = glass(0xcdeee6, .16); M.lens = glass(0x9fd8d2, .13, { envMapIntensity: 3 }); M.hotGlass = glass(0xff6a44, .4, { emissive: col(0xff3a14), emissiveIntensity: .7 }); M.coldGlass = glass(0xc8dcd8, .34);
    M.visor = glass(0x9fd8d2, .05, { envMapIntensity: .9 }); M.water = glass(0x2aa7b5, .75, { emissive: col(0x0d5560) });
    M.filament = new T.MeshBasicMaterial({ color: new T.Color(6, 1.6, .5) }); M.ash = std({ color: col(0x5a6462), roughness: 1 });
    M.wick = std({ color: col(0xe9ddc0), roughness: 1 }); M.eye = std({ color: col(0x050607), roughness: .08 });
    M.shadow = new T.MeshBasicMaterial({ map: radial('0,0,0', .85), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    M.glowTex = radial('255,255,255', 1);
  }
  function radial(rgb, a) { return drawTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(${rgb},${a * Math.pow(1 - i / 8, 2.2)})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); }

  // Stitched markings: a compass, a berth for each lamp and each tool, a few old stains.
  function paintTable(g, S) {
    const p = (x, z) => [(x / 2.3 * .5 + .5) * S, ((z - .1) / 2.3 * .5 + .5) * S], k = S / 4.6, c = S / 2;
    const gold = a => `rgba(222,170,96,${a})`, circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const x = Math.random() * S, y = Math.random() * S, r = 14 + Math.random() * 26; g.strokeStyle = 'rgba(20,6,8,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, Math.random() * 6, Math.random() * 6 + 4); g.stroke(); g.fillStyle = 'rgba(20,6,8,.1)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = gold(.75); g.lineWidth = 3; circ(c, c, S * .465); g.lineWidth = 1.4; circ(c, c, S * .45); circ(c, c, S * .425);
    for (let i = 0; i < 120; i++) { const a = i / 120 * 2 * PI, r = i % 10 ? .437 : .428; g.lineWidth = i % 10 ? 1 : 2.4; g.beginPath(); g.moveTo(c + Math.cos(a) * S * r, c + Math.sin(a) * S * r); g.lineTo(c + Math.cos(a) * S * .45, c + Math.sin(a) * S * .45); g.stroke(); }
    const [mx, my] = p(0, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, L = (i % 4 ? i % 2 ? .62 : .78 : 1.02) * k; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a + s * .16) * L * .55, my + Math.sin(a + s * .16) * L * .55); g.lineTo(mx + Math.cos(a) * L, my + Math.sin(a) * L); g.closePath(); g.fillStyle = s > 0 ? gold(.5) : 'rgba(30,8,14,.5)'; g.fill(); g.lineWidth = 1; g.strokeStyle = gold(.5); g.stroke(); } }
    g.strokeStyle = gold(.7); g.lineWidth = 1.6; circ(mx, my, .6 * k); circ(mx, my, .64 * k);
    // Two printings of the cloth: one for a duel, one for a full table.
    const c2 = document.createElement('canvas'); c2.width = c2.height = S; const g2 = c2.getContext('2d'); g2.drawImage(g.canvas, 0, 0); M.sharedCloth = c2;
    const berth = (g, a, b, x, y, z) => { const q = .19 * k * z; g.strokeStyle = gold(.6); g.lineWidth = 1.6; const ci = r => { g.beginPath(); g.arc(x, y, r * k * z, 0, 7); g.stroke(); }; ci(.175); g.setLineDash([3, 4]); ci(.195); g.strokeRect(a - q * 1.05, b - q * 1.05, q * 2.1, q * 2.1); g.setLineDash([]); g.strokeRect(a - q * .92, b - q * .92, q * 1.84, q * 1.84); };
    const at = q => p(q.x, q.z);
    for (const w of ['me', 'foe', 'left', 'right']) for (let i = 0; i < 6; i++) { if (w === 'me' || w === 'foe') berth(g, ...at(toolSpot(w, i)), ...at(lampSpot(w, i)), 1); berth(g2, ...at(seatTool(w, i)), ...at(seatLamp(w, i)), .8); }
  }

  // ---- geometry helpers
  const lat = (pts, seg = 40, sharp = true) => { const a = []; pts.forEach(([r, y], i) => { a.push(new T.Vector2(Math.max(r, .00001), y)); if (sharp && i && i < pts.length - 1) a.push(new T.Vector2(Math.max(r, .00001), y)); }); return new T.LatheGeometry(a, seg); };
  const curve = (pts, n = 24) => new T.SplineCurve(pts.map(p => new T.Vector2(...p))).getPoints(n).map(p => [p.x, p.y]);
  const cyl = (a, b, h, seg = 32) => { const e = Math.min(.014, h * .2, a * .3 + .002); return lat([[0, -h / 2], [b - e, -h / 2], [b, -h / 2 + e], [a, h / 2 - e], [a - e, h / 2], [0, h / 2]], seg); };
  const cap = (r, l, seg = 14) => { const p = []; for (let i = 0; i <= 6; i++) p.push([Math.sin(i / 6 * PI / 2) * r, -l / 2 - Math.cos(i / 6 * PI / 2) * r]); for (let i = 0; i <= 6; i++) p.push([Math.cos(i / 6 * PI / 2) * r, l / 2 + Math.sin(i / 6 * PI / 2) * r]); return lat(p, seg, false); };
  const ring = (r, t, seg = 48, arc = 2 * PI) => new T.TorusGeometry(r, t, 12, seg, arc), ball = (r, s = 24) => new T.SphereGeometry(r, s, Math.round(s * .7));
  const tube = (pts, r, n = 40, s = 10) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), n, r, s);
  const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
  const hex = s => flat(new T.CylinderGeometry(s, s, s * .9, 6));
  const mesh = (geo, m, x = 0, y = 0, z = 0, p, rot) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); if (p) p.add(o); return o; };
  function bend(geo, fn) { const p = geo.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }

  // Joins every static mesh that shares a material, so detail stays cheap to draw.
  function bake(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), out = new T.Group();
    g.traverse(o => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); by.get(o.material).push(q); } });
    for (const [m, list] of by) {
      const b = new T.BufferGeometry();
      for (const k of ['position', 'normal', 'uv', ...(m.vertexColors ? ['color'] : [])]) { const size = k === 'uv' ? 2 : 3, a = new Float32Array(list.reduce((s, q) => s + q.attributes[k].array.length, 0)); let o = 0; for (const q of list) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } b.setAttribute(k, new T.BufferAttribute(a, size)); }
      const o = new T.Mesh(b, m); o.castShadow = !m.transparent && !m.isMeshBasicMaterial; o.receiveShadow = !m.transparent; if (m.transparent) o.renderOrder = 2; if (m === M.shadow) o.renderOrder = 1; out.add(o);
    }
    return out;
  }
  const blob = (g, w, d = w) => { const o = mesh(new T.PlaneGeometry(w, d), M.shadow, 0, .004, 0, g, [-PI / 2, 0, 0]); return o; };
  const boltRing = (g, r, n, y, s, m = M.brass) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; mesh(hex(s), m, Math.cos(a) * r, y, Math.sin(a) * r, g, [0, a, 0]); mesh(ball(s * .5, 8), m, Math.cos(a) * r, y + s * .4, Math.sin(a) * r, g); } };

  function conch() {
    const N = 130, K = 18, p = [], c = [], uv = [], ix = [], a = col(0xd9bd98), b = col(0x9c4632), t = new T.Color();
    for (let i = 0; i <= N; i++) { const th = i / N * 6 * PI, q = .15 * Math.exp(.17 * (th - 6 * PI)), lip = 1 + smooth(.93, 1, i / N) * .5; for (let j = 0; j <= K; j++) { const f = j / K * 2 * PI, rr = q * .8 * lip * (1 + .05 * Math.sin(th * 7)), d = q * .75 + Math.cos(f) * rr; p.push(Math.cos(th) * d, -q * 1.7 + Math.sin(f) * rr * 1.25, Math.sin(th) * d); uv.push(i / N, j / K); t.copy(a).lerp(b, clamp(.5 + .5 * Math.sin(f * 3 + th * 1.5) - .25 + smooth(.94, 1, i / N) * .6)); c.push(t.r, t.g, t.b); if (i < N && j < K) { const x = i * (K + 1) + j; ix.push(x, x + 1, x + K + 1, x + 1, x + K + 2, x + K + 1); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }

  const makers = {
    shell(g) { const c = conch(); c.center(); mesh(c, M.bone, 0, .115, 0, g, [.3, .5, 1.25]).scale.setScalar(.72); },
    line(g) {
      mesh(cyl(.15, .15, .025), M.wood, -.03, .013, 0, g); mesh(cyl(.15, .15, .025), M.wood, -.03, .187, 0, g); mesh(cyl(.05, .05, .24), M.brass, -.03, .12, 0, g);
      for (let i = 0; i < 6; i++) mesh(ring(.105, .0145, 40), M.rope, -.03, .04 + i * .024, 0, g, [PI / 2, 0, 0]);
      mesh(tube([[.06, .1, .06], [.13, .03, .09], [.17, .02, .02], [.17, .05, -.03]], .008), M.rope, 0, 0, 0, g); mesh(lat(curve([[.008, .1], [.02, .08], [.045, .02], [.04, -.02], [0, -.035]]), 24, false), M.lead, .17, .04, -.09, g, [-1.4, 0, 0]); mesh(ring(.016, .005, 16), M.brass, .17, .055, .01, g);
    },
    valve(g) {
      mesh(lat([[0, 0], [.12, 0], [.125, .008], [.125, .03], [.07, .035], [.055, .05], [.055, .09], [.075, .1], [.075, .125], [.035, .14], [.025, .2], [0, .2]]), M.brass, 0, 0, 0, g); boltRing(g, .1, 6, .036, .014, M.steel);
      mesh(ring(.125, .017, 48), M.red, 0, .205, 0, g, [PI / 2, 0, 0]); for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5; mesh(cap(.011, .1, 8), M.red, Math.cos(a) * .065, .205, Math.sin(a) * .065, g, [PI / 2, 0, PI / 2 - a]); } mesh(hex(.026), M.brass, 0, .215, 0, g);
      mesh(cyl(.04, .04, .1), M.brass, .09, .075, 0, g, [0, 0, PI / 2]); mesh(cyl(.055, .055, .02), M.brass, .145, .075, 0, g, [0, 0, PI / 2]);
    },
    tide(g) {
      mesh(lat([[0, 0], [.12, 0], [.12, .015], [.08, .03], [.05, .035], [.065, .06], [0, .06]]), M.brass, 0, 0, 0, g); mesh(ball(.112, 32), M.lens, 0, .165, 0, g);
      for (const s of [0, PI]) { const p = []; for (let i = 0; i <= 14; i++) { const a = s + i * .5, r = .02 + i * .0048; p.push([Math.cos(a) * r, .09 + i * .0105, Math.sin(a) * r]); } mesh(tube(p, .014, 60, 8), M.water, 0, 0, 0, g); }
      mesh(ring(.118, .007), M.brass, 0, .165, 0, g, [PI / 2, 0, 0]); mesh(ring(.118, .007), M.brass, 0, .165, 0, g); mesh(ball(.016), M.brass, 0, .285, 0, g);
    },
    salt(g) {
      mesh(lat(curve([[.0, .004], [.09, .004], [.1, .03], [.1, .14], [.06, .185], [.055, .215], [.066, .225]]), 32, false), M.glass, 0, 0, 0, g); mesh(cyl(.056, .05, .06), M.cork, 0, .23, 0, g); mesh(ring(.06, .008), M.rope, 0, .195, 0, g, [PI / 2, 0, 0]);
      for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt((i % 23) / 23) * .075; mesh(new T.BoxGeometry(.03, .03, .03), M.salt, Math.cos(a) * r, .025 + Math.floor(i / 23) * .04 + (i % 3) * .008, Math.sin(a) * r, g, [i, i * 2, i * 3]); }
      for (let i = 0; i < 5; i++) mesh(new T.BoxGeometry(.018, .018, .018), M.salt, .12 + (i % 2) * .03, .01, -.04 + i * .025, g, [0, i, 0]);
    },
    key(g) {
      mesh(cap(.02, .2), M.brass, .06, .035, 0, g, [0, 0, PI / 2]); mesh(cyl(.034, .034, .05), M.brass, .17, .035, 0, g, [0, 0, PI / 2]); mesh(cyl(.017, .017, .052, 4), M.dark, .172, .035, 0, g, [0, 0, PI / 2]); for (const x of [-.02, 0, .12]) mesh(ring(.022, .007, 20), M.brass, x, .035, 0, g, [0, PI / 2, 0]);
      for (const s of [-1, 1]) { mesh(ring(.055, .017, 32), M.brass, -.09, .035, s * .058, g, [PI / 2, 0, 0]); mesh(ball(.018), M.brass, -.145, .035, s * .1, g); } mesh(ball(.03), M.brass, -.055, .035, 0, g);
    },
    knot(g) { mesh(new T.TorusKnotGeometry(.09, .028, 160, 12), M.kelp, 0, .085, 0, g, [1.35, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * 1.05, q = bend(new T.PlaneGeometry(.055, .22, 4, 10), v => { v.x *= 1 - (v.y / .13) ** 2 * .8; v.z = Math.sin(v.y * 30 + i) * .014; }); const o = mesh(q, M.kelp, Math.cos(a) * .14, .022, Math.sin(a) * .13, g); o.rotation.set(-PI / 2, 0, PI / 2 - a + .5, 'YXZ'); } },
    boots(g) {
      for (const s of [-1, 1]) { const b = new T.Group(); b.position.x = s * .078; b.rotation.y = -s * .12; g.add(b); mesh(lat(curve([[.045, .04], [.05, .1], [.056, .17], [.062, .25]]), 24, false), M.leather, 0, 0, -.045, b); mesh(ring(.061, .009, 24), M.dark, 0, .25, -.045, b, [PI / 2, 0, 0]); mesh(cyl(.057, .057, .004), M.dark, 0, .238, -.045, b); const f = mesh(ball(.06), M.leather, 0, .045, .035, b); f.scale.set(.92, .72, 1.6); const h = mesh(ball(.055), M.leather, 0, .05, -.05, b); h.scale.set(.95, .95, 1); const q = mesh(cyl(.062, .062, .022), M.dark, 0, .012, .025, b); q.scale.set(.95, 1, 1.75); mesh(new T.BoxGeometry(.075, .03, .06), M.dark, 0, .015, -.07, b); mesh(ring(.054, .006, 24), M.brass, 0, .125, -.045, b, [PI / 2, 0, 0]); mesh(new T.BoxGeometry(.022, .022, .008), M.brass, 0, .125, .012, b); }
    },
    wick(g) {
      mesh(lat([[0, 0], [.1, 0], [.105, .01], [.1, .03], [.06, .04], [.06, .07], [.085, .085], [.085, .11], [.035, .135], [0, .135]]), M.brass, 0, 0, 0, g); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; mesh(cap(.006, .035, 6), M.brass, Math.cos(a) * .073, .13, Math.sin(a) * .073, g, [0, -a, -.2]); }
      mesh(new T.BoxGeometry(.05, .1, .014), M.wick, 0, .17, 0, g); mesh(new T.BoxGeometry(.05, .016, .0145), M.dark, 0, .222, 0, g); mesh(cap(.007, .06, 8), M.brass, .1, .06, 0, g, [0, 0, PI / 2]); mesh(cyl(.026, .026, .014), M.brass, .145, .06, 0, g, [0, 0, PI / 2]);
    },
    hook(g) {
      mesh(lat(curve([[.0, -.15], [.02, -.148], [.026, -.1], [.018, -.02], [.022, .05], [.016, .07]]), 20, false), M.wood, -.09, .03, 0, g, [0, 0, -PI / 2]); mesh(cyl(.024, .024, .05), M.brass, 0, .03, 0, g, [0, 0, PI / 2]);
      const k = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, .03, 0), V(.09, .03, 0), V(.15, .035, .012), V(.175, .04, .06), V(.14, .04, .105), V(.09, .045, .1), V(.075, .05, .075)]), 50, .0125, 10), p = k.attributes.position, u = k.attributes.uv; const c = new T.CatmullRomCurve3([V(0, .03, 0), V(.09, .03, 0), V(.15, .035, .012), V(.175, .04, .06), V(.14, .04, .105), V(.09, .045, .1), V(.075, .05, .075)]);
      for (let i = 0; i < p.count; i++) { const t = u.getX(i), s = 1 - smooth(.72, 1, t) * .95, q = c.getPointAt(Math.min(1, t)); p.setXYZ(i, q.x + (p.getX(i) - q.x) * s, q.y + (p.getY(i) - q.y) * s, q.z + (p.getZ(i) - q.z) * s); } mesh(k, M.steel, 0, 0, 0, g);
    },
    screw(g) {
      mesh(lat(curve([[0, 0], [.05, .005], [.055, .05], [.045, .1], [.02, .13], [0, .135]]), 32, false), M.brass, 0, .02, 0, g); mesh(cyl(.075, .08, .025), M.steel, 0, .0125, 0, g);
      for (let i = 0; i < 3; i++) { const b = bend(new T.SphereGeometry(.075, 24, 16), v => { const n = v.x / .075; v.z *= 1.15 * (1 - Math.max(0, n) * .35) * (n < 0 ? 1 + n * .55 : 1); v.x = v.x * 1.35 + .125; v.y *= .07; v.y += v.z * .75; v.z += v.x * v.x * 1.2; }); mesh(b, M.brass, 0, .085, 0, g, [0, i * 2 * PI / 3, 0]); }
      mesh(ring(.052, .006, 32), M.brass, 0, .035, 0, g, [PI / 2, 0, 0]);
    },
  };
  const made = {};
  function tool(k) {
    if (!made[k]) { const g = new T.Group(); makers[k](g); blob(g, .46); made[k] = bake(g); const h = mesh(new T.BoxGeometry(.36, .3, .36), M.dark, 0, .14, 0, made[k]); h.visible = false; }
    return made[k].clone();
  }
  function capsule(hot) {
    const id = hot ? 'hot' : 'cold';
    if (!made[id]) {
      const g = new T.Group(), end = [[0, 0], [.066, 0], [.074, .008], [.074, .022], [.066, .028], [.066, .034], [.074, .04], [.074, .05], [.05, .055], [0, .055]]; mesh(lat(end, 28), M.brass, 0, 0, 0, g); mesh(lat(end, 28), M.brass, 0, .27, 0, g, [PI, 0, 0]); mesh(cyl(.02, .02, .02), M.copper, 0, .277, 0, g);
      mesh(lat(curve([[.058, .045], [.066, .07], [.066, .2], [.058, .225]]), 28, false), hot ? M.hotGlass : M.coldGlass, 0, 0, 0, g);
      if (hot) { const p = []; for (let i = 0; i <= 50; i++) p.push([Math.cos(i * .75) * .02, .06 + i * .003, Math.sin(i * .75) * .02]); mesh(tube(p, .005, 160, 6), M.filament, 0, 0, 0, g); } else { mesh(cyl(.054, .056, .035), M.ash, 0, .068, 0, g); for (const y of [.09, .19]) mesh(cap(.004, .04, 6), M.iron, 0, y, 0, g); }
      blob(g, .3); made[id] = bake(g);
    }
    return made[id].clone();
  }
  function lampModel() {
    if (!made.lamp) {
      const g = new T.Group(); mesh(lat([[0, 0], [.145, 0], [.155, .01], [.155, .03], [.14, .04], [.115, .05], [.105, .075], [.105, .1], [.125, .115], [.125, .145], [.09, .155], [.05, .165], [.03, .19], [0, .19]]), M.brass, 0, 0, 0, g); boltRing(g, .13, 8, .043, .009, M.brass);
      mesh(lat(curve([[.08, .155], [.112, .22], [.108, .3], [.07, .4]]), 32, false), M.glass, 0, 0, 0, g); mesh(lat([[.078, .395], [.1, .395], [.106, .405], [.1, .42], [.066, .44], [.06, .47], [.074, .478], [.074, .488], [.04, .505], [0, .51]]), M.brass, 0, 0, 0, g);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, C = Math.cos(a), S = Math.sin(a); mesh(tube([[C * .118, .14, S * .118], [C * .13, .23, S * .13], [C * .124, .32, S * .124], [C * .095, .41, S * .095]], .0055, 20, 6), M.brass, 0, 0, 0, g); } mesh(ring(.128, .005), M.brass, 0, .27, 0, g, [PI / 2, 0, 0]);
      mesh(ring(.038, .007, 24), M.brass, 0, .54, 0, g); mesh(cap(.006, .05, 6), M.brass, .13, .13, 0, g, [0, 0, PI / 2]); mesh(cyl(.02, .02, .012), M.brass, .17, .13, 0, g, [0, 0, PI / 2]); mesh(new T.BoxGeometry(.03, .025, .01), M.wick, 0, .2, 0, g); blob(g, .48); made.lamp = bake(g);
    }
    return made.lamp.clone();
  }
  const flameGeo = () => lat(curve([[0, 0], [.024, .02], [.03, .045], [.016, .09], [0, .14]]), 16, false);

  function dial(label, max) {
    const g = new T.Group(), face = drawTex(256, 256, x => {
      x.fillStyle = '#e9dcbd'; x.fillRect(0, 0, 256, 256); const r = x.createRadialGradient(128, 128, 30, 128, 128, 128); r.addColorStop(0, 'rgba(120,80,30,0)'); r.addColorStop(1, 'rgba(90,50,15,.6)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.strokeStyle = x.fillStyle = '#231710'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i <= 40; i++) { const a = (i / 40 * 1.5 + .75) * PI; x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); x.lineTo(Math.cos(a) * (i % 5 ? 95 : 86), Math.sin(a) * (i % 5 ? 95 : 86)); x.stroke(); if (i % 10 === 0) { x.font = 'bold 22px Georgia'; x.fillText(String(max * i / 40), Math.cos(a) * 66, Math.sin(a) * 66); } }
      x.strokeStyle = '#a3261a'; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 110, 1.95 * PI, 2.25 * PI); x.stroke(); x.font = 'italic 19px Georgia'; x.fillText(label, 0, 46);
    });
    mesh(new T.CircleGeometry(.2, 40), std({ map: face, roughness: .7 }), 0, 0, .03, g); const b = new T.Group(); mesh(lat([[0, -.05], [.22, -.05], [.24, -.03], [.24, .04], [.225, .06], [.2, .06], [.2, .02]]), M.brass, 0, 0, 0, b, [PI / 2, 0, 0]); boltRing(b, .222, 0, 0, .01); g.add(bake(b));
    const n = new T.Group(); n.position.z = .042; const q = mesh(new T.ConeGeometry(.012, .16, 4), M.dark, 0, .06, 0, n); q.scale.z = .3; mesh(cyl(.02, .02, .016), M.brass, 0, 0, 0, n, [PI / 2, 0, 0]); g.add(n); mesh(new T.SphereGeometry(.42, 24, 8, 0, 2 * PI, 0, .49), M.lens, 0, 0, -.32, g, [PI / 2, 0, 0]).renderOrder = 3; g.userData.needle = n; return g;
  }
  const plate = (w, h, lines) => std({ map: drawTex(512, Math.round(512 * h / w), (x, W, H) => { x.fillStyle = '#b98a45'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? '60,35,10' : '255,225,160'},.12)`; x.fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 60, 1); } x.strokeStyle = '#3a220c'; x.lineWidth = 8; x.strokeRect(16, 16, W - 32, H - 32); x.fillStyle = '#2b1707'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach(([t, s, y]) => { x.font = `bold ${s}px Rockwell, Georgia, serif`; x.fillText(t, W / 2, H * y); }); }), roughness: .7, metalness: .1, color: 0x8a8a8a, envMapIntensity: .4 });

  function fish() {
    const skin = drawTex(512, 256, (x, w, h) => {
      const r = x.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#fff0b8'); r.addColorStop(.35, '#e8b06a'); r.addColorStop(.7, '#9a5bb8'); r.addColorStop(1, '#5a34a0'); x.fillStyle = r; x.fillRect(0, 0, w, h);
      for (let y = 0; y < 20; y++) for (let i = 0; i < 34; i++) { x.strokeStyle = 'rgba(50,20,80,.5)'; x.fillStyle = 'rgba(255,225,190,.2)'; x.lineWidth = 1.6; x.beginPath(); x.arc((i + (y % 2) / 2) * 16, 62 + y * 10, 8, 0, PI); x.stroke(); x.fill(); }
      for (let i = 0; i < 70; i++) { x.fillStyle = i % 3 ? 'rgba(45,18,80,.6)' : 'rgba(255,240,180,.75)'; x.beginPath(); x.arc(Math.random() * w, 80 + Math.random() * 160, 2 + Math.random() * 5, 0, 7); x.fill(); }
    });
    const body = std({ map: skin, roughness: .28, emissive: new T.Color(1, 1, 1), emissiveMap: skin, emissiveIntensity: .55 }), g = new T.Group();
    const p = []; for (let i = 0; i <= 28; i++) { const t = i / 28; p.push([.105 * Math.pow(Math.sin(PI * Math.pow(t, 1.18)), .75) + (1 - t) * .018 * (t > 0 ? 1 : 0), (t - .5) * .4]); }
    const bg = lat(p, 28, false); bg.rotateZ(-PI / 2); const b = mesh(bg, body, 0, 0, 0, g); b.scale.z = .58;
    const finM = std({ color: col(0xb98be0), transparent: true, opacity: .82, roughness: .35, emissive: col(0x7d48c8), emissiveIntensity: .5, depthWrite: false });
    const fin = (pts, n = 9) => { const s = new T.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(q => new T.Vector2(...q))); return new T.ShapeGeometry(s, n); };
    const tail = new T.Group(); tail.position.x = -.185; g.add(tail); mesh(fin([[0, 0], [-.07, .08], [-.18, .14], [-.15, .05], [-.12, 0], [-.15, -.05], [-.18, -.14], [-.07, -.08], [0, 0]], 6), finM, 0, 0, 0, tail);
    for (let i = -3; i <= 3; i++) mesh(cap(.0022, .1, 5), body, -.075, i * .022, 0, tail, [0, 0, PI / 2 - i * .19]);
    mesh(fin([[.07, .08], [.02, .165], [-.07, .15], [-.13, .1], [-.1, .055], [.07, .08]]), finM, 0, 0, 0, g); mesh(fin([[0, -.08], [-.05, -.15], [-.1, -.12], [-.08, -.06], [0, -.08]]), finM, 0, 0, 0, g);
    const side = []; for (const s of [-1, 1]) { const f = new T.Group(); f.position.set(.05, -.025, s * .052); g.add(f); mesh(fin([[0, .015], [-.06, .03], [-.1, -.01], [-.06, -.04], [0, -.015], [0, .015]]), finM, 0, 0, 0, f); side.push(f); mesh(ball(.027, 18), M.pearl, .128, .022, s * .036, g); mesh(ball(.019, 16), M.eye, .134, .022, s * .049, g); mesh(ball(.005, 8), new T.MeshBasicMaterial({ color: new T.Color(3, 3, 3) }), .141, .031, s * .066, g); }
    g.traverse(o => { if (o.isMesh && o.material.transparent) o.renderOrder = 1; }); mesh(tube([[.1, .07, 0], [.15, .15, 0], [.22, .15, 0], [.235, .11, 0]], .0045, 24, 6), body, 0, 0, 0, g); mesh(ball(.02, 14), new T.MeshBasicMaterial({ color: new T.Color(3.4, 2.6, .8) }), .236, .1, 0, g); g.userData = { tail, side, body }; return g;
  }

  // The other two crew: a lantern jelly and a small octopus.
  function jelly() {
    const g = new T.Group(), body = std({ color: col(0xffc9a0), transparent: true, opacity: .72, roughness: .15, emissive: col(0xff8a4a), emissiveIntensity: .55, depthWrite: false });
    const bell = new T.Group(); g.add(bell); mesh(lat(curve([[.13, -.03], [.15, .0], [.135, .07], [.08, .125], [0, .14]]), 40, false), body, 0, 0, 0, bell); mesh(ball(.055, 20), new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.1, .4) }), 0, .05, 0, bell);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; mesh(ball(.008, 8), body, Math.cos(a) * .14, -.03, Math.sin(a) * .14, bell); }
    const legs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, l = .16 + (i % 3) * .05, p = []; for (let j = 0; j <= 6; j++) p.push([Math.cos(a) * .09 + Math.sin(j * 1.3 + i) * .016, -.02 - j / 6 * l, Math.sin(a) * .09]); legs.push(mesh(tube(p, i % 3 ? .005 : .011, 24, 6), body, 0, 0, 0, g)); }
    g.userData = { body, pulse: bell, legs }; return g;
  }
  function octo() {
    const g = new T.Group(), body = std({ color: col(0x3fb7a4), roughness: .3, emissive: col(0x1c8f86), emissiveIntensity: .5 }), head = new T.Group(); g.add(head);
    const h = mesh(ball(.105, 32), body, 0, .06, 0, head); h.scale.set(.95, 1.2, .9); for (const s of [-1, 1]) { mesh(ball(.031, 18), M.pearl, s * .048, .045, .078, head); mesh(ball(.018, 14), M.eye, s * .05, .045, .099, head).scale.set(1.5, .7, .7); }
    const legs = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI + .2, C = Math.cos(a), S = Math.sin(a), pts = [[C * .05, -.02, S * .05], [C * .12, -.07, S * .1], [C * .17, -.13, S * .12], [C * .2, -.1, S * .13], [C * .175, -.075, S * .12]].map(p => V(...p)), cv = new T.CatmullRomCurve3(pts), q = new T.TubeGeometry(cv, 30, .026, 10), P = q.attributes.position, U = q.attributes.uv; for (let n = 0; n < P.count; n++) { const u = U.getX(n), m = cv.getPointAt(Math.min(1, u)), z = 1 - u * .8; P.setXYZ(n, m.x + (P.getX(n) - m.x) * z, m.y + (P.getY(n) - m.y) * z, m.z + (P.getZ(n) - m.z) * z); } legs.push(mesh(q, body, 0, 0, 0, g)); }
    g.userData = { body, pulse: head, legs }; return g;
  }

  return { place, seatLamp, seatTool, jelly, octo, T, M, V, PI, col, clamp, smooth, fbm, materials, drawTex, std, lat, curve, cyl, cap, ring, ball, tube, hex, mesh, bend, bake, blob, boltRing, tool, capsule, lampModel, flameGeo, dial, plate, fish, toolSpot, lampSpot, makers };
})();
