// Lampblack: the bell, the Purser, light, effects and image processing.
const Scene = (() => {
  const T = THREE, { M, V, PI, col, clamp, lat, curve, cyl, cap, ring, ball, tube, hex, mesh, bake, toolSpot, lampSpot } = Art;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ren, cam, scene, canvas, clock, W = 1, H = 1, res = 1, slow = 0, frames = 0, last = 0;
  const rt = {}, pass = {}, quad = { scene: null, cam: null, mesh: null };
  const tweens = [], SIDES = ['me', 'left', 'foe', 'right'], tools = { me: [], left: [], foe: [], right: [] }, lamps = { me: [], left: [], foe: [], right: [] }, suits = {}, light = {}, laid = [], bits = [], puffs = [], needles = [], boots = {}, knots = {}, dishes = {};
  let horn, jar, core, coreGlow, arcs, hornGlow, keyProp, boltG, dust, uni, paperSheet, suitBase, party = false;
  let odd = false, shake = 0, flash = 0, black = 0, dawn = 0, fall = 0, charge = 0, px = 0, py = 0, sx = 0, sy = 0, depth = .2;

  const lampAt = (w, i) => party ? Art.seatLamp(w, i) : lampSpot(w, i), toolAt = (w, i) => party ? Art.seatTool(w, i) : toolSpot(w, i), size0 = () => party ? .98 : 1.28;
  const HASH = `float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
    float ca(vec2 p,float t){float s=0.;for(int i=0;i<3;i++){float k=float(i);p+=vec2(sin(p.y*1.7+t+k),cos(p.x*1.5-t*.8+k))*.55;s+=1./(.35+abs(sin(p.x+k)+cos(p.y-k))*4.);}return pow(s*.42,2.2);}`;

  // ---- room
  function room() {
    M.wall.onBeforeCompile = s => {
      s.uniforms.time = uni.time; s.uniforms.dawn = uni.dawn;
      s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 wp;uniform float time,dawn;\n' + HASH + '\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float a=atan(wp.x,-wp.z)*3.4;float c=ca(vec2(a,wp.y*1.25)*1.5,time*.5);totalEmissiveRadiance+=diffuseColor.rgb*c*mix(vec3(.10,.42,.42),vec3(1.1,.8,.5),dawn)*smoothstep(-1.,2.5,wp.y)*.45;}`);
    };
    const wall = mesh(new T.CylinderGeometry(3.3, 4.6, 6, 96, 1, true), M.wall, 0, 1.6, -.4, scene); wall.receiveShadow = true;
    const g = new T.Group();
    for (let i = 0; i < 14; i++) {
      const r = new T.Group(); r.rotation.y = (i + .5) / 14 * 2 * PI; if (Math.cos(r.rotation.y) < .4) continue; r.position.set(0, 0, -.4); g.add(r); const b = new T.Group(); b.position.set(0, 1.6, -3.86); b.rotation.x = .214; r.add(b);
      mesh(new T.BoxGeometry(.05, 6, .2), M.iron, 0, 0, 0, b); mesh(new T.BoxGeometry(.17, 6, .03), M.iron, 0, 0, .11, b);
      if (Math.cos(r.rotation.y) > -.3) for (let j = 0; j < 14; j++) for (const s of [-1, 1]) mesh(ball(.018, 8), M.brass, s * .055, -1.9 + j * .33, .127, b);
    }
    for (const [y, r] of [[.25, 4.08], [3.05, 3.5]]) { mesh(ring(r, .07, 128, PI * 1.16), M.brass, 0, y, -.4, g, [PI / 2, 0, PI * .92]); mesh(ring(r - .02, .035, 128, PI * 1.16), M.copper, 0, y - .16, -.4, g, [PI / 2, 0, PI * .92]); }
    // Pipework, a coil of rope and a plank floor.
    const pipe = (pts, r, m) => { const c = mesh(tube(pts, r, 70, 16), m, 0, 0, 0, g); return c; }, joint = (x, y, z, r) => { mesh(cyl(r * 1.7, r * 1.7, .05), M.brass, x, y + .035, z, g); mesh(cyl(r * 1.7, r * 1.7, .05), M.brass, x, y - .035, z, g); for (let i = 0; i < 6; i++) mesh(hex(.014), M.steel, x + Math.cos(i * 1.047) * r * 1.4, y + .065, z + Math.sin(i * 1.047) * r * 1.4, g); };
    pipe([[-3.05, -1.4, -2], [-3.05, .4, -2], [-3.0, 1.2, -2.05], [-2.95, 4, -2.1]], .085, M.copper); pipe([[-2.75, -1.4, -2.3], [-2.75, .8, -2.3], [-2.72, 1.5, -2.32], [-2.4, 1.85, -2.6], [-1.6, 3.1, -2.95], [-1.4, 4, -2.9]], .055, M.brass);
    pipe([[3.0, -1.4, -2.05], [3.0, 1, -2.05], [2.98, 4, -2.1]], .1, M.iron); pipe([[2.7, -1.4, -2.35], [2.7, .5, -2.35], [2.85, .8, -2.2], [3, .95, -2.05]], .05, M.copper);
    for (const [x, y, z, r] of [[-3.05, .55, -2, .085], [-2.97, 2.3, -2.08, .085], [-2.75, .3, -2.3, .055], [3, .4, -2.05, .1], [2.99, 2.1, -2.07, .1], [2.7, .2, -2.35, .05]]) joint(x, y, z, r);
    const wheel = new T.Group(); wheel.position.set(2.86, 1.42, -1.82); wheel.rotation.set(0, -.75, 0); g.add(wheel); mesh(ring(.2, .024), M.red, 0, 0, .1, wheel); mesh(cyl(.035, .035, .26), M.brass, 0, 0, 0, wheel, [PI / 2, 0, 0]); mesh(hex(.04), M.brass, 0, 0, .12, wheel, [PI / 2, 0, 0]); for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5; mesh(cap(.014, .17, 8), M.red, Math.cos(a) * .1, Math.sin(a) * .1, .1, wheel, [0, 0, a + PI / 2]); }
    const rope = new T.Group(); rope.position.set(3.25, .75, -1.0); rope.rotation.y = -1.15; g.add(rope); for (let i = 0; i < 7; i++) mesh(ring(.24 + (i % 3) * .022, .02, 60), M.rope, (i % 2) * .02, -.2 + (i % 3) * .012, i * .024, rope).scale.y = 1.3; mesh(cap(.02, .16, 8), M.iron, 0, .12, .06, rope, [PI / 2, 0, 0]);
    mesh(cyl(4.7, 4.7, .1, 64), M.iron, 0, -1.5, -.4, g); for (let i = -14; i <= 14; i++) mesh(new T.BoxGeometry(.24, .04, 9), M.wood, i * .27, -1.42, -.4, g);
    const b = bake(g); scene.add(b);
    for (const [x, y, z, r, label, max] of [[-2.86, 1.45, -1.84, .75, 'fathoms', 40], [-2.98, .98, -1.78, .8, 'air', 80], [2.88, .85, -1.78, -.78, 'pressure', 100]]) { const d = Art.dial(label, max); d.position.set(x, y, z); d.rotation.y = r; d.scale.setScalar(label === 'fathoms' ? 1.15 : .85); scene.add(d); needles.push(d.userData.needle); }

    // Windows on moving water: light shafts, a drifting shoal, weed and falling specks.
    const sea = new T.ShaderMaterial({
      uniforms: { ...uni, side: { value: 0 } }, vertexShader: 'varying vec2 v;varying vec3 e;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(position,1.);e=p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: HASH + `uniform float time,dawn,fall,side;varying vec2 v;varying vec3 e;
        float fishy(vec2 p,float s,float w){p/=s;float b=length(p*vec2(1.,2.6))-.5;vec2 q=p+vec2(.62,0.);q.y+=sin(w)*.05;float t=max(abs(q.y)-(.02-q.x*1.1)*.8,abs(q.x+.08)-.16);return smoothstep(.05,-.05,min(b,t));}
        void main(){vec2 p=v+vec2(side*3.,0.);float t=time;vec3 c=mix(vec3(.004,.035,.05),vec3(.02,.24,.27),smoothstep(-1.,1.1,v.y+vn(p*2.+t*.1)*.4));
        c=mix(c,mix(vec3(.75,.36,.16),vec3(1.7,1.35,.85),smoothstep(-.7,.9,v.y)),dawn);
        float r=0.;for(int i=0;i<3;i++){float k=float(i);r+=smoothstep(.55,1.,vn(vec2((p.x+v.y*.35)*(3.+k*2.)+k*9.,t*.18+k)))*(.5-k*.12);}c+=r*smoothstep(-1.,1.,v.y)*mix(vec3(.05,.34,.34),vec3(1.,.8,.5),dawn);
        for(int i=0;i<7;i++){float k=float(i),s=.1+h1(vec2(k,side+2.))*.13;float x=fract(h1(vec2(k,3.+side))+t*(.018+.012*h1(vec2(k,7.))))*3.4-1.7;float y=h1(vec2(k,9.+side))*1.3-.6+sin(t*.4+k)*.06;float f=fishy(v-vec2(x,y),s,t*7.+k*2.);c=mix(c,c*.25+vec3(.0,.012,.015),f*(.45+s*2.));}
        for(int i=0;i<5;i++){float k=float(i);float bx=-.9+k*.42+h1(vec2(k,side))*.2;float x=v.x-bx-sin(v.y*3.+t*.7+k)*.07*(v.y+1.);float hgt=.35+h1(vec2(k,side+5.))*.7;float w=.045*(1.-smoothstep(-1.,hgt-.6,v.y))*(1.+.5*sin(v.y*26.+k));c=mix(c,vec3(.004,.03,.022),smoothstep(w,w-.03,abs(x))*step(v.y,hgt));}
        for(int i=0;i<3;i++){float k=float(i),z=7.+k*6.;vec2 q=vec2(p.x+sin(t*.2+k)*.05,v.y+t*(.03+.02*k)+fall*(1.+k)*2.);vec2 id=floor(q*z),f=fract(q*z)-.5;f-=vec2(h1(id)-.5,h1(id+7.)-.5)*.7;f.y/=1.+abs(fall)*5.;c+=smoothstep(.09,.0,length(f))*step(.62,h1(id+3.))*vec3(.35,.6,.55)*(.7-k*.15);}
        c*=1.-smoothstep(.75,1.05,length(v))*.75;gl_FragColor=vec4(c,1.);}` });
    for (const s of [-1, 1]) {
      const p = new T.Group(); p.position.set(s * 2.05, 2.15, -3.15); p.lookAt(0, 1.8, 2.5); scene.add(p); const m = sea.clone(); for (const k in uni) m.uniforms[k] = uni[k]; m.uniforms.side = { value: s };
      const o = mesh(new T.CircleGeometry(.68, 64), m, 0, 0, -.1, p); o.material.fog = false;
      const f = new T.Group(); mesh(lat([[.64, -.14], [.64, .02], [.67, .04], [.7, .04], [.7, .1], [.73, .12], [.86, .12], [.88, .1], [.88, .02], [.95, .0], [.97, -.02], [.97, -.3], [.8, -.6]], 80), M.brass, 0, 0, 0, f, [PI / 2, 0, 0]);
      for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 2 * PI; mesh(cyl(.034, .034, .012, 16), M.steel, Math.cos(a) * .795, Math.sin(a) * .795, .126, f, [PI / 2, 0, 0]); mesh(hex(.026), M.brass, Math.cos(a) * .795, Math.sin(a) * .795, .14, f, [PI / 2, 0, 0]); }
      for (const y of [-.25, .25]) { mesh(cyl(.05, .05, .2), M.iron, s * .97, y, .05, f); mesh(new T.BoxGeometry(.18, .12, .04), M.iron, s * .92, y, .1, f); } p.add(bake(f));
      mesh(new T.SphereGeometry(1.5, 48, 10, 0, 2 * PI, 0, .455), M.lens, 0, 0, -1.33, p, [PI / 2, 0, 0]).renderOrder = 3;
    }
  }

  function table() {
    const top = mesh(new T.CircleGeometry(2.3, 96), M.felt, 0, 0, .1, scene, [-PI / 2, 0, 0]); top.receiveShadow = true;
    const g = new T.Group(); mesh(lat([[2.29, -.02], [2.29, .015], [2.33, .03], [2.36, .03], [2.36, .06], [2.4, .085], [2.5, .09], [2.57, .06], [2.6, 0], [2.58, -.08], [2.5, -.14], [2.2, -.17]], 128), M.wood, 0, 0, .1, g); mesh(ring(2.345, .017, 160), M.brass, 0, .035, .1, g, [PI / 2, 0, 0]);
    for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * PI; mesh(ball(.018, 10), M.brass, Math.cos(a) * 2.455, .09, .1 + Math.sin(a) * 2.455, g); }
    mesh(lat([[1.9, -.17], [1.5, -.35], [1.1, -.5], [1.05, -1.1], [1.4, -1.45]], 64), M.wood, 0, 0, .1, g); for (const y of [-.52, -1.05]) mesh(ring(1.1, .04, 90), M.brass, 0, y, .1, g, [PI / 2, 0, 0]);
    // Pearl dishes.
    for (const w of SIDES) { const d = new T.Group(); const q = new T.Group(); mesh(lat([[0, .012], [.1, .012], [.15, .035], [.175, .06], [.182, .055], [.155, .02], [.1, 0], [0, 0]], 48), M.brass, 0, 0, 0, q); Art.blob(q, .55); d.add(bake(q)); d.userData.pearls = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .035 + i * .007 : 0, o = mesh(ball(.027, 20), M.pearl, Math.cos(a) * r, .04, Math.sin(a) * r, d); o.castShadow = true; o.visible = false; d.userData.pearls.push(o); } scene.add(d); dishes[w] = d; }
    const paper = Art.std({ roughness: .95, map: Art.drawTex(256, 340, (x, w, h) => { x.fillStyle = '#d5c19a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(110,70,30,.05)'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, 7); x.fill(); } x.strokeStyle = '#2c2430'; x.lineWidth = 3; x.font = 'bold 26px Georgia'; x.fillStyle = '#2c2430'; x.fillText('Losses', 80, 40); for (let r = 0; r < 6; r++) for (let i = 0; i < 5 - (r % 3); i++) { const X = 30 + i * 13 + (r % 2) * 105, Y = 75 + Math.floor(r / 2) * 80; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 3, Y + 44); x.stroke(); if (i === 4) { x.beginPath(); x.moveTo(X - 58, Y + 36); x.lineTo(X + 10, Y + 6); x.stroke(); } } }) });
    const sheet = paperSheet = mesh(Art.bend(new T.PlaneGeometry(.42, .56, 10, 10), v => { v.z = Math.pow(Math.abs(v.x * v.y) * 9, 2) * .03 + .006; }), paper, -1.95, 0, .55, scene, [-PI / 2, 0, .5]); sheet.receiveShadow = sheet.castShadow = true;
    scene.add(bake(g));
  }

  function machine() {
    jar = new T.Group(); scene.add(jar); const g = new T.Group();
    mesh(lat([[0, 0], [.47, 0], [.5, .015], [.5, .05], [.47, .065], [.43, .07], [.41, .09], [.41, .135], [.44, .15], [.44, .175], [.36, .185], [0, .185]], 80), M.brass, 0, 0, 0, g); Art.boltRing(g, .455, 16, .068, .016, M.steel);
    for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * PI; mesh(new T.BoxGeometry(.012, .035, .012), M.copper, Math.cos(a) * .414, .112, Math.sin(a) * .414, g, [0, -a, 0]); }
    mesh(lat(curve([[.31, .18], [.33, .24], [.33, .48], [.3, .58], [.25, .63]], 30), 64, false), M.glass, 0, 0, 0, g);
    const coil = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * 7 * 2 * PI; coil.push([Math.cos(a) * .2, .2 + i / 150 * .4, Math.sin(a) * .2]); } mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil.map(p => V(...p))), 420, .011, 8), M.copper, 0, 0, 0, g);
    for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + .5; mesh(cap(.012, .42, 10), M.brass, Math.cos(a) * .365, .4, Math.sin(a) * .365, g); mesh(ball(.024, 12), M.brass, Math.cos(a) * .365, .62, Math.sin(a) * .365, g); }
    mesh(lat(curve([[.09, .185], [.05, .22], [.025, .27], [.02, .3]]), 24, false), M.copper, 0, 0, 0, g); mesh(lat(curve([[.02, .5], [.03, .54], [.06, .6], [.12, .63]]), 24, false), M.copper, 0, 0, 0, g); mesh(cyl(.4, .4, .035, 64), M.brass, 0, .645, 0, g); Art.blob(g, 1.45); jar.add(bake(g));
    const d = Art.dial('charge', 9); d.position.set(0, .115, .49); d.rotation.x = -.5; d.scale.setScalar(.42); jar.add(d); needles.push(d.userData.needle);
    core = mesh(ball(.05), new T.MeshBasicMaterial({ color: new T.Color(1, 4, 3.6) }), 0, .4, 0, jar); coreGlow = glow(0x5ff5df, .75); coreGlow.position.y = .4; jar.add(coreGlow);
    arcs = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: new T.Color(2, 4.5, 4) })); arcs.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 2 * 40), 3)); arcs.frustumCulled = false; jar.add(arcs);

    horn = new T.Group(); horn.position.y = .7; jar.add(horn); const h = new T.Group();
    mesh(cyl(.33, .35, .06, 64), M.brass, 0, 0, 0, h); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; mesh(new T.BoxGeometry(.03, .04, .022), M.brass, Math.cos(a) * .355, 0, Math.sin(a) * .355, h, [0, -a, 0]); } Art.boltRing(h, .27, 8, .034, .015, M.steel);
    const pro = curve([[.035, -.16], [.04, -.02], [.055, .15], [.09, .3], [.16, .42], [.24, .485]], 36); mesh(lat([...pro, [.25, .49], [.245, .5], [.232, .488], ...pro.slice().reverse().map(([r, y]) => [r - .008, y + .002])], 64, false), M.brass, 0, .16, .06, h, [PI / 2, 0, 0]);
    for (const y of [-.08, .02, .12]) mesh(ring(.05 + Math.max(0, y) * .12, .009, 32), M.copper, 0, .16, .06 + y, h); mesh(ball(.062, 28), M.brass, 0, .16, -.12, h); mesh(cap(.014, .16, 10), M.steel, 0, .2, -.19, h, [-.9, 0, 0]); mesh(ball(.036, 18), M.red, 0, .265, -.26, h);
    for (const s of [-1, 1]) mesh(tube([[s * .15, .02, .02], [s * .13, .1, .02], [s * .06, .16, .03]], .014, 16, 8), M.brass, 0, 0, 0, h); horn.add(bake(h));
    hornGlow = glow(0x9dfff0, .5); hornGlow.position.set(0, .16, .42); hornGlow.material.opacity = 0; horn.add(hornGlow);
    keyProp = Art.tool('key'); keyProp.position.set(-.36, .06, -.05); keyProp.rotation.set(0, .2, .5); keyProp.visible = false; horn.add(keyProp); horn.rotation.y = PI / 2;
    boltG = new T.Group(); scene.add(boltG);
  }
  function glow(c, s) { const o = new T.Sprite(new T.SpriteMaterial({ map: M.glowTex, color: col(c), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .6 })); o.scale.setScalar(s); o.renderOrder = 4; return o; }

  // ---- the Purser
  function suit(w, name, line, tint, cloth, critter) {
    const root = new T.Group(), o = suits[w] = { w, root, hurt: 0, hu: { value: 0 }, bubbles: [], hands: [], seed: w === 'foe' ? 0 : w === 'left' ? 2.1 : 4.4 }; scene.add(root);
    if (w !== 'foe') { const s = w === 'left' ? 1 : -1; root.rotation.y = s * PI / 2; root.position.set(-s * .42, 0, .0); root.visible = false; o.turn = -s * .62; }
    const helmet = o.helmet = new T.Group(), bubbles = o.bubbles; helmet.position.set(0, 1.62, -2.25); root.add(helmet);
    const brass = tint ? M.brass.clone() : M.brass, canvasM = tint ? M.canvas.clone() : M.canvas; if (tint) { brass.color = col(tint); canvasM.color = col(cloth); }
    if (!suitBase) { const g = new T.Group();
    mesh(new T.SphereGeometry(.74, 96, 56, 0, 2 * PI, .6, PI - .6), M.brass, 0, 0, 0, g, [PI / 2, 0, 0]);
    mesh(ring(.745, .012, 96), M.brass, 0, 0, 0, g); mesh(ring(.745, .012, 96, PI * .71), M.brass, 0, 0, 0, g, [0, PI / 2, 0]); mesh(ring(.62, .02, 80), M.copper, 0, .42, 0, g, [PI / 2, 0, 0]);
    // Collar and corselet.
    const c = new T.Group(); c.scale.z = .86; g.add(c); mesh(lat([[.5, -.5], [.58, -.53], [.6, -.56], [.6, -.63], [.55, -.65], [.55, -.68], [.63, -.7], [.63, -.76], ...curve([[.62, -.77], [.8, -.84], [.95, -.97], [1.03, -1.12]], 16), [1.08, -1.13], [1.09, -1.16], [1.07, -1.19], [.9, -1.19]], 96), M.brass, 0, 0, 0, c);
    for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI; mesh(cyl(.034, .034, .02, 14), M.steel, Math.cos(a) * 1.03, -1.11, Math.sin(a) * 1.03, c); mesh(hex(.026), M.brass, Math.cos(a) * 1.03, -1.085, Math.sin(a) * 1.03, c); mesh(hex(.02), M.steel, Math.cos(a) * .59, -.525, Math.sin(a) * .59, c); }
    // Side ports with bars, crown valve, front clamp, hoses.
    for (const s of [-1, 1]) {
      const p = new T.Group(); p.position.set(s * .63, .05, .28); p.rotation.y = s * 1.15; g.add(p); mesh(lat([[.17, -.04], [.17, .1], [.2, .12], [.23, .12], [.25, .1], [.25, -.06]], 48), M.brass, 0, 0, 0, p, [PI / 2, 0, 0]); mesh(new T.CircleGeometry(.18, 32), M.eye, 0, 0, .06, p); for (let i = -1; i <= 1; i++) { mesh(cap(.011, .3, 8), M.brass, i * .085, 0, .115, p); mesh(cap(.011, .3, 8), M.brass, 0, i * .085, .118, p, [0, 0, PI / 2]); } for (let i = 0; i < 8; i++) { const a = i * PI / 4; mesh(hex(.016), M.steel, Math.cos(a) * .222, Math.sin(a) * .222, .12, p, [PI / 2, 0, 0]); }
      const hose = []; for (let i = 0; i <= 10; i++) { const t = i / 10; hose.push([s * (.45 + t * .75 - t * t * .25), .3 + t * 2.4, -.5 - Math.sin(t * PI) * .28]); } mesh(tube(hose, .062, 60, 14), M.leather, 0, 0, 0, g); const cv = new T.CatmullRomCurve3(hose.map(q => V(...q))); for (let i = 0; i < 34; i++) { const t = i / 34, q = cv.getPointAt(t), r = mesh(ring(.064, .011, 16), M.dark, q.x, q.y, q.z, g); r.lookAt(q.clone().add(cv.getTangentAt(t))); } mesh(cyl(.09, .1, .12), M.brass, s * .45, .32, -.5, g);
    }
    mesh(lat([[0, .68], [.16, .69], [.17, .74], [.12, .76], [.09, .8], [.09, .87], [.13, .89], [.13, .94], [.05, .97], [0, .97]], 40), M.brass, 0, 0, -.05, g); mesh(ring(.11, .014, 32), M.red, 0, 1.0, -.05, g, [PI / 2, 0, 0]); mesh(cap(.01, .2, 8), M.red, 0, 1.0, -.05, g, [0, 0, PI / 2]);
    // Face port.
    mesh(lat([[.37, .53], [.37, .69], [.4, .71], [.42, .71], [.42, .75], [.44, .77], [.51, .77], [.53, .75], [.53, .68], [.56, .66], [.565, .56], [.54, .48]], 96), M.brass, 0, .02, 0, g, [PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 2 * PI; mesh(cyl(.03, .03, .012, 14), M.steel, Math.cos(a) * .475, .02 + Math.sin(a) * .475, .775, g, [PI / 2, 0, 0]); mesh(hex(.023), M.brass, Math.cos(a) * .475, .02 + Math.sin(a) * .475, .788, g, [PI / 2, 0, 0]); }
    for (const s of [-1, 1]) { mesh(cyl(.04, .04, .16), M.iron, s * .575, .02, .66, g); mesh(cap(.014, .1, 8), M.steel, s * .6, .02, .73, g, [0, 0, PI / 2]); }
    // Canvas suit with folds.
    const torso = lat(curve([[.86, -1.12], [.98, -1.4], [1.04, -1.75], [1.16, -2.1], [1.22, -2.6]], 60), 120, false); Art.bend(torso, v => { const a = Math.atan2(v.z, v.x), k = 1 + .028 * Math.sin(a * 5 + v.y * 9) + .022 * Math.sin(a * 9 - v.y * 14) + .015 * Math.sin(v.y * 34 + Math.sin(a * 3) * 3); v.x *= k; v.z *= k * .72; }); mesh(torso, M.canvas, 0, 0, 0, g);
    for (const s of [-1, 1]) { const b = Art.bend(new T.SphereGeometry(.36, 40, 30), v => { const a = Math.atan2(v.z, v.y); v.multiplyScalar(1 + .022 * Math.sin(v.x * 26 + a) + .008 * Math.sin(a * 5)); }); mesh(b, M.canvas, s * .97, -1.33, .02, g); mesh(tube([[s * .5, -.78, .5], [s * .56, -1.02, .82], [s * .6, -1.4, .82], [s * .55, -1.9, .86]], .035, 30, 8), M.leather, 0, 0, 0, g).scale.z = .97; mesh(ring(.055, .012, 4), M.brass, s * .6, -1.38, .85, g); }
    suitBase = bake(g); }
    const dress = q => { q.traverse(m => { if (m.material === M.brass) m.material = brass; if (m.material === M.canvas) m.material = canvasM; }); return q; };
    helmet.add(dress(suitBase.clone())); const pl = mesh(new T.PlaneGeometry(.42, .15), Art.plate(.42, .15, [[name, 66, .42], [line, 34, .74]]), 0, -.935, .805, helmet, [-.72, 0, 0]); pl.castShadow = false; o.plate = pl;

    // Water behind the glass.
    const inside = new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...uni, hurt: o.hu }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HASH + 'uniform float time,hurt;varying vec3 p;void main(){float d=smoothstep(-.6,.6,p.y);vec3 c=mix(vec3(.006,.05,.07),vec3(.03,.3,.31),d);c+=ca(p.xy*7.+p.z*3.,time*.7)*vec3(.03,.16,.15)*(.4+d);c=mix(c,vec3(.6,.06,.03)*(.4+d),clamp(hurt,0.,1.)*.75);gl_FragColor=vec4(c,1.);}' });
    mesh(new T.SphereGeometry(.7, 48, 32), inside, 0, 0, 0, helmet);
    o.critter = critter; critter.position.set(0, 0, .42); critter.scale.setScalar(1.12); helmet.add(critter);
    for (let i = 0; i < 9; i++) { const b = mesh(ball(.008 + Math.random() * .012, 12), M.lens, 0, 0, 0, helmet); b.userData = { x: (Math.random() - .5) * .4, s: .1 + Math.random() * .14, o: Math.random() * 9 }; bubbles.push(b); }
    for (let i = 0; i < 4; i++) { const b = Art.bend(new T.PlaneGeometry(.05, .42, 2, 14), v => { v.x += Math.sin(v.y * 14 + i) * .018; }); mesh(b, M.kelp, -.24 + i * .13 + (i > 1 ? .1 : 0), -.26, .3 - (i % 2) * .15, helmet, [0, i, 0]); }
    mesh(new T.SphereGeometry(.62, 48, 12, 0, 2 * PI, 0, .7), M.visor, 0, .02, .24, helmet, [PI / 2, 0, 0]).renderOrder = 3;
    o.crackT = Art.drawTex(512, 512, g2 => { o.crackG = g2; }); const crackM = mesh(new T.CircleGeometry(.39, 48), new T.MeshBasicMaterial({ map: o.crackT, transparent: true, depthWrite: false }), 0, .02, .8, helmet); crackM.renderOrder = 5;

    for (const s of [-1, 1]) {
      const h = new T.Group(); h.position.set(s * .5, .1, -1.55); const q = new T.Group(); q.scale.setScalar(1.25); q.rotation.y = -s * .12; const palm = mesh(ball(.1, 28), M.leather, 0, -.005, 0, q); palm.scale.set(1.15, .62, 1.15);
      for (let i = 0; i < 4; i++) { const x = -.087 + i * .058, l = .075 - Math.abs(i - 1.4) * .01; mesh(cap(.029, l), M.leather, x, .012, .115, q, [1.45, 0, 0]); mesh(cap(.026, l * .75), M.leather, x, -.012, .195 - Math.abs(i - 1.4) * .012, q, [1.95, 0, 0]); mesh(ring(.028, .0045, 16), M.dark, x, .006, .152, q); }
      mesh(cap(.03, .08), M.leather, -s * .115, -.01, .045, q, [1.2, 0, s * .75]); mesh(lat([[.075, 0], [.1, .005], [.105, .02], [.105, .055], [.1, .07], [.08, .075]], 36), M.brass, 0, .015, -.16, q, [PI / 2 - .25, 0, 0]); mesh(new T.PlaneGeometry(.5, .55), M.shadow, 0, -.074, .04, q, [-PI / 2, 0, 0]);
      h.add(dress(bake(q))); root.add(h); h.userData = { home: h.position.clone(), s, was: V(9, 9, 9) }; const N = 44, K = 24, geo = new T.PlaneGeometry(1, 1, K, N); const arm = mesh(geo, canvasM, 0, 0, 0, root); arm.castShadow = arm.receiveShadow = true; arm.frustumCulled = false; h.userData.arm = arm; o.hands.push(h);
    }
  }
  function sleeve(h) {
    const u = h.userData; if (u.was.distanceToSquared(h.position) < 1e-7) return; u.was.copy(h.position); const s = u.s, a = V(s * 1.0, .3, -2.18), c = V(h.position.x + s * .05, h.position.y + .03, h.position.z - .2), b = V(s * 1.3, .26, -1.78).lerp(V(s * .95, .75, -1.5), clamp(h.position.y * 1.5 - .15));
    const N = 44, K = 24, p = u.arm.geometry.attributes.position, cv = new T.QuadraticBezierCurve3(a, b, c), n = V(0, 0, 0), m = V(0, 0, 0), up = V(0, 1, 0);
    for (let i = 0; i <= N; i++) { const t = i / N, q = cv.getPoint(t), d = cv.getTangent(t); n.crossVectors(up, d).normalize(); m.crossVectors(d, n); for (let j = 0; j <= K; j++) { const f = j / K * 2 * PI, r = (.27 - .145 * t) * (1 + .06 * Math.sin(t * 46 + Math.sin(f * 2) * 1.6) + .035 * Math.sin(f * 5 + t * 12)); p.setXYZ(i * (K + 1) + j, q.x + (n.x * Math.cos(f) + m.x * Math.sin(f)) * r, q.y + (n.y * Math.cos(f) + m.y * Math.sin(f)) * r, q.z + (n.z * Math.cos(f) + m.z * Math.sin(f)) * r); } }
    p.needsUpdate = true; u.arm.geometry.computeVertexNormals();
  }
  function crack(o) {
    const g = o.crackG, x = 150 + Math.random() * 212, y = 150 + Math.random() * 212; g.lineCap = 'round';
    const run = (x, y, a, l, w) => { while (l > 0) { const s = 8 + Math.random() * 20, X = x + Math.cos(a) * s, Y = y + Math.sin(a) * s; g.strokeStyle = 'rgba(5,20,22,.5)'; g.lineWidth = w + 1.5; g.beginPath(); g.moveTo(x + 1.5, y + 1.5); g.lineTo(X + 1.5, Y + 1.5); g.stroke(); g.strokeStyle = 'rgba(235,255,250,.9)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; l -= s; a += (Math.random() - .5) * .8; if (Math.random() < .22 && w > .9) run(x, y, a + (Math.random() < .5 ? .8 : -.8), l * .5, w * .6); } };
    for (let i = 0; i < 9; i++) run(x, y, i * .7 + Math.random() * .4, 60 + Math.random() * 130, 2.1); for (const r of [14, 30]) { g.strokeStyle = 'rgba(235,255,250,.45)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 9; i++) g.lineTo(x + Math.cos(i * .7) * r * (.7 + Math.random() * .5), y + Math.sin(i * .7) * r * (.7 + Math.random() * .5)); g.stroke(); } o.crackT.needsUpdate = true;
  }

  function lamp(w, i) {
    const g = new T.Group(); g.position.copy(lampAt(w, i)); if (party) g.scale.setScalar(.8); g.rotation.y = (i * 1.3 + (w === 'me' ? .4 : 2)) % 6; const body = Art.lampModel(); g.add(body);
    const m = new T.MeshBasicMaterial({ color: new T.Color(5, 2.5, .8) }), f = mesh(Art.flameGeo(), m, 0, .205, 0, g); f.castShadow = false; const h = glow(0xffa347, .8); h.position.y = .27; g.add(h);
    const soot = mesh(lat(curve([[.078, .16], [.108, .22], [.104, .3], [.068, .39]]), 24, false), new T.MeshStandardMaterial({ color: 0x050404, transparent: true, opacity: 0, roughness: .9, depthWrite: false, side: T.DoubleSide }), 0, 0, 0, g); soot.renderOrder = 1;
    g.userData = { f, h, m, soot, lit: true, glow: 0 }; scene.add(g); return g;
  }

  // ---- renderer and image processing
  const quadPass = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f, depthTest: false, depthWrite: false });
  function pipeline() {
    const o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: T.HalfFloatType, stencilBuffer: false }, gl2 = ren.capabilities.isWebGL2;
    rt.main = gl2 ? new T.WebGLMultisampleRenderTarget(4, 4, o) : new T.WebGLRenderTarget(4, 4, o); if (gl2) rt.main.samples = 4; for (const k of ['a', 'b', 'c', 'd']) rt[k] = new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    quad.scene = new T.Scene(); quad.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.mesh = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.mesh.frustumCulled = false; quad.scene.add(quad.mesh);
    pass.bright = quadPass({ t: { value: null }, px: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 px;varying vec2 v;vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(9.));return c*smoothstep(.75,1.6,max(c.r,max(c.g,c.b)));}void main(){gl_FragColor=vec4((s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.25,1.);}');
    pass.blur = quadPass({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.196;c+=(texture2D(t,v+d*1.41).rgb+texture2D(t,v-d*1.41).rgb)*.297;c+=(texture2D(t,v+d*3.29).rgb+texture2D(t,v-d*3.29).rgb)*.0945;c+=(texture2D(t,v+d*5.2).rgb+texture2D(t,v-d*5.2).rgb)*.0104;gl_FragColor=vec4(c,1.);}');
    pass.final = quadPass({ t: { value: null }, b: { value: null }, c: { value: null }, flash: { value: 0 }, black: { value: 0 }, time: uni.time }, `uniform sampler2D t,b,c;uniform float flash,black,time;varying vec2 v;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 q=v-.5;float r=dot(q,q);vec2 o=q*r*.006;vec3 x=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);x+=texture2D(b,v).rgb*.2+texture2D(c,v).rgb*.2;
      x*=.8;x=mix(x,vec3(1.6,2.1,2.),flash*.85);x=aces(x);float l=dot(x,vec3(.3,.6,.1));x=mix(vec3(l),x,.96);x+=vec3(-.004,.006,.01)*(1.-l);x*=1.-smoothstep(.12,.62,r)*.62;x=pow(max(x,0.),vec3(1./2.2));
      x+=(fract(sin(dot(v*917.+fract(time)*7.,vec2(12.99,78.23)))*43758.5)-.5)*.022;x*=1.-black;gl_FragColor=vec4(x,1.);}`);
  }
  function run(m, target) { quad.mesh.material = m; ren.setRenderTarget(target); ren.render(quad.scene, quad.cam); }
  function targets(w, h) { rt.main.setSize(w, h); const q = k => [Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))]; rt.a.setSize(...q(4)); rt.b.setSize(...q(4)); rt.c.setSize(...q(12)); rt.d.setSize(...q(12)); }
  function draw(sc, c) {
    ren.setRenderTarget(rt.main); ren.render(sc, c); const u = pass.blur.uniforms;
    pass.bright.uniforms.t.value = rt.main.texture; pass.bright.uniforms.px.value.set(1 / rt.main.width, 1 / rt.main.height); run(pass.bright, rt.a);
    for (let i = 0; i < 2; i++) { u.t.value = rt.a.texture; u.d.value.set((1 + i) / rt.a.width, 0); run(pass.blur, rt.b); u.t.value = rt.b.texture; u.d.value.set(0, (1 + i) / rt.a.height); run(pass.blur, rt.a); }
    u.t.value = rt.a.texture; u.d.value.set(1 / rt.c.width, 0); run(pass.blur, rt.d); u.t.value = rt.d.texture; u.d.value.set(0, 1 / rt.c.height); run(pass.blur, rt.c); u.t.value = rt.c.texture; u.d.value.set(2 / rt.c.width, 0); run(pass.blur, rt.d); u.t.value = rt.d.texture; u.d.value.set(0, 2 / rt.c.height); run(pass.blur, rt.c);
    const f = pass.final.uniforms; f.t.value = rt.main.texture; f.b.value = rt.a.texture; f.c.value = rt.c.texture; run(pass.final, null);
  }

  function environment() {
    // A tiny stand-in room, blurred into reflections for all the metal and glass.
    const e = new T.Scene(), b = (x, y, z, w, h, d, r, g, bl) => mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(r, g, bl), side: T.DoubleSide }), x, y, z, e);
    b(0, 0, 0, 14, 10, 14, .018, .035, .036); b(0, 4.5, .5, 3, .1, 3, 9, 6.2, 3.4); b(-3, 1.5, -6, 2, 2, .1, .3, 1.7, 1.7); b(3, 1.5, -6, 2, 2, .1, .3, 1.7, 1.7); b(-5, -1.5, 5, 3, 1.2, .2, 3, 1.4, .4); b(5, 1, 5, 1, 4, .2, .9, .6, .4); b(0, -3, 0, 6, .1, 6, .22, .06, .08); b(6.5, 2, 0, .1, 3, 2, .3, .5, .5);
    const g = new T.PMREMGenerator(ren), t = g.fromScene(e, .02, .1, 50).texture; g.dispose(); return t;
  }
  function lights() {
    scene.add(new T.HemisphereLight(col(0x7fb8b0), col(0x3a1420), .16));
    const s = new T.SpotLight(col(0xffdca6), 5.2, 12, .62, .75, 1.6); s.position.set(.35, 4.9, .7); s.target.position.set(0, 0, -.35); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.camera.near = 1.5; s.shadow.camera.far = 8; s.shadow.bias = -.0004; s.shadow.normalBias = .018; s.shadow.radius = 4; scene.add(s, s.target); light.top = s;
    const f = new T.SpotLight(col(0xffc991), 1.05, 9, .42, .9, 1.4); f.position.set(-1.7, 3.6, 1.6); f.target.position.set(0, 1.35, -2.2); scene.add(f, f.target); light.key = f;
    for (const x of [-1, 1]) { const p = new T.PointLight(col(0x37d6cc), 1.5, 5, 1.8); p.position.set(x * 1.75, 2.2, -2.75); scene.add(p); light[x < 0 ? 'seaL' : 'seaR'] = p; }
    light.me = new T.PointLight(col(0xff9a3d), 1, 4.6, 1.7); light.me.position.set(-1.1, .62, 1.2); light.foe = new T.PointLight(col(0xff9a3d), 1, 4.4, 1.7); light.foe.position.set(1.1, .62, -.95); light.bolt = new T.PointLight(col(0xb6fff4), 0, 12, 1); light.bolt.position.set(0, 1.4, .2); scene.add(light.me, light.foe, light.bolt);
    const cone = mesh(new T.CylinderGeometry(.25, 2.5, 4.9, 64, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: uni, vertexShader: 'varying vec3 n,e;varying float y;varying vec3 w;void main(){y=uv.y;w=position;vec4 p=modelViewMatrix*vec4(position,1.);e=-normalize(p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}', fragmentShader: HASH + 'uniform float time;varying vec3 n,e;varying float y;varying vec3 w;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.5);float d=.6+.6*vn(w.xy*2.2+vec2(time*.12,-time*.08));gl_FragColor=vec4(vec3(1.,.74,.42)*f*d*y*y*.07,1.);}' }), .1, 2.4, .1, scene); cone.renderOrder = 6;
    const N = 260, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - .5) * 5; p[i * 3 + 1] = Math.random() * 3.4; p[i * 3 + 2] = (Math.random() - .5) * 5 - .2; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); dust = new T.Points(g, new T.PointsMaterial({ map: M.glowTex, size: .022, color: new T.Color(1, .75, .45), transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); scene.add(dust);
  }

  function init(cv) {
    canvas = cv; clock = new T.Clock(); uni = { time: { value: 0 }, dawn: { value: 0 }, fall: { value: 0 }, hurt: { value: 0 } };
    ren = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; ren.debug.checkShaderErrors = true;
    Art.materials(); scene = new T.Scene(); scene.background = new T.Color(0x010404); scene.fog = new T.FogExp2(0x020808, .055); scene.environment = environment(); cam = new T.PerspectiveCamera(50, 1, .1, 30);
    pipeline(); lights(); room(); table(); machine();
    suit('foe', 'THE PURSER', 'Bell No. 9', 0, 0, Art.fish()); suit('left', 'THE STOKER', 'Boiler watch', 0xa8d8c4, 0xaebcaa, Art.jelly()); suit('right', 'THE COOK', 'Galley, no visitors', 0xf2b8a2, 0xdcb8a4, Art.octo());
    for (const w of SIDES) { boots[w] = Art.tool('boots'); knots[w] = Art.tool('knot'); boots[w].visible = knots[w].visible = false; scene.add(boots[w], knots[w]); } arrange();
    addEventListener('pointermove', e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });
    new ResizeObserver(size).observe(canvas.parentElement); size(); requestAnimationFrame(frame);
    // A hosted game must go on while its tab is in the background.
    let then = performance.now(); setInterval(() => { const n = performance.now(); if (n - last > 400) step(Math.min(2, (n - then) / 1000), clock.elapsedTime); then = n; }, 200);
  }
  // Where the loose props go, for a duel or for a full table.
  function arrange() {
    for (const w of SIDES) {
      const me = w === 'me', duel = me || w === 'foe'; dishes[w].visible = !party && duel;
      if (party) { const r = me ? 1.46 : 1.2; dishes[w].position.copy(Art.place(w, me ? 0 : -1.15, r)); boots[w].position.copy(Art.place(w, me ? .5 : .2, r)); knots[w].position.copy(Art.place(w, me ? -.5 : -.2, r)); }
      else if (duel) { dishes[w].position.set(me ? 1.98 : -1.98, 0, me ? .3 : -.1); boots[w].position.set(me ? -.2 : .2, 0, me ? 1.3 : -.98); knots[w].position.set(me ? .18 : -.2, 0, me ? 1.3 : -.98); }
      dishes[w].scale.setScalar(party ? .72 : 1); boots[w].scale.setScalar(party ? .85 : 1.2); knots[w].scale.setScalar(party ? .95 : 1.3); boots[w].visible = knots[w].visible = false;
    }
    paperSheet.visible = !party; M.felt.map = party ? M.sharedMap : M.duelMap;
  }
  function size() {
    const b = canvas.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; const a = b.width / b.height, k = Math.min(devicePixelRatio || 1, 1.75) * res;
    W = Math.max(2, Math.round(b.width * k)); H = Math.max(2, Math.round(b.height * k)); ren.setSize(W, H, false); targets(W, H); cam.aspect = a; cam.fov = 2 * Math.atan(party ? Math.max(.5, .66 / a) : Math.max(.47, .56 / a)) * 57.3; cam.updateProjectionMatrix();
    if (last) draw(scene, cam); // Resizing clears the canvas, so repaint before the browser shows it blank.
  }

  // ---- animation
  function tween(ms, fn, ease = t => t * t * (3 - 2 * t)) { return new Promise(r => tweens.push({ t: 0, d: Math.max(1, ms / api.speed) / 1000, fn, ease, res: r })); }
  const move = (o, to, ms, arc = 0) => { const a = o.position.clone(); return tween(ms, k => { o.position.lerpVectors(a, to, k); o.position.y += Math.sin(k * PI) * arc; }); };
  function frame(now) {
    requestAnimationFrame(frame); const raw = now - last; last = now; step(Math.min(.05, clock.getDelta()), clock.elapsedTime);
    odd = !odd; if (odd) ren.shadowMap.needsUpdate = true; // Shadows refresh every other frame.
    pass.final.uniforms.flash.value = flash; pass.final.uniforms.black.value = black; draw(scene, cam);
    // Drop the resolution a little on slow machines instead of stuttering.
    if (raw < 200 && !document.hidden) { slow += raw; if (++frames === 50) { if (slow / 50 > 34 && res > .7) { res *= .82; size(); } slow = frames = 0; } }
  }
  function step(dt, t) {
    for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.d); w.fn(w.ease(k)); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
    const idle = calm ? 0 : 1; uni.time.value = t; uni.dawn.value = dawn; uni.fall.value += fall * dt * .9; shake *= Math.pow(.02, dt); flash = Math.max(0, flash - dt * 2.2); 
    sx += (px * idle - sx) * Math.min(1, dt * 3); sy += (py * idle - sy) * Math.min(1, dt * 3);
    cam.position.set(Math.sin(t * .23) * .06 * idle + sx * .34 + (Math.random() - .5) * shake, (party ? 3.5 : 2.75) + Math.sin(t * .5) * .03 * idle - sy * .16 + (Math.random() - .5) * shake, party ? 4.75 : 4.15); cam.lookAt(sx * .1, party ? .62 : .4, party ? -.4 : -.68);
    for (const w of SIDES) {
      let sum = 0;
      for (const l of lamps[w]) { const u = l.userData; u.glow += ((u.lit ? 1 : 0) - u.glow) * Math.min(1, dt * 7); const f = u.glow * (.9 + .07 * Math.sin(t * 11 + l.id * 3) + .05 * Math.sin(t * 23 + l.id)); u.f.visible = u.glow > .03; u.f.scale.set(f, f * (1 + .12 * Math.sin(t * 13 + l.id * 2)), f); u.f.rotation.z = Math.sin(t * 5 + l.id) * .06; u.h.material.opacity = f * .34; u.h.scale.setScalar(.4 + f * .2); u.soot.material.opacity = (1 - u.glow) * .72; sum += f; }
      if (light[w]) light[w].intensity = sum * .42; else continue; light[w].position.x = (w === 'me' ? -1.1 : 1.1) + Math.sin(t * 9) * .012;
    }
    light.bolt.intensity = flash * 9; light.top.intensity = 4.2 + Math.sin(t * 3.1) * .12 + dawn * 2; for (const k of ['seaL', 'seaR']) { light[k].color.setRGB(.04 + dawn * .96, .68 - dawn * .1, .6 - dawn * .4); light[k].intensity = 1.5 + Math.sin(t * .8 + (k === 'seaL' ? 0 : 2)) * .25 + dawn * 3; }
    const beat = 1 + Math.sin(t * 5) * .06 + charge * 1.3; core.scale.setScalar(beat); core.position.y = coreGlow.position.y = .4 + Math.sin(t * 2) * .012; coreGlow.scale.setScalar(.5 + charge * .9 + Math.sin(t * 7) * .02); coreGlow.material.opacity = .38 + charge * .5; hornGlow.material.opacity = charge * .8; hornGlow.scale.setScalar(.3 + charge * .5);
    if (Math.random() < dt * (18 + charge * 40)) { const p = arcs.geometry.attributes.position; let i = 0; const n = 2 + Math.round(charge * 3); for (let a = 0; a < 5; a++) { const an = Math.random() * 6.3, e = a < n ? V(Math.cos(an) * .27, .24 + Math.random() * .32, Math.sin(an) * .27) : V(0, .4, 0); let o = V(0, .4, 0); for (let j = 1; j <= 8; j++) { const q = V(0, .4, 0).lerp(e, j / 8); if (j < 8 && a < n) q.add(V((Math.random() - .5) * .06, (Math.random() - .5) * .06, (Math.random() - .5) * .06)); p.setXYZ(i++, o.x, o.y, o.z); p.setXYZ(i++, q.x, q.y, q.z); o = q; } } p.needsUpdate = true; }
    for (const w in suits) {
      const o = suits[w], { helmet, critter: c } = o, q = t + o.seed; o.hurt = Math.max(0, o.hurt - dt); o.hu.value = o.gone ? .55 : o.hurt; const hurt = o.hurt; if (!o.root.visible) continue;
      helmet.rotation.y = (o.turn || 0) + Math.sin(q * .6) * .07 * idle; helmet.position.y = 1.62 + Math.sin(q * .9) * .018 * idle; helmet.rotation.z = Math.sin(hurt * 22) * hurt * .1; helmet.rotation.x += ((o.gone ? .3 : 0) - helmet.rotation.x) * Math.min(1, dt * 3); helmet.position.z = -2.25 - hurt * .12; o.hands.forEach(sleeve);
      // Drifts in loops behind the glass and stirs faster when hit.
      const f = q * .55, u = c.userData; c.position.set(Math.sin(f) * .15, Math.sin(f * 1.9) * .07 + (o.gone ? -.16 : .01), .4 + Math.cos(f) * .07); u.body.emissiveIntensity = o.gone ? .06 : .5 + hurt * 1.4;
      if (u.tail) { const face = Math.cos(f) > 0 ? .25 : PI - .25, wag = 9 + hurt * 22; c.rotation.y += (face - c.rotation.y) * Math.min(1, dt * 3); c.rotation.z = Math.cos(f * 1.9) * .13; u.tail.rotation.y = Math.sin(q * wag) * .55; u.side[0].rotation.y = .7 + Math.sin(q * 6) * .35; u.side[1].rotation.y = -.7 - Math.sin(q * 6) * .35; }
      else { const p = Math.sin(q * (2.4 + hurt * 8)); u.pulse.scale.set(1 - p * .07, 1 + p * .09, 1 - p * .07); u.legs.forEach((l, i) => { l.rotation.x = Math.sin(q * 2 + i) * .1; l.rotation.z = Math.cos(q * 1.7 + i) * .1; }); c.rotation.z = Math.sin(q) * .12; }
      for (const b of o.bubbles) { const k = (q * b.userData.s + b.userData.o) % 1; b.position.set(b.userData.x + Math.sin(q * 3 + b.userData.o) * .015, -.36 + k * .72, .47); b.visible = Math.hypot(b.position.x, b.position.y) < .36; }
    }
    needles.forEach((n, i) => { const v = i === 0 ? depth : i === 1 ? .62 : i === 2 ? .2 + depth * .6 : .12 + charge * .85; n.rotation.z += (2.35 - v * 4.71 + Math.sin(t * 5 + i) * .02 - n.rotation.z) * Math.min(1, dt * 4); });
    const d = dust.geometry.attributes.position; for (let i = 0; i < d.count; i++) { let y = d.getY(i) + dt * (.012 + (i % 5) * .004) * idle; if (y > 3.4) y = 0; d.setY(i, y); d.setX(i, d.getX(i) + Math.sin(t * .3 + i) * dt * .01 * idle); } d.needsUpdate = true;
    for (const o of tools.me) { const u = o.userData, s = size0() * (u.up ? 1.27 : 1); o.scale.setScalar(o.scale.x + (s - o.scale.x) * Math.min(1, dt * 12)); }
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.v.y -= 6 * dt; b.o.position.addScaledVector(b.v, dt); if (b.o.position.y < .02 && Math.abs(b.o.position.x) < 2) { b.o.position.y = .02; b.v.y *= -.35; b.v.x *= .6; b.v.z *= .6; } b.o.rotation.x += dt * 9 * b.life; b.o.rotation.z += dt * 7 * b.life; b.o.scale.setScalar(Math.min(1, b.life * 3)); if (b.life < 0) { scene.remove(b.o); bits.splice(i, 1); } }
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; const k = p.t / p.d; p.o.position.y += dt * .35; p.o.position.x += Math.sin(p.t * 3 + p.w) * dt * .06; p.o.scale.setScalar(.1 + k * .55); p.o.material.opacity = Math.max(0, .34 * (1 - k)) * Math.min(1, p.t * 6); if (k >= 1) { scene.remove(p.o); p.o.material.dispose(); puffs.splice(i, 1); } }
  }
  const shardG = new T.TetrahedronGeometry(.03); let sparkM;
  function shards(p) {
    sparkM = sparkM || new T.MeshBasicMaterial({ color: new T.Color(6, 3, 1) });
    for (let i = 0; i < 26; i++) { const hot = i > 13, o = mesh(hot ? ball(.007, 6) : shardG, hot ? sparkM : M.steel, p.x + (Math.random() - .5) * .1, p.y + .28, p.z + (Math.random() - .5) * .1, scene); bits.push({ o, life: .8 + Math.random() * .9, v: V((Math.random() - .5) * 2.6, .8 + Math.random() * 2.2, (Math.random() - .5) * 2.6) }); }
    for (let i = 0; i < 7; i++) { const o = new T.Sprite(new T.SpriteMaterial({ map: M.glowTex, color: 0x6f6a66, transparent: true, opacity: 0, depthWrite: false })); o.position.set(p.x, p.y + .42 + i * .03, p.z); o.renderOrder = 5; scene.add(o); puffs.push({ o, t: -i * .16, d: 2 + Math.random(), w: Math.random() * 6 }); }
  }
  const dishful = s => { for (const w of SIDES) { dishes[w].visible = !!s[w]; dishes[w].userData.pearls.forEach((o, i) => { o.visible = !!s[w] && i < (s[w].pearls || 0); }); } };

  // ---- what the game asks for
  const api = {
    speed: 1, init,
    icons() {
      const s = new T.Scene(), c = new T.PerspectiveCamera(26, 1, .1, 10), out = {}; s.background = col(0x2a0d18); s.environment = scene.environment; c.position.set(.32, .72, 1.0); c.lookAt(0, .11, 0); const k = new T.DirectionalLight(col(0xffdfb0), 1.5); k.position.set(-1, 2, 1.4); const r = new T.DirectionalLight(col(0x6ff0e4), 1.6); r.position.set(1.4, .8, -1.5); s.add(k, r);
      ren.setSize(144, 144, false); targets(144, 144);
      for (const n of Object.keys(Art.makers)) { const o = Art.tool(n); o.rotation.y = -.35; s.add(o); draw(s, c); out[n] = canvas.toDataURL('image/png'); s.remove(o); }
      size(); return out;
    },
    // Seats the crew: null for the two-sided duel, or the sides in play at a shared table.
    seat(sides, plates = true) {
      party = !!sides; for (const w of SIDES) while (tools[w].length) scene.remove(tools[w].pop()); arrange();
      for (const w in suits) suits[w].plate.visible = plates; for (const w in suits) suits[w].root.visible = sides ? sides.includes(w) : w === 'foe'; this.reset(); size();
    },
    // Screen position just above a player's helmet, for name labels.
    above(w) { const v = V(0, party && w !== 'foe' ? 2.62 : 2.55, w === 'foe' ? -2.25 : -2.1); suits[w].root.localToWorld(v); v.project(cam); const b = canvas.getBoundingClientRect(); return [(v.x + 1) / 2 * b.width, (1 - v.y) / 2 * b.height]; },
    setDepth(m) { depth = clamp(Math.log10(Math.max(10, m) / 10) / 3.1); },
    setLamps(s) {
      for (const w of SIDES) {
        if (!s[w]) { while (lamps[w].length) scene.remove(lamps[w].pop()); continue; }
        while (lamps[w].length > s[w].max) { const l = lamps[w].pop(); shards(l.position); scene.remove(l); }
        while (lamps[w].length < s[w].max) lamps[w].push(lamp(w, lamps[w].length));
        lamps[w].forEach((l, i) => { const lit = i < s[w].lamps; if (l.userData.lit && !lit) shards(l.position); l.userData.lit = lit; });
      }
    },
    setProps(s) { for (const w of SIDES) { boots[w].visible = !!s[w] && s[w].boots; knots[w].visible = !!s[w] && s[w].tied; if (suits[w]) suits[w].gone = party && !!s[w] && s[w].lamps <= 0; } keyProp.visible = s.wound; dishful(s); },
    async setTools(s) {
      const jobs = []; dishful(s);
      for (const w of SIDES) {
        const want = s[w] ? [...s[w].tools] : [], held = [];
        for (const o of tools[w]) { const i = want.indexOf(o.userData.k); if (i >= 0) { want.splice(i, 1); held.push(o); } else jobs.push(move(o, V(0, 1.2, 0), 380, .4).then(() => scene.remove(o))); }
        for (const k of want) { const o = Art.tool(k); o.userData = { k }; o.scale.setScalar(size0()); o.rotation.y = (Math.random() - .5) * .7 + { me: 0, foe: PI, left: -PI / 2, right: PI / 2 }[w]; o.position.copy(toolAt(w, 3)).setY(2.6); scene.add(o); held.push(o); }
        // Keep table order the same as the tray order.
        tools[w] = (s[w] ? s[w].tools : []).map(k => held.splice(held.findIndex(o => o.userData.k === k), 1)[0]);
        tools[w].forEach((o, i) => { o.userData.i = i; o.userData.w = w; const p = toolAt(w, i); if (o.position.distanceTo(p) > .01) jobs.push(move(o, p, 420, .15)); });
      }
      await Promise.all(jobs);
    },
    async lay(tube, onEach) {
      const show = tube.map(c => c.hot).sort((a, b) => b - a), n = show.length;
      for (let i = 0; i < n; i++) { const c = Art.capsule(show[i]); const z = party ? 1.52 : 1.78; c.scale.setScalar(party ? 1.2 : 1.35); c.position.set((i - (n - 1) / 2) * (party ? .26 : .3), 1.6, z); scene.add(c); laid.push(c); move(c, V(c.position.x, 0, z), 260); onEach('clink'); await tween(130, () => { }); }
    },
    async stow(onEach) {
      // Picked up in a shuffled order, so watching the hands tells you nothing.
      while (laid.length) { const c = laid.splice(Math.floor(Math.random() * laid.length), 1)[0]; await move(c, V(0, .95, 0), 230, .35); onEach('load'); scene.remove(c); }
    },
    async eject(hot) { const c = Art.capsule(hot); c.scale.setScalar(1.5); c.position.set(0, .8, 0); scene.add(c); await move(c, V(-.1, 0, .85), 420, .6); await tween(650, () => { }); await move(c, V(-.6, -.6, 2.8), 260); scene.remove(c); },
    async peek(hot) { const c = Art.capsule(hot); c.scale.setScalar(1.9); c.position.set(0, .75, .2); scene.add(c); await move(c, V(0, 1.1, 1.3), 350); await tween(900, k => { c.rotation.y = k * 3; }); await move(c, V(0, .7, 0), 260); scene.remove(c); },
    async aim(target) { const a = horn.rotation.y, to = { me: 0, foe: PI, left: -PI / 2, right: PI / 2 }[target]; if (to === undefined && party) return; const w = (to === undefined ? PI / 2 : to) - a, b = a + Math.atan2(Math.sin(w), Math.cos(w)); await tween(520, k => { horn.rotation.y = a + (b - a) * k; }); },
    async wind(who) { if (who !== 'me') this.reach(who); await tween(1100, k => { charge = k; jar.position.x = calm ? 0 : (Math.random() - .5) * .014 * k; }); jar.position.x = 0; tween(260, k => { charge = 1 - k; }); },
    reach(w = 'foe') { if (!suits[w]) return; const h = suits[w].hands[1], home = h.userData.home; move(h, V(.42, .5, -.5), 420, .3).then(() => tween(500, () => { })).then(() => move(h, home, 420, .2)); },
    async bolt(target) {
      const me = target === 'me', q = r => target === 'left' ? V(-r, 0, .1) : target === 'right' ? V(r, 0, .1) : V(0, 0, -r), a = me ? V(0, .86, .55) : q(.55).setY(.86), b = me ? V(-.3, 2.3, 3.7) : q(1.45).setY(1.6); flash = calm ? .25 : 1; shake = calm ? 0 : .2; if (suits[target]) { suits[target].hurt = 1.3; crack(suits[target]); }
      const m = new T.MeshBasicMaterial({ color: new T.Color(5, 9, 8.5) }), zig = (p, q, n, j) => { const l = [p]; for (let i = 1; i < n; i++) l.push(p.clone().lerp(q, i / n).add(V((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j))); l.push(q); return l; };
      const strike = () => { boltG.children.forEach(o => o.geometry.dispose()); boltG.clear(); for (let i = 0; i < 3; i++) { const l = zig(a, b, 13, i ? .42 : .22), path = new T.CurvePath(); for (let j = 1; j < l.length; j++) path.add(new T.LineCurve3(l[j - 1], l[j])); mesh(new T.TubeGeometry(path, 60, i ? .006 : .016, 5), m, 0, 0, 0, boltG); for (let k = 2; k < 11; k += 3) { const e = l[k].clone().add(V((Math.random() - .5) * 1.1, (Math.random() - .3) * .9, (Math.random() - .5) * .6)), z = zig(l[k], e, 5, .13), c = new T.CurvePath(); for (let j = 1; j < z.length; j++) c.add(new T.LineCurve3(z[j - 1], z[j])); mesh(new T.TubeGeometry(c, 16, .004, 4), m, 0, 0, 0, boltG); } } };
      for (let i = 0; i < (calm ? 1 : 4); i++) { strike(); await tween(75, () => { }); } boltG.clear();
      if (target === 'me') { black = 1; await tween(1300, () => { }); await tween(1300, k => { black = 1 - k; }); } else await tween(700, () => { });
    },
    async crush() { shake = calm ? 0 : .12; await tween(900, () => { }); },
    async travel(up) { dawn = 0; await tween(2400, k => { fall = Math.sin(k * PI) * (up ? -1 : 1); if (up) { dawn = k; depth *= 1 - k * .1; } }); fall = 0; },
    reset() { dawn = 0; black = 0; charge = 0; for (const w in suits) { const o = suits[w]; o.gone = false; o.crackG.clearRect(0, 0, 512, 512); o.crackT.needsUpdate = true; } horn.rotation.y = PI / 2; while (laid.length) scene.remove(laid.pop()); for (const w of SIDES) while (lamps[w].length) scene.remove(lamps[w].pop()); },
    pick(x, y) {
      const b = canvas.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam);
      const h = r.intersectObjects(SIDES.flatMap(w => tools[w]), true)[0]; let o = h && h.object; while (o && !o.userData.k) o = o.parent; return o ? o.userData : null;
    },
    lift(i) { tools.me.forEach((o, j) => { o.userData.up = j === i; }); },
    wait: ms => tween(ms, () => { }), stats: () => ({ res, W, H, calls: ren.info.render.calls, programs: ren.info.programs.length }), render: () => draw(scene, cam),
  };
  return api;
})();
