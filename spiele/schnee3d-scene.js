/* Schneeballschlacht 3D: Welt und Figuren (Low-Poly, im Code gebaut).
   ES-Modul. THREE wird hereingereicht (siehe vendor/three/three.module.min.js).
   createWorld(THREE, { duell: true }) baut die Seitenansicht fürs Duell: Iglu als Hindernis in der Mitte (z = DUELL_Z), ohne Mauer.
   Koordinaten: Kind steht bei z≈1, blickt nach -z ins Feld; Ziele 8–22 m entfernt, Feld ~14 m breit.
   Alle Figuren schauen im Modell nach +z (zur Kamera); das Kind wird in der Welt umgedreht (kidSpot.rotY). */

const C = {
  red: 0xc8202a, green: 0x1f5a2c, lightGreen: 0x56a82e, gold: 0xd4a640,
  snow: 0xf4f8ff, snowShade: 0xc9d6f0, skin: 0xf5ab74, hair: 0xffd54f, hairDark: 0xe0aa30,
  moss: 0x7a9a2e, mossDark: 0x5b7a1e, hood: 0x1d4a26, hoodIn: 0x123318,
  jeans: 0x34508c, boot: 0x6b3f22, bark: 0x6b4a2e, fir: 0x2c6b3c, firDark: 0x1d4f2e,
  bear: 0xfbfbf7, bearShade: 0xe8e4da, ink: 0x1b1b24
};

/* ---------- kleine Helfer ---------- */
const cache = new Map();     // Materialien/Texturen, die von allen Figuren geteilt werden
function once(key, make) {
  if (!cache.has(key)) { const v = make(); if (v && v.isBufferGeometry) v.userData.shared = true; cache.set(key, v); }
  return cache.get(key);
}

function gradientMap(THREE) {
  return once('grad', () => {
    const d = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
    const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  });
}
/* Toon-Material für Figuren (geteilt pro Farbe) */
function toon(THREE, color, extra) {
  const key = 'toon' + color + (extra ? JSON.stringify(Object.keys(extra)) + (extra.key || '') : '');
  return once(key, () => {
    const o = Object.assign({ color, gradientMap: gradientMap(THREE) }, extra || {});
    delete o.key;
    return new THREE.MeshToonMaterial(o);
  });
}
function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function canvasTex(THREE, key, w, h, draw) {
  return once(key, () => {
    const c = canvas(w, h); draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  });
}
/* Geometrie einfärben (Vertex-Farben) und mehrere zu einer zusammenfügen (spart Draw-Calls) */
function paint(THREE, geo, color, jitter) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i += 3) {
    const k = jitter ? 1 - rnd() * jitter : 1;
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = c.r * k; col[(i + j) * 3 + 1] = c.g * k; col[(i + j) * 3 + 2] = c.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
function place(geo, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  geo.scale(sx, sy, sz); if (rx) geo.rotateX(rx); if (rz) geo.rotateZ(rz); if (ry) geo.rotateY(ry); geo.translate(x, y, z); return geo;
}
function merge(THREE, list, flat) {
  let n = 0; list.forEach(g => { n += g.attributes.position.count; });
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  list.forEach(g => {
    pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count; g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (flat) out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}
/* Starres Körperteil aus mehreren farbigen Stücken = 1 Draw-Call. items: [geometry, color]; flat: true = kantig, 'soft' = weich (Lambert) */
function part(THREE, key, items, flat) {
  const geo = once('part:' + key, () => merge(THREE, items().map(([g, c]) => paint(THREE, g, c)), false));
  const mat = flat === 'soft'
    ? once('vcL', () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xa0623e }))
    : once('vc' + (flat ? 'F' : 'S'), () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap(THREE), side: THREE.DoubleSide }));
  return new THREE.Mesh(geo, mat);
}
/* Ecken leicht verrücken: wirkt handgemacht (vor dem Einfärben aufrufen) */
function wobble(geo, amt, seed = 1) {
  const p = geo.attributes.position, key = v => Math.round(v * 1000);
  const rnd = (x, y, z) => { const s = Math.sin(key(x) * 12.9898 + key(y) * 78.233 + key(z) * 37.719 + seed) * 43758.5453; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + rnd(x, y, z) * amt, y + rnd(y, z, x) * amt, z + rnd(z, x, y) * amt);
  }
  return geo;
}
function mesh(THREE, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m;
}
function blobShadow(THREE, r) {
  const tex = canvasTex(THREE, 'blob', 64, 64, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(10,20,50,0.55)'); gr.addColorStop(1, 'rgba(10,20,50,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const mat = once('blobMat', () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  const m = new THREE.Mesh(once('blobGeo', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), mat);
  m.scale.set(r * 2, 1, r * 2); m.position.y = 0.02; m.renderOrder = 1;
  return m;
}
/* Vorderseite einer Kugel (für gemalte Gesichter) */
function faceCap(THREE, r, width, top, height) {
  return new THREE.SphereGeometry(r, 24, 16, Math.PI / 2 - width / 2, width, top, height);
}
const lerp = (a, b, k) => a + (b - a) * k;
/* fester Zufall, damit die Welt jedes Mal gleich aussieht */
let seed = 7;
function rnd() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const ease = k => k * k * (3 - 2 * k);
/* Figur in eine äußere Gruppe packen und skalieren; userData (anim, hand, radius, center) gilt für die äußere Gruppe */
function sized(THREE, inner, scale) {
  const outer = new THREE.Group(); outer.name = inner.name;
  inner.scale.setScalar(scale); outer.add(inner);
  outer.userData = inner.userData;
  outer.userData.radius *= scale; outer.userData.center.multiplyScalar(scale);
  return outer;
}

/* ---------- Welt ---------- */
export const DUELL_Z = -4;      // Ebene, in der das Duell spielt
export function createWorld(THREE, opts = {}) {
  const reduced = !!opts.reducedMotion, duell = !!opts.duell;
  seed = 7;
  const scene = new THREE.Scene();
  const own = [];                 // alles, was dispose() freigeben soll
  const keep = (x) => { own.push(x); return x; };
  scene.background = new THREE.Color(0x0d1736);
  scene.fog = new THREE.Fog(0x1a2b5c, 26, 120);

  // Himmel: Verlauf von tiefblau oben zu hellerem Blau am Horizont
  const skyMat = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x070d2a) }, mid: { value: new THREE.Color(0x1a2f6e) }, bot: { value: new THREE.Color(0x4a6aa8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h < 0.12 ? mix(bot, mid, smoothstep(-0.05, 0.12, h)) : mix(mid, top, smoothstep(0.12, 0.6, h)); gl_FragColor = vec4(c,1.0);\n#include <colorspace_fragment>\n}'
  }));
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(300, 24, 12)), skyMat);
  sky.renderOrder = -10; scene.add(sky);

  // Sterne: ein Points-Objekt
  const starTex = keep(starTexture(THREE));
  const N = reduced ? 300 : 520, sp = new Float32Array(N * 3), ss = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 1.3 - Math.PI * 1.15, e = 0.08 + Math.pow(rnd(), 0.7) * 1.2;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * 280; sp[i * 3 + 1] = Math.sin(e) * 280; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 280;
    ss[i] = rnd();
  }
  const starGeo = keep(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = keep(new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: false, map: starTex, transparent: true, depthWrite: false, fog: false, color: 0xfff6d8 }));
  const stars = new THREE.Points(starGeo, starMat); scene.add(stars);
  // ein paar große Funkelsterne
  const bigGeo = keep(new THREE.BufferGeometry());
  const bp = [];
  for (let i = 0; i < 14; i++) { const a = -Math.PI * 0.5 + (rnd() - 0.5) * 2.2, e = 0.25 + rnd() * 0.7; bp.push(Math.sin(a) * Math.cos(e) * 270, Math.sin(e) * 270, -Math.cos(a) * Math.cos(e) * 270); }
  bigGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const bigMat = keep(new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, map: starTex, transparent: true, depthWrite: false, fog: false, color: 0xffe9a8 }));
  scene.add(new THREE.Points(bigGeo, bigMat));

  // Mond mit Schein
  const moonTex = keep(glowTexture(THREE, 'rgba(255,244,214,1)', 'rgba(255,240,200,0)'));
  const moonMat = keep(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false }));
  const moon = new THREE.Sprite(moonMat); moon.position.set(-70, 72, -230); moon.scale.set(70, 70, 1); scene.add(moon);
  const moonDisk = new THREE.Mesh(keep(new THREE.CircleGeometry(9, 24)), keep(new THREE.MeshBasicMaterial({ color: 0xfff7e0, fog: false })));
  moonDisk.position.set(-70, 72, -229); moonDisk.lookAt(0, 0, 0); scene.add(moonDisk);

  // Berge (Nebelhorn-Kette): eine zusammengefügte Geometrie mit Schneekappen
  const flatMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const peaks = [];
  const ranges = [
    { z: -150, n: 9, h: [42, 70], r: [34, 48], rock: 0x3b4d86, xs: 360 },
    { z: -95, n: 8, h: [22, 40], r: [22, 32], rock: 0x4b5f98, xs: 260 }
  ];
  ranges.forEach((R, ri) => {
    for (let i = 0; i < R.n; i++) {
      const x = -R.xs / 2 + (i + 0.5) * R.xs / R.n + (rnd() - 0.5) * 18;
      let h = lerp(R.h[0], R.h[1], rnd());
      if (ri === 0 && i === 4) h = 82; // das Nebelhorn in der Mitte
      const r = lerp(R.r[0], R.r[1], rnd());
      const cone = wobble(new THREE.ConeGeometry(r, h, 7, 4), 2.5, i + ri * 10);
      cone.translate(x, h / 2 - 2, R.z + (rnd() - 0.5) * 10);
      const g = cone.toNonIndexed(); cone.dispose();
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      const rock = new THREE.Color(R.rock), snow = new THREE.Color(0xe9f0ff), tmp = new THREE.Color();
      for (let v = 0; v < p.count; v += 3) {
        const yAvg = (p.getY(v) + p.getY(v + 1) + p.getY(v + 2)) / 3;
        const k = (yAvg + 2) / h;
        tmp.copy(k > 0.58 ? snow : rock).multiplyScalar(0.85 + rnd() * 0.15);
        for (let j = 0; j < 3; j++) { col[(v + j) * 3] = tmp.r; col[(v + j) * 3 + 1] = tmp.g; col[(v + j) * 3 + 2] = tmp.b; }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
      peaks.push(g);
    }
  });
  const mountains = new THREE.Mesh(keep(merge(THREE, peaks, true)), flatMat); scene.add(mountains);

  // Schneeboden mit sanften Hügeln
  const groundGeo = keep(new THREE.PlaneGeometry(160, 140, 40, 34).rotateX(-Math.PI / 2));
  {
    const p = groundGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const field = Math.abs(x) < 9 && z > -26 && z < 6;
      let y = Math.sin(x * 0.11) * 1.2 + Math.cos(z * 0.09 + x * 0.05) * 1.4 + (rnd() - 0.5) * 0.35;
      y *= field ? 0.08 : Math.min(1, (Math.abs(x) - 6) / 10 + Math.max(0, -z - 26) / 12);
      if (z < -40) y += (-z - 40) * 0.35;
      p.setY(i, Math.max(-0.1, y));
    }
    groundGeo.translate(0, 0, -45);
    const g2 = paint(THREE, groundGeo.toNonIndexed(), 0xe2ecff, 0.1);
    groundGeo.copy(g2); g2.dispose(); groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(groundGeo, flatMat); scene.add(ground);

  // Deckung und Bahnen: Figuren laufen seitwärts entlang lane.z (x etwa lane.x ± 6)
  const lanes = [{ x: 0, z: -9 }, { x: 0, z: -14 }, { x: 0, z: -19.5 }];
  const cover = [
    { x: -4.2, z: -9, kind: 'mound' }, { x: 3.6, z: -9, kind: 'tree' },
    { x: -1.2, z: -14, kind: 'mound' }, { x: 4.8, z: -14, kind: 'mound' }, { x: -5.6, z: -14, kind: 'tree' },
    { x: 1.8, z: -19.5, kind: 'tree' }, { x: -3.4, z: -19.5, kind: 'mound' }, { x: 6, z: -19.5, kind: 'tree' }
  ];

  // Tannen: eine InstancedMesh für alle (Stamm + 3 Etagen + Schneehauben in einer Geometrie)
  const treeGeo = keep(makeTreeGeometry(THREE));
  const treeSpots = [];
  cover.filter(c => c.kind === 'tree').forEach(c => treeSpots.push([c.x, c.z - 0.6, 1.15]));
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, x = side * (9.5 + rnd() * 30), z = 8 - rnd() * 70;
    treeSpots.push([x, z, 0.9 + rnd() * 1.1]);
  }
  for (let i = 0; i < 26; i++) treeSpots.push([(rnd() - 0.5) * 70, -30 - rnd() * 22, 1 + rnd() * 1.4]);
  const iglooPos = { x: -7, z: -24 };
  for (let i = treeSpots.length - 1; i >= 0; i--) if (Math.hypot(treeSpots[i][0] - iglooPos.x, treeSpots[i][1] - iglooPos.z) < 6) treeSpots.splice(i, 1);
  const trees = new THREE.InstancedMesh(treeGeo, flatMat, treeSpots.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  treeSpots.forEach(([x, z, s], i) => {
    Q.setFromAxisAngle(up, rnd() * 6.28); S.set(s, s * (0.9 + rnd() * 0.25), s); P.set(x, groundHeight(groundGeo, x, z) - 0.05, z);
    M.compose(P, Q, S); trees.setMatrixAt(i, M);
  });
  scene.add(trees);

  // Schneehaufen: InstancedMesh
  const moundGeo = keep(paint(THREE, wobble(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 3), C.snow, 0.06));
  moundGeo.computeVertexNormals();
  const moundSpots = cover.filter(c => c.kind === 'mound').map(c => [c.x, c.z - 0.5, 1.5, 1.15]);
  for (let i = 0; i < 10; i++) moundSpots.push([(i % 2 ? 1 : -1) * (8 + rnd() * 10), -4 - rnd() * 24, 0.8 + rnd() * 1.2, 0.5 + rnd() * 0.4]);
  for (let i = 0; i < 22; i++) moundSpots.push([(rnd() - 0.5) * 15, -3 - rnd() * 20, 0.15 + rnd() * 0.25, 0.08 + rnd() * 0.12]);
  const mounds = new THREE.InstancedMesh(moundGeo, flatMat, moundSpots.length);
  moundSpots.forEach(([x, z, s, h], i) => { Q.setFromAxisAngle(up, i); S.set(s * 1.3, h, s); P.set(x, -0.05, z); M.compose(P, Q, S); mounds.setMatrixAt(i, M); });
  scene.add(mounds);

  // Leuchtendes Iglu hinten
  const igloo = makeIgloo(THREE, keep); igloo.position.set(iglooPos.x, 0, iglooPos.z); igloo.rotation.y = Math.atan2(0.5 - iglooPos.x, 3 - iglooPos.z); igloo.scale.setScalar(1.25); scene.add(igloo);
  if (duell) {                    // Hindernis: Kuppelradius 1,4 wie in Schnee3DLogic.TARGETS.iglu
    igloo.position.set(0, 0, DUELL_Z); igloo.rotation.y = 0; igloo.scale.setScalar(0.58);
    igloo.getObjectByName('schein').visible = false;
  }

  // Schneemauer vorne (Deckung des Kindes)
  const wallZ = -0.9;
  const wall = new THREE.Mesh(keep(makeWallGeometry(THREE)), keep(new THREE.MeshLambertMaterial({ vertexColors: true }))); wall.position.set(0, 0, wallZ); wall.visible = !duell; scene.add(wall);

  // Licht: kaltes Mondlicht + Himmel, warmes Iglu-Licht und warmes Füll-Licht von vorn
  scene.add(new THREE.HemisphereLight(0x9cb6ff, 0x24326a, 1.35));
  const moonLight = new THREE.DirectionalLight(0xc4d6ff, 1.4); moonLight.position.set(-20, 30, -25); scene.add(moonLight);
  const warmFill = new THREE.DirectionalLight(0xffc68a, 0.12); warmFill.position.set(6, 6, 12); scene.add(warmFill);
  const iglooLight = new THREE.PointLight(0xffa040, 14, 10, 1.8); iglooLight.position.set(iglooPos.x + 1, 1.8, iglooPos.z + 4); scene.add(iglooLight);
  if (duell) {                    // Gesichter von vorn beleuchten
    iglooLight.position.set(0, 0.5, DUELL_Z + 2.6);
    const front = new THREE.DirectionalLight(0xffe2c0, 0.9); front.position.set(0, 8, 14); scene.add(front);
  }
  let glow = duell ? 2 : 90;
  if (duell) iglooLight.intensity = glow;
  // Duell: Iglu nur in der ersten Runde zeigen
  const showIgloo = on => { igloo.visible = on; glow = on ? 2 : 0; iglooLight.intensity = glow; };

  // Kamera hinter dem Kind
  // Kind steht hinter der Mauer an der mittleren von 3 Stellen (x kommt im Spiel aus Schnee3DLogic.SPOTS)
  const kidSpot = { x: 0, y: 0, z: 0.4, rotY: Math.PI + 0.12, scale: 0.85 };
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 600);
  fitCamera(camera, 16 / 9);
  camera.userData.fit = (aspect) => fitCamera(camera, aspect);

  function update(t) {           // optional: Sterne funkeln, Iglu-Licht flackert
    if (reduced) return;
    starMat.opacity = 0.85 + Math.sin(t * 1.7) * 0.15;
    bigMat.size = 9 + Math.sin(t * 2.3) * 1.5;
    iglooLight.intensity = glow * (1 + Math.sin(t * 7.1) * 0.055 + Math.sin(t * 13.3) * 0.033);
  }

  function dispose() {
    scene.traverse(o => {
      // geteilte Figuren-Geometrien (Cache, .glb) bleiben für den nächsten Start heil
      if (o.geometry && !own.includes(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose();
    });
    own.forEach(x => x.dispose && x.dispose());
    trees.dispose(); mounds.dispose();
  }

  // Bodenhöhe an (x, z) per Strahl von oben (der Boden ist leicht hügelig), z. B. für Landeschatten
  const downRay = new THREE.Raycaster(), rayFrom = new THREE.Vector3(), rayDir = new THREE.Vector3(0, -1, 0);
  function groundY(x, z) {
    downRay.set(rayFrom.set(x, 20, z), rayDir);
    const hit = downRay.intersectObject(ground, false)[0];
    return hit ? hit.point.y : 0;
  }

  return { scene, camera, lanes, cover, iglooPos, wallZ, kidSpot, groundY, showIgloo, update, dispose };
}

/* Kamera ans Seitenverhältnis anpassen: hinter und über dem Kind (Kind an Stelle x = 0, Spiel verschiebt seitlich).
   Etwas weiter weg und mit engem Blickwinkel: das Kind ist klein unten im Bild, die Grinche hinten gut zu sehen.
   Hochformat: höher und weiter hinten, damit das Feld in die Breite passt. */
export const CAM = { x: 0.55, y: 3.4, z: 10.4, lookX: 0.15, lookY: 0.9, vfov: 34,      // quer
                     px: 0.3, py: 3.0, pz: 5.6, plookX: 0, plookY: 1.4, phfov: 50 };   // schmales Hochformat
/* Seitenansicht: beide Figuren und die Flugbahn passen immer ins Bild, quer wie hochkant */
export function fitDuellCamera(camera, aspect) {
  const k = Math.min(1, Math.max(0, (1.3 - aspect) / 0.75));
  const fov = lerp(34, 56, k), tan = Math.tan(fov / 2 * Math.PI / 180);
  const dist = Math.max(8 / 2 / tan, 12.4 / 2 / (tan * aspect));     // Mindesthöhe 8 m, Mindestbreite 12,4 m
  const y = lerp(2.9, 4.6, k);
  camera.position.set(0, y + 0.6, DUELL_Z + dist); camera.lookAt(0, y, DUELL_Z);
  camera.aspect = aspect; camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
export function fitCamera(camera, aspect) {
  const k = Math.min(1, Math.max(0, (1.3 - aspect) / 0.75));   // 0 = quer, 1 = schmales Hochformat
  camera.position.set(lerp(CAM.x, CAM.px, k), lerp(CAM.y, CAM.py, k), lerp(CAM.z, CAM.pz, k));
  camera.lookAt(lerp(CAM.lookX, CAM.plookX, k), lerp(CAM.lookY, CAM.plookY, k), -15);
  // quer: fester senkrechter Blickwinkel; schmal: so viel, dass die Feldbreite (phfov) reinpasst
  const vPortrait = 2 * Math.atan(Math.tan(CAM.phfov / 2 * Math.PI / 180) / aspect) * 180 / Math.PI;
  camera.aspect = aspect;
  camera.fov = Math.min(72, Math.max(CAM.vfov, lerp(CAM.vfov, vPortrait, k)));
  camera.updateProjectionMatrix();
}

function groundHeight(geo, x, z) {
  // grobe Annäherung: nächster Eckpunkt
  const p = geo.attributes.position; let best = 1e9, y = 0;
  for (let i = 0; i < p.count; i += 7) { const d = (p.getX(i) - x) ** 2 + (p.getZ(i) - z) ** 2; if (d < best) { best = d; y = p.getY(i); } }
  return Math.max(0, y);
}

function starTexture(THREE) {
  const c = canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,220,0.9)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture(THREE, inner, outer) {
  const c = canvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.18, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeTreeGeometry(THREE) {
  const parts = [paint(THREE, place(new THREE.CylinderGeometry(0.16, 0.22, 0.8, 6), 0, 0.4, 0), C.bark)];
  const tiers = [[1.35, 1.5, 1.2], [1.05, 1.3, 2.0], [0.72, 1.1, 2.7]];
  tiers.forEach(([r, h, y], i) => {
    parts.push(paint(THREE, wobble(place(new THREE.ConeGeometry(r, h, 8, 1), 0, y, 0), 0.07, i), i % 2 ? C.fir : C.firDark, 0.12));
    parts.push(paint(THREE, place(new THREE.ConeGeometry(r * 0.62, h * 0.42, 8, 1), 0, y + h * 0.31, 0), C.snow, 0.05));
  });
  return merge(THREE, parts, true);
}

function makeWallGeometry(THREE) {
  const parts = [];
  // gehäufte Schneeklumpen, leicht gebogen (Mitte etwas höher), keine harten Kanten
  for (let i = 0; i < 15; i++) {      // breit genug für alle 3 Ausweich-Stellen (x = -2.2 … 2.2)
    const x = -3.5 + i * 0.5, z = Math.pow(x / 4, 2) * 0.7, h = 0.5 + Math.sin(i * 1.7) * 0.05;
    parts.push(paint(THREE, place(wobble(new THREE.IcosahedronGeometry(0.42, 2), 0.03, i), x, 0.18, z, 1.05, h * 1.25, 0.8, x * 0.2), 0xeaf1ff, 0.03));
    parts.push(paint(THREE, place(wobble(new THREE.IcosahedronGeometry(0.3, 2), 0.025, i + 20), x + 0.22, 0.5 + Math.cos(i * 2.3) * 0.04, z + 0.02, 1.1, 0.7, 0.85, x * 0.2), C.snow, 0.02));
  }
  // Schneeball-Vorrat hinter der Mauer
  for (let i = 0; i < 6; i++) parts.push(paint(THREE, place(new THREE.IcosahedronGeometry(0.12, 1), 1.0 + (i % 3) * 0.25, 0.12 + (i > 2 ? 0.2 : 0), 0.75 + (i > 2 ? 0.05 : 0) + (i % 2) * 0.05), C.snow, 0.05));
  return merge(THREE, parts, false);
}

function makeIgloo(THREE, keep) {
  const g = new THREE.Group();
  const flat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a2a10 }));
  const parts = [];
  // Kuppel aus Blockreihen
  const rows = 5, R = 2.4;
  for (let r = 0; r < rows; r++) {
    const a0 = r / rows * Math.PI / 2, a1 = (r + 1) / rows * Math.PI / 2;
    const ring = new THREE.CylinderGeometry(R * Math.cos(a1), R * Math.cos(a0), R * (Math.sin(a1) - Math.sin(a0)), 14 - r * 2, 1, true);
    ring.translate(0, R * (Math.sin(a0) + Math.sin(a1)) / 2, 0);
    parts.push(paint(THREE, ring, r % 2 ? C.snow : 0xe4ecfb, 0.08));
  }
  parts.push(paint(THREE, place(new THREE.SphereGeometry(R * 0.32, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, R * 0.95, 0), C.snow));
  // Eingangstunnel
  const tunnel = new THREE.CylinderGeometry(0.9, 0.9, 1.4, 10, 1, true, -Math.PI / 2, Math.PI);
  parts.push(paint(THREE, place(tunnel, 0, 0, R * 0.95, 1, 1, 1, 0, Math.PI / 2), 0xe9f0ff, 0.06));
  const dome = new THREE.Mesh(keep(merge(THREE, parts, true)), flat);
  dome.material.side = THREE.DoubleSide;
  g.add(dome);
  // warm leuchtende Öffnung
  const glowMat = keep(new THREE.MeshBasicMaterial({ color: 0xffb648, fog: false }));
  const door = new THREE.Mesh(keep(new THREE.CircleGeometry(0.78, 16, 0, Math.PI)), glowMat);
  door.position.set(0, 0.02, R * 0.95 + 0.6); g.add(door);
  // Lichtschein um das Iglu
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(glowTexture(THREE, 'rgba(255,190,90,0.9)', 'rgba(255,150,60,0)')), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  halo.name = 'schein'; halo.position.set(0, 1.1, R + 0.9); halo.scale.set(6.5, 5, 1); g.add(halo);
  return g;
}

/* ---------- gemalte Gesichter ---------- */
function grinchFace(THREE, dizzy) {
  return canvasTex(THREE, 'grinchFace' + (dizzy ? 'D' : ''), 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(128, 128); g.scale(1.22, 1.22); g.translate(-128, -122);
    const eye = (x, flip) => {
      if (dizzy) {
        g.strokeStyle = '#2a1a08'; g.lineWidth = 9; g.beginPath();
        for (let a = 0; a < 12; a += 0.2) { const r = a * 1.7; g.lineTo(x + Math.cos(a * flip) * r, 100 + Math.sin(a * flip) * r * 0.7); }
        g.stroke(); return;
      }
      // schmale gelbe Augen, schräg
      g.save(); g.translate(x, 100); g.rotate(flip * 0.22);
      g.fillStyle = '#f5d630'; g.strokeStyle = '#2a3a10'; g.lineWidth = 6;
      g.beginPath(); g.ellipse(0, 0, 25, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#c0392b'; g.beginPath(); g.arc(flip * 4, 1, 8, 0, 7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(flip * 4, 1, 5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(flip * 4 - 2, -2, 2, 0, 7); g.fill();
      // Augenlid und frecher Brauen-Strich
      g.fillStyle = '#5b7a1e'; g.beginPath(); g.ellipse(0, -9, 28, 9, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#2b3d0e'; g.lineWidth = 9; g.beginPath(); g.moveTo(-28, -22 - flip * 4); g.quadraticCurveTo(0, -34, 30, -18 + flip * 6); g.stroke();
      g.restore();
    };
    eye(88, -1); eye(168, 1);
    // breites Grinsen
    g.fillStyle = '#3b0d12'; g.strokeStyle = '#2b3d0e'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(52, 150); g.quadraticCurveTo(128, 238, 206, 146); g.quadraticCurveTo(128, 178, 52, 150); g.closePath(); g.fill(); g.stroke();
    // Zähne
    g.fillStyle = '#fffbe8';
    g.beginPath(); g.moveTo(70, 158); g.quadraticCurveTo(128, 182, 190, 156); g.lineTo(186, 168); g.quadraticCurveTo(128, 192, 74, 170); g.closePath(); g.fill();
    // Zunge
    g.fillStyle = '#e0607a'; g.beginPath(); g.ellipse(140, 196, 20, 10, 0, 0, Math.PI * 2); g.fill();
    // Mundwinkel
    g.strokeStyle = '#2b3d0e'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(42, 140); g.quadraticCurveTo(50, 152, 56, 152); g.stroke();
    g.beginPath(); g.moveTo(216, 136); g.quadraticCurveTo(208, 150, 202, 150); g.stroke();
  });
}
function bearFace(THREE, ouch) {
  return canvasTex(THREE, 'bearFace' + (ouch ? 'O' : ''), 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    if (ouch) {
      g.strokeStyle = '#1b1b24'; g.lineWidth = 9;
      [[84, 1], [172, -1]].forEach(([x, s]) => { g.beginPath(); g.moveTo(x - 16, 96 - 10 * s * 0 - 8); g.lineTo(x + 16 * s * 0 + 0, 104); g.lineTo(x - 16 + 32 * 0, 112); g.stroke(); });
      g.beginPath(); g.moveTo(68, 88); g.lineTo(98, 104); g.lineTo(68, 118); g.stroke();
      g.beginPath(); g.moveTo(188, 88); g.lineTo(158, 104); g.lineTo(188, 118); g.stroke();
    } else {
      [84, 172].forEach(x => {
        g.fillStyle = '#1b1b24'; g.beginPath(); g.ellipse(x, 102, 13, 17, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4, 95, 5, 0, 7); g.fill();
      });
    }
    // Bäckchen
    g.fillStyle = 'rgba(240,120,140,0.45)';
    g.beginPath(); g.ellipse(58, 140, 18, 11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(198, 140, 18, 11, 0, 0, 7); g.fill();
  });
}
function scarfTex(THREE) {
  const t = canvasTex(THREE, 'scarf', 64, 16, (g) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#c8202a'; g.fillRect(i * 8, 0, 8, 16); }
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
function sweaterTex(THREE) {
  return canvasTex(THREE, 'sweater', 256, 128, (g, w, h) => {
    g.fillStyle = '#1f5a2c'; g.fillRect(0, 0, w, h);
    // rot-weiße Bänder mit Zickzack und Sternchen
    g.fillStyle = '#c8202a'; g.fillRect(0, 44, w, 30);
    g.fillStyle = '#ffffff';
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x + 8, 52); g.lineTo(x + 16, 44); g.fill(); g.beginPath(); g.moveTo(x, 74); g.lineTo(x + 8, 66); g.lineTo(x + 16, 74); g.fill(); }
    g.fillStyle = '#ffffff';
    for (let x = 10; x < w; x += 32) { star(g, x, 59, 5); }
    g.fillStyle = '#56a82e';
    for (let x = 0; x < w; x += 24) { g.fillRect(x + 6, 14, 8, 8); g.fillRect(x + 18, 98, 8, 8); }
    g.fillStyle = '#d4a640'; for (let x = 12; x < w; x += 48) star(g, x, 26, 6);
  });
}
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

/* ---------- Grinch (eigene Figur: kleiner zotteliger Moos-Kerl mit Kapuzenumhang) ---------- */
export function makeGrinch(THREE, models) {
  if (models && models.grinch) return grinchFromModel(THREE, models.grinch);
  const root = new THREE.Group(); root.name = 'grinch';
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.55));

  // Rumpf: zotteliger Bauch + Fransen + Umhang (1 Draw-Call)
  body.add(part(THREE, 'grinchBody', () => {
    const items = [[place(wobble(new THREE.IcosahedronGeometry(0.42, 1), 0.07, 2), 0, 0.62, 0, 1, 1.08, 0.9), C.moss]];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      items.push([place(new THREE.ConeGeometry(0.1, 0.24, 4), Math.sin(a) * 0.35, 0.27, Math.cos(a) * 0.3, 1, 1, 1, 0, Math.PI + Math.cos(a) * 0.4, -Math.sin(a) * 0.4), i % 2 ? C.moss : C.mossDark]);
    }
    // Umhang hinten: halber, offener Kegel von den Schultern bis zu den Knien
    items.push([place(new THREE.ConeGeometry(0.62, 1.05, 10, 1, true, Math.PI * 0.5, Math.PI), 0, 0.6, -0.06), C.hood]);
    // Schließe vorne am Hals
    items.push([place(new THREE.IcosahedronGeometry(0.06, 0), 0, 0.98, 0.3), C.gold]);
    items.push([place(new THREE.TorusGeometry(0.3, 0.06, 5, 14), 0, 0.98, 0.02, 1, 1, 1, 0, Math.PI / 2), C.hood]);
    return items;
  }, true));

  // Kopf: Fell, Nase, Ohrbüschel, Kapuze mit Zipfel und Bommel (1 Draw-Call) + gemaltes Gesicht
  const head = new THREE.Group(); head.position.set(0, 1.2, 0.04); body.add(head);
  head.add(part(THREE, 'grinchHead', () => {
    const it = [[place(wobble(new THREE.IcosahedronGeometry(0.36, 2), 0.03, 5), 0, 0, 0, 1.12, 0.95, 0.95), C.moss]];
    it.push([place(new THREE.IcosahedronGeometry(0.075, 1), 0, -0.02, 0.36, 1.1, 0.9, 1), C.mossDark]);
    [-1, 1].forEach(s => it.push([place(new THREE.ConeGeometry(0.08, 0.26, 4), s * 0.42, 0.05, 0, 1, 1, 1, 0, 0, -s * 1.25), C.moss]));
    // Kapuze: Schale hinten/oben, offen nach vorn
    const shell = new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.64);
    shell.rotateX(-Math.PI * 0.32);
    it.push([place(shell, 0, 0.02, -0.05, 1.08, 1, 1), C.hood]);
    it.push([place(new THREE.TorusGeometry(0.43, 0.06, 6, 20, Math.PI * 1.15), 0, 0.03, 0.12, 1.08, 1, 1, 0, -0.5, -Math.PI * 0.075), C.hoodIn]);
    it.push([place(new THREE.ConeGeometry(0.17, 0.62, 7), -0.1, 0.48, -0.32, 1, 1, 1, 0, -0.95, 0.55), C.hood]);
    it.push([place(new THREE.IcosahedronGeometry(0.085, 1), -0.3, 0.62, -0.62), C.gold]);
    return it;
  }, true));
  const faceMat = new THREE.MeshToonMaterial({ map: grinchFace(THREE, false), transparent: true, gradientMap: gradientMap(THREE), alphaTest: 0.05 });
  const face = mesh(THREE, once('gFace', () => faceCap(THREE, 0.372, 1.9, 0.78, 1.22)), faceMat);
  face.scale.set(1.12, 0.95, 0.95); head.add(face);

  // Arme (rechter wirft) mit drei langen Fingern
  function arm(s) {
    const a = new THREE.Group(); a.position.set(s * 0.36, 0.88, 0.02);
    a.add(part(THREE, 'grinchArm', () => {
      const it = [[new THREE.CapsuleGeometry(0.075, 0.38, 3, 6).translate(0, -0.22, 0), C.moss], [place(new THREE.IcosahedronGeometry(0.1, 1), 0, -0.48, 0), C.mossDark]];
      for (let i = -1; i <= 1; i++) it.push([place(new THREE.ConeGeometry(0.03, 0.15, 4), i * 0.045, -0.59, 0.02, 1, 1, 1, 0, Math.PI + 0.2), C.mossDark]);
      return it;
    }, true));
    const hand = new THREE.Object3D(); hand.position.set(0, -0.5, 0.05); a.add(hand);
    a.rotation.z = s * 0.45; body.add(a); return a;
  }
  const armL = arm(-1), armR = arm(1);
  function foot(s) {
    const f = new THREE.Group(); f.position.set(s * 0.18, 0.28, 0);
    f.add(part(THREE, 'grinchFoot', () => [
      [new THREE.CylinderGeometry(0.07, 0.08, 0.26, 6).translate(0, -0.13, 0), C.mossDark],
      [place(new THREE.SphereGeometry(0.14, 8, 6), 0, -0.24, 0.08, 1, 0.55, 1.6), C.mossDark]
    ], true));
    root.add(f); return f;
  }
  const footL = foot(-1), footR = foot(1);
  root.userData.hand = armR.children[1];
  root.userData.radius = 0.55; root.userData.center = new THREE.Vector3(0, 0.8, 0);

  const faces = { normal: grinchFace(THREE, false), dizzy: grinchFace(THREE, true) };
  root.userData.anim = grinchAnim({ body, head, armL, armR, footL, footR }, dizzy => {
    const want = dizzy ? faces.dizzy : faces.normal;
    if (faceMat.map !== want) { faceMat.map = want; faceMat.needsUpdate = true; }
  });
  root.userData.anim(0, 'idle');
  return sized(THREE, root, 1.2);
}
/* Bewegungen des Grinch (für Code- und Blender-Figur gleich). setDizzy(true) = Spiral-Augen */
function grinchAnim({ body, head, armL, armR, footL, footR }, setDizzy) {
  return function (t, state) {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1);
    head.rotation.set(0, 0, 0); footL.position.y = footR.position.y = 0.28; footL.rotation.x = footR.rotation.x = 0;
    armL.rotation.set(0, 0, -0.45); armR.rotation.set(0, 0, 0.45);
    setDizzy(state === 'hit');
    if (state === 'run') {
      const p = t * 14;
      body.position.y = Math.abs(Math.sin(p)) * 0.1; body.rotation.z = Math.sin(p) * 0.08; body.rotation.x = 0.12;
      footL.rotation.x = Math.sin(p) * 0.8; footR.rotation.x = -Math.sin(p) * 0.8;
      footL.position.y = 0.28 + Math.max(0, Math.sin(p)) * 0.08; footR.position.y = 0.28 + Math.max(0, -Math.sin(p)) * 0.08;
      armL.rotation.x = -Math.sin(p) * 0.9; armR.rotation.x = Math.sin(p) * 0.9;
    } else if (state === 'throw') {
      const k = (t % 0.9) / 0.9;                 // ausholen (0–0.55), werfen (0.55–0.75), nachziehen
      const back = k < 0.55 ? ease(k / 0.55) : k < 0.75 ? 1 - ease((k - 0.55) / 0.2) * 1.6 : -0.6 + ease((k - 0.75) / 0.25) * 0.6;
      armR.rotation.x = -back * 2.4; armR.rotation.z = 0.25;
      body.rotation.y = back * 0.35; body.rotation.x = -back * 0.12;
      armL.rotation.x = back * 0.6; head.rotation.z = back * 0.12;
    } else if (state === 'hit') {
      const w = Math.sin(t * 18);
      body.rotation.z = w * 0.25; body.rotation.x = -0.25; body.scale.set(1.08, 0.9, 1.08);
      armL.rotation.z = -1.9 + w * 0.3; armR.rotation.z = 1.9 - w * 0.3; head.rotation.z = -w * 0.2;
    } else { // idle: frech wippen, Hände reiben
      const p = t * 3;
      body.position.y = Math.abs(Math.sin(p)) * 0.04; body.rotation.z = Math.sin(p) * 0.05;
      armL.rotation.set(-0.9, 0, -0.2 + Math.sin(p * 2) * 0.12); armR.rotation.set(-0.9, 0, 0.2 - Math.sin(p * 2) * 0.12);
      head.rotation.z = Math.sin(p * 0.5) * 0.12; head.rotation.y = Math.sin(p * 0.37) * 0.25;
    }
  };
}

/* ---------- Flocke: runder kleiner Eisbär mit rot-weißem Schal ---------- */
export function makeFlocke(THREE, models) {
  if (models && models.flocke) return flockeFromModel(THREE, models.flocke);
  const root = new THREE.Group(); root.name = 'flocke';
  const scarfMat = toon(THREE, 0xffffff, { map: scarfTex(THREE), key: 'scarf' });
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.5));

  body.add(part(THREE, 'flockeBody', () => [
    [place(new THREE.SphereGeometry(0.42, 18, 14), 0, 0.48, 0, 1, 1.02, 0.92), C.bear],
    [place(new THREE.SphereGeometry(0.3, 14, 10), 0, 0.44, 0.17, 1, 1, 0.6), C.bearShade]
  ]));
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.04); body.add(head);
  head.add(part(THREE, 'flockeHead', () => {
    const it = [[new THREE.SphereGeometry(0.31, 18, 14), C.bear],
      [place(new THREE.SphereGeometry(0.13, 12, 8), 0, -0.07, 0.25, 1.15, 0.8, 0.9), C.bearShade],
      [place(new THREE.SphereGeometry(0.05, 10, 6), 0, -0.02, 0.36, 1.3, 0.85, 1), C.ink],
      [place(new THREE.TorusGeometry(0.04, 0.012, 4, 10, Math.PI), 0, -0.1, 0.352, 1, 1, 1, 0, 0, Math.PI), C.ink]];
    [-1, 1].forEach(s => {
      it.push([place(new THREE.SphereGeometry(0.09, 10, 8), s * 0.21, 0.24, -0.02, 1, 1, 0.6), C.bear]);
      it.push([place(new THREE.CircleGeometry(0.05, 10), s * 0.21, 0.24, 0.035), C.bearShade]);
    });
    return it;
  }));
  const faceMat = new THREE.MeshBasicMaterial({ map: bearFace(THREE, false), transparent: true, alphaTest: 0.05 });
  head.add(mesh(THREE, once('fFace', () => faceCap(THREE, 0.313, 1.8, 0.8, 1.1)), faceMat));
  // Schal: Ring + herabhängendes Ende
  const scarf = mesh(THREE, once('fScarf', () => new THREE.TorusGeometry(0.27, 0.075, 8, 20)), scarfMat, 0, 0.79, 0.02);
  scarf.rotation.x = Math.PI / 2 + 0.12; body.add(scarf);
  const tailMat = toon(THREE, 0xffffff, { map: canvasTex(THREE, 'scarfTail', 16, 64, (g) => { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#c8202a'; g.fillRect(0, i * 11, 16, 11); } g.fillStyle = '#c8202a'; for (let x = 0; x < 16; x += 4) g.fillRect(x, 58, 2, 6); }), key: 'tail' });
  const tail = mesh(THREE, once('fTail', () => new THREE.BoxGeometry(0.15, 0.3, 0.05).translate(0, -0.15, 0)), tailMat, 0.2, 0.78, 0.24); tail.rotation.set(-0.35, 0.3, 0.35); body.add(tail);
  // Arme und Füße
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * 0.36, 0.64, 0.05);
    a.add(part(THREE, 'flockeArm', () => [[new THREE.CapsuleGeometry(0.09, 0.16, 3, 8).translate(0, -0.12, 0), C.bear]]));
    a.rotation.z = s * 0.5; body.add(a); return a;
  });
  const feet = [-1, 1].map(s => {
    const f = part(THREE, 'flockeFoot', () => [
      [place(new THREE.SphereGeometry(0.12, 10, 8), 0, 0, 0, 1, 0.7, 1.3), C.bear],
      [place(new THREE.CircleGeometry(0.06, 10), 0, 0, 0.157), C.bearShade]]);
    f.position.set(s * 0.19, 0.08, 0.1); root.add(f); return f;
  });
  const hand = new THREE.Object3D(); hand.position.set(0, -0.22, 0); arms[1].add(hand);
  root.userData.hand = hand;
  root.userData.radius = 0.5; root.userData.center = new THREE.Vector3(0, 0.65, 0);
  const faces = { normal: bearFace(THREE, false), ouch: bearFace(THREE, true) };
  root.userData.anim = flockeAnim({ body, head, arms, feet, tail }, ouch => {
    const want = ouch ? faces.ouch : faces.normal;
    if (faceMat.map !== want) { faceMat.map = want; faceMat.needsUpdate = true; }
  });
  root.userData.anim(0, 'idle');
  return sized(THREE, root, 1.15);
}
/* Bewegungen von Flocke (Code- und Blender-Figur). tailRest: Ruhelage des Schal-Endes */
function flockeAnim({ body, head, arms, feet, tail }, setOuch, tailRest = [-0.35, 0.3, 0.35]) {
  return function (t, state) {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1); head.rotation.set(0, 0, 0);
    arms[0].rotation.set(0, 0, -0.5); arms[1].rotation.set(0, 0, 0.5); tail.rotation.set(tailRest[0], tailRest[1], tailRest[2]);
    feet.forEach(f => { f.position.y = 0.08; });
    setOuch(state === 'hit');
    if (state === 'run') {
      const p = t * 12;
      body.position.y = Math.abs(Math.sin(p)) * 0.08; body.rotation.z = Math.sin(p) * 0.12;
      feet.forEach((f, i) => { f.position.y = 0.08 + Math.max(0, Math.sin(p + i * Math.PI)) * 0.08; });
      arms[0].rotation.x = Math.sin(p) * 0.8; arms[1].rotation.x = -Math.sin(p) * 0.8; tail.rotation.x = 0.5;
    } else if (state === 'hit') {          // „Aua!“: zusammenzucken, Pfoten an den Kopf
      const w = Math.sin(t * 20);
      body.scale.set(1.08, 0.9, 1.08); body.rotation.z = w * 0.12;
      arms[0].rotation.set(0, 0, -2.6); arms[1].rotation.set(0, 0, 2.6); head.rotation.x = 0.15;
    } else if (state === 'throw') {       // Flocke wirft nicht, sie winkt
      arms[1].rotation.z = 2.4 + Math.sin(t * 9) * 0.4; body.rotation.z = -0.06;
    } else {                               // idle: watscheln, winken
      const p = t * 2.6;
      body.rotation.z = Math.sin(p) * 0.08; body.position.y = Math.abs(Math.sin(p)) * 0.03;
      head.rotation.z = Math.sin(p) * -0.1; arms[1].rotation.z = 0.5 + (Math.sin(p * 1.5) * 0.5 + 0.5) * 0.4;
    }
  };
}

/* ---------- Kind (Anton oder Emil) ---------- */
function faceAlpha(THREE) {
  return canvasTex(THREE, 'faceAlpha', 128, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.53); g.scale(1, 1.12);
    const gr = g.createRadialGradient(0, 0, w * 0.3, 0, 0, w * 0.47);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, w * 0.5, 0, 7); g.fill(); g.restore();
  });
}
export function makeKid(THREE, faceTexture, models, who = 'anton') {
  if (models && models[who]) return kidFromModel(THREE, models[who]);
  const root = new THREE.Group(); root.name = 'kid';
  const sweater = toon(THREE, 0xffffff, { map: sweaterTex(THREE), key: 'sweater' });
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.42));

  // Beine
  const legs = [-1, 1].map(s => {
    const l = new THREE.Group(); l.position.set(s * 0.11, 0.55, 0);
    l.add(part(THREE, 'kidLeg', () => [
      [new THREE.CapsuleGeometry(0.085, 0.36, 3, 8).translate(0, -0.25, 0), C.jeans],
      [place(new THREE.SphereGeometry(0.11, 10, 8), 0, -0.5, 0.04, 1, 0.7, 1.35), C.boot]]));
    root.add(l); return l;
  });
  // Pulli-Rumpf (Textur) + Schultern, Bund, Kragen
  body.add(mesh(THREE, once('kTorso', () => new THREE.CylinderGeometry(0.21, 0.25, 0.5, 16, 1)), sweater, 0, 0.8, 0));
  body.add(part(THREE, 'kidTrim', () => [
    [place(new THREE.SphereGeometry(0.21, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.05, 0, 1, 0.45, 1), C.green],
    [place(new THREE.TorusGeometry(0.245, 0.035, 6, 18), 0, 0.56, 0, 1, 1, 1, 0, Math.PI / 2), C.green],
    [place(new THREE.TorusGeometry(0.1, 0.035, 6, 14), 0, 1.1, 0, 1, 1, 1, 0, Math.PI / 2), C.red]]));

  // Kopf: Haut, Ohren, blonde Haare (1 Draw-Call) + Foto-Gesicht vorn
  const HR = 0.26, sph = (r, th, ph) => [r * Math.sin(th) * Math.sin(ph), r * Math.cos(th), r * Math.sin(th) * Math.cos(ph)];
  const head = new THREE.Group(); head.position.set(0, 1.39, 0); head.scale.setScalar(1.12); body.add(head);
  head.add(part(THREE, 'kidHead', () => {
    const it = [[place(new THREE.SphereGeometry(HR, 22, 16), 0, 0, 0, 1, 1.04, 1), C.skin]];
    [-1, 1].forEach(s => it.push([place(new THREE.SphereGeometry(0.055, 8, 6), s * HR, -0.02, 0, 0.6, 1, 0.8), C.skin]));
    return it;
  }, 'soft'));
  // Haare: eigener Teil (Toon), damit sie blond leuchten und nicht den warmen Hautschein bekommen
  head.add(part(THREE, 'kidHair', () => {
    const it = [];
    // Haarkappe: vorn Haaransatz über der Stirn, hinten tief im Nacken
    const cap = new THREE.SphereGeometry(HR + 0.018, 20, 12, 0, Math.PI * 2, 0, 1.43);
    cap.rotateX(-0.58);
    it.push([place(cap, 0, 0.01, 0, 1, 1.04, 1), C.hair]);
    // strubbelige Strähnen: kurze Spitzen, die nach hinten gekämmt am Kopf anliegen; vorn ein Pony
    const Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
    const locks = [];
    for (let i = 0; i < 7; i++) locks.push([0.78, -1.05 + i * 0.35, 0.075, -1]);        // Pony nach unten/vorn
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 + r * 2; i++) locks.push([0.3 + r * 0.42, (i + r * 0.5) / (6 + r * 2) * Math.PI * 2, 0.085, 1]);
    locks.forEach(([th, ph, len, dir], i) => {
      n.set(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
      d.set(Math.cos(th) * Math.sin(ph), -Math.sin(th), Math.cos(th) * Math.cos(ph)).multiplyScalar(dir > 0 ? -1 : 1);
      if (dir > 0) d.negate();
      d.addScaledVector(n, 0.55).normalize();
      const g = new THREE.ConeGeometry(0.045, len * 1.6, 5);
      g.translate(0, len * 0.6, 0);
      g.applyQuaternion(q.setFromUnitVectors(Y, d));
      g.translate(n.x * (HR + 0.005), n.y * (HR + 0.005) * 1.04 + 0.01, n.z * (HR + 0.005));
      it.push([g, i % 4 ? C.hair : C.hairDark]);
    });
    return it;
  }));
  const faceMat = new THREE.MeshBasicMaterial({ color: faceTexture ? 0xffffff : C.skin, map: faceTexture || null, alphaMap: faceAlpha(THREE), transparent: true, depthWrite: false });
  if (faceTexture) faceTexture.colorSpace = THREE.SRGBColorSpace;
  const face = mesh(THREE, once('kFace', () => faceCap(THREE, HR + 0.004, 1.7, 0.78, 1.5)), faceMat);
  face.scale.y = 1.04; face.renderOrder = 2; head.add(face);

  // Arme (rechter wirft), Schneeball in der rechten Hand
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * 0.27, 1.0, 0);
    a.add(part(THREE, 'kidArm', () => [
      [new THREE.CapsuleGeometry(0.07, 0.3, 3, 8).translate(0, -0.2, 0), C.green],
      [place(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), 0, -0.37, 0), C.red],
      [place(new THREE.SphereGeometry(0.065, 10, 8), 0, -0.44, 0), C.skin]]));
    a.rotation.z = s * 0.18; body.add(a); return a;
  });
  const hand = new THREE.Object3D(); hand.position.set(0, -0.5, 0.06); arms[1].add(hand);
  const ball = mesh(THREE, once('kBall', () => new THREE.IcosahedronGeometry(0.09, 1)), toon(THREE, C.snow), 0, -0.5, 0.06); arms[1].add(ball);
  // Schnee-Haube für 'snowed'
  const snowCap = mesh(THREE, once('kSnow', () => wobble(new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), 0.03, 7)), toon(THREE, C.snow), 0, 0.06, 0.02);
  snowCap.visible = false; head.add(snowCap);

  root.userData.hand = hand;
  root.userData.ball = ball;
  root.userData.radius = 0.45; root.userData.center = new THREE.Vector3(0, 0.9, 0);
  root.userData.anim = kidAnim({ body, head, arms, legs, ball, snowCap });
  root.userData.anim(0, 'idle');
  return root;
}
/* Bewegungen des Kindes (Code- und Blender-Figur) */
function kidAnim({ body, head, arms, legs, ball, snowCap }) {
  const legY = legs.map(l => l.position.y);
  return function (t, state) {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    arms[0].rotation.set(0, 0, -0.18); arms[1].rotation.set(0, 0, 0.18);
    legs.forEach((l, i) => { l.rotation.set(0, 0, 0); l.position.y = legY[i]; });
    snowCap.visible = state === 'snowed'; ball.visible = true;
    if (state === 'duck') {                    // t = 0..1, wie tief geduckt: in die Hocke, Arme über den Kopf
      const k = Math.min(1, Math.max(0, t)), down = 0.38 * k;
      body.position.y = -down; body.rotation.x = 0.3 * k; head.rotation.x = 0.25 * k;
      legs.forEach((l, i) => { l.position.y = legY[i] - down; l.rotation.x = -1.3 * k; });
      arms[0].rotation.set(-2.7 * k, 0, -0.18 + 0.3 * k); arms[1].rotation.set(-2.7 * k, 0, 0.18 - 0.3 * k);
    } else if (state === 'run') {             // t = Sekunden: kurzer Seitwärtslauf
      const w = Math.sin(t * 22);
      legs[0].rotation.x = w * 0.6; legs[1].rotation.x = -w * 0.6;
      arms[0].rotation.x = -w * 0.5; arms[1].rotation.x = -0.4 + w * 0.5;
      body.position.y = Math.abs(w) * 0.05; body.rotation.z = w * 0.04;
    } else if (state === 'throw') {
      const k = Math.min(1, t / 0.45);          // t = Sekunden seit Wurfbeginn
      const back = k < 0.4 ? ease(k / 0.4) : 1 - ease((k - 0.4) / 0.6) * 1.5;
      arms[1].rotation.x = -back * 2.6; arms[1].rotation.z = 0.3;
      body.rotation.y = back * 0.4; body.rotation.x = -back * 0.1 + (k > 0.4 ? 0.15 : 0);
      arms[0].rotation.x = back * 0.8; ball.visible = k < 0.45;
    } else if (state === 'snowed') {
      const w = Math.sin(t * 22);
      head.rotation.z = w * 0.18; body.rotation.z = w * 0.05;
      arms[0].rotation.set(-2.6, 0, -0.4); arms[1].rotation.set(-2.6, 0, 0.4);
    } else {                                   // idle: atmen, Ball in der Hand wiegen
      const p = t * 2;
      body.position.y = Math.sin(p) * 0.012; head.rotation.z = Math.sin(p * 0.5) * 0.05;
      arms[1].rotation.x = -0.5 + Math.sin(p * 1.4) * 0.12; arms[0].rotation.x = -0.15;
    }
  };
}

/* ---------- Blender-Figuren (models/*.glb, gebaut von tools/blender/figuren.py) ----------
   Jede .glb hat benannte Teile (Koerper, Kopf, ArmL/ArmR, BeinL/BeinR bzw. FussL/FussR, Augen, …),
   deren Ursprung der Drehpunkt ist. Die Teile werden in dieselbe Gruppen-Struktur gehängt wie die
   Code-Figuren, damit dieselben Bewegungen (…Anim) passen. Fehlt eine Datei, gibt loadModels null
   zurück und alle make*-Funktionen bauen die Code-Figuren. */
const MODEL_NAMES = ['anton', 'emil', 'grinch', 'flocke'];
// Teile, die kidFromModel/grinchFromModel/flockeFromModel brauchen; fehlt einer, nehmen alle die Code-Figuren
const KID_PARTS = ['Koerper', 'Kopf', 'ArmL', 'ArmR', 'BeinL', 'BeinR', 'HandR'];
export const MODEL_PARTS = {
  anton: KID_PARTS, emil: KID_PARTS,
  grinch: ['Koerper', 'Kopf', 'ArmL', 'ArmR', 'FussL', 'FussR', 'HandR', 'Augen', 'AugenAua'],
  flocke: ['Koerper', 'Kopf', 'SchalEnde', 'ArmL', 'ArmR', 'FussL', 'FussR', 'HandR', 'Augen', 'AugenAua']
};
// fehlende Teilnamen einer geladenen Figur (leer = vollständig); der Kinderkopf muss ein Mesh sein (Schnee-Haube)
export function missingParts(name, scene) {
  const found = new Map();
  scene.traverse(o => { if (o.name && !found.has(o.name)) found.set(o.name, o); });
  const miss = (MODEL_PARTS[name] || []).filter(n => !found.has(n));
  if (KID_PARTS === MODEL_PARTS[name] && found.has('Kopf') && !found.get('Kopf').geometry) miss.push('Kopf(Mesh)');
  return miss;
}
export async function loadModels(THREE, base = new URL('../models/', import.meta.url)) {
  try {
    const { GLTFLoader } = await import('../vendor/three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const scenes = await Promise.all(MODEL_NAMES.map(n => loader.loadAsync(new URL(n + '.glb', base).href)));
    const mat = figureMaterial(THREE);
    const out = {};
    const broken = MODEL_NAMES.map((n, i) => [n, missingParts(n, scenes[i].scene)]).filter(([, m]) => m.length);
    if (broken.length) throw new Error('Teile fehlen: ' + broken.map(([n, m]) => `${n} (${m.join(', ')})`).join('; '));
    scenes.forEach((g, i) => {
      g.scene.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = false; o.geometry.userData.shared = true; } });
      out[MODEL_NAMES[i]] = g.scene;
    });
    return out;
  } catch (e) {
    console.warn('Schnee3D: Blender-Figuren nicht geladen, nehme Code-Figuren', e && e.message);
    return null;
  }
}
/* weiches Toon-Material mit Vertex-Farben (4 Stufen statt 3: Gesichter ohne harte Kanten) */
function figureMaterial(THREE) {
  return once('glbMat', () => {
    const d = new Uint8Array([120, 120, 120, 255, 175, 175, 175, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
    const g = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
    g.minFilter = g.magFilter = THREE.LinearFilter; g.generateMipmaps = false; g.needsUpdate = true;
    return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: g });
  });
}
function modelParts(model) {
  const scene = model.clone(true), P = {};
  scene.traverse(o => { if (o.name) P[o.name] = o; });
  return P;
}
function kidFromModel(THREE, model) {
  const P = modelParts(model);
  const root = new THREE.Group(); root.name = 'kid';
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.42));
  const head = P.Kopf, arms = [P.ArmL, P.ArmR], legs = [P.BeinL, P.BeinR];
  body.add(P.Koerper, head, arms[0], arms[1]);
  legs.forEach(l => root.add(l));
  const hand = P.HandR;
  const ball = mesh(THREE, once('kBall', () => new THREE.IcosahedronGeometry(0.09, 1)), toon(THREE, C.snow));
  ball.position.copy(hand.position); arms[1].add(ball);
  // Schnee-Haube für 'snowed': auf die Mütze
  head.geometry.computeBoundingBox();
  const top = head.geometry.boundingBox.max.y;
  const snowCap = mesh(THREE, once('kSnow', () => wobble(new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), 0.03, 7)), toon(THREE, C.snow), 0, top - 0.17, -0.04);
  snowCap.scale.setScalar(1.15); snowCap.visible = false; head.add(snowCap);
  root.userData = { hand, ball, radius: 0.45, center: new THREE.Vector3(0, 0.9, 0) };
  root.userData.anim = kidAnim({ body, head, arms, legs, ball, snowCap });
  root.userData.anim(0, 'idle');
  return root;
}
function grinchFromModel(THREE, model) {
  const P = modelParts(model);
  const root = new THREE.Group(); root.name = 'grinch';
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.55));
  body.add(P.Koerper, P.Kopf, P.ArmL, P.ArmR);
  root.add(P.FussL, P.FussR);
  const eyes = P.Augen, dizzy = P.AugenAua;
  root.userData = { hand: P.HandR, radius: 0.55, center: new THREE.Vector3(0, 0.8, 0) };
  root.userData.anim = grinchAnim({ body, head: P.Kopf, armL: P.ArmL, armR: P.ArmR, footL: P.FussL, footR: P.FussR },
    on => { eyes.visible = !on; dizzy.visible = on; });
  root.userData.anim(0, 'idle');
  return sized(THREE, root, 1.2);
}
function flockeFromModel(THREE, model) {
  const P = modelParts(model);
  const root = new THREE.Group(); root.name = 'flocke';
  const body = new THREE.Group(); root.add(body);
  root.add(blobShadow(THREE, 0.5));
  body.add(P.Koerper, P.Kopf, P.SchalEnde, P.ArmL, P.ArmR);
  root.add(P.FussL, P.FussR);
  const eyes = P.Augen, ouch = P.AugenAua;
  root.userData = { hand: P.HandR, radius: 0.5, center: new THREE.Vector3(0, 0.65, 0) };
  root.userData.anim = flockeAnim({ body, head: P.Kopf, arms: [P.ArmL, P.ArmR], feet: [P.FussL, P.FussR], tail: P.SchalEnde },
    on => { eyes.visible = !on; ouch.visible = on; }, [-0.15, 0.1, 0.1]);
  root.userData.anim(0, 'idle');
  return sized(THREE, root, 1.15);
}

/* ---------- Schlitten (für den Grinch in Welle 3) ---------- */
export function makeSled(THREE) {
  const root = new THREE.Group(); root.name = 'sled';
  const wood = toon(THREE, C.red), gold = toon(THREE, C.gold), dark = toon(THREE, 0x7a1418);
  const seat = mesh(THREE, once('sSeat', () => new THREE.BoxGeometry(0.75, 0.12, 1.4)), wood, 0, 0.38, 0); root.add(seat);
  const back = mesh(THREE, once('sBack', () => new THREE.BoxGeometry(0.75, 0.4, 0.1)), dark, 0, 0.56, -0.66); back.rotation.x = -0.2; root.add(back);
  [-1, 1].forEach(s => {
    const runner = mesh(THREE, once('sRun', () => {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, -0.8), new THREE.Vector3(0, 0.04, -0.3), new THREE.Vector3(0, 0.04, 0.5), new THREE.Vector3(0, 0.2, 0.9), new THREE.Vector3(0, 0.42, 0.85)]);
      return new THREE.TubeGeometry(curve, 16, 0.04, 6, false);
    }), gold, s * 0.32, 0, 0); root.add(runner);
    [-0.45, 0.35].forEach(z => root.add(mesh(THREE, once('sPost', () => new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6)), gold, s * 0.32, 0.2, z)));
  });
  // Glöckchen
  root.add(mesh(THREE, once('sBell', () => new THREE.SphereGeometry(0.07, 8, 6)), gold, 0, 0.36, 0.75));
  root.add(blobShadow(THREE, 0.7));
  root.userData.seatY = 0.44;
  return root;
}

/* ---------- Schneebälle ---------- */
export function makeSnowball(THREE, kind = 'own') {
  const r = kind === 'golden' ? 0.24 : kind === 'enemy' ? 0.15 : 0.13;
  const mat = kind === 'golden'
    ? toon(THREE, 0xffd45a, { emissive: new THREE.Color(0x8a5a00), key: 'goldball' })
    : kind === 'enemy' ? toon(THREE, 0x6fc23a, { emissive: new THREE.Color(0x1c4a08), key: 'enemyball' }) : toon(THREE, 0xffffff, { emissive: new THREE.Color(0x283850), key: 'ownball' });
  const m = new THREE.Mesh(once('ball' + kind, () => wobble(new THREE.IcosahedronGeometry(r, 1), r * 0.12, 11)), mat);
  m.name = 'snowball-' + kind; m.userData.radius = r; m.userData.kind = kind;
  return m;
}

/* ---------- Eismauer fürs Duell ----------
   parts = Mauerstücke [y0, y1] wie Schnee3DLogic.wallParts(round, 0); half = halbe Breite. Für das fahrende Fenster wird die ganze Gruppe verschoben. */
export function makeIceWall(THREE, parts, half) {
  const g = new THREE.Group(); g.name = 'eismauer';
  const H = 0.4, geos = [];
  parts.forEach(([y0, y1], k) => {
    const n = Math.max(1, Math.round((y1 - y0) / H)), h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) geos.push(paint(THREE, place(new THREE.BoxGeometry(half * 2 - (i % 2) * 0.05, h - 0.03, 1.1), 0, y0 + h * (i + 0.5), 0), i % 2 ? 0xbfe0ff : C.snow, 0.05));
    // Schneehaube auf der Mauerkrone
    if (k === parts.length - 1) geos.push(paint(THREE, place(new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, y1 - 0.02, 0, half * 2.1, 0.32, 1.15), C.snow));
  });
  if (parts.length > 1) {          // goldener Fensterrahmen, hinten von zwei roten Stangen gehalten
    const lo = parts[0][1], hi = parts[1][0];
    [lo - 0.04, hi + 0.04].forEach(y => geos.push(paint(THREE, place(new THREE.BoxGeometry(half * 2 + 0.14, 0.12, 1.2), 0, y, 0), 0xffc94d)));
    [-1, 1].forEach(d => geos.push(paint(THREE, place(new THREE.CylinderGeometry(0.045, 0.045, hi - lo, 8), d * (half - 0.03), (lo + hi) / 2, -0.5), C.red)));
  }
  const mesh = new THREE.Mesh(merge(THREE, geos, true), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x16243f }));
  g.add(mesh);
  g.userData.dispose = () => { mesh.geometry.dispose(); mesh.material.dispose(); };
  return g;
}

/* Schneehügel unter einer Figur: oben flach (halbe Breite top), Fuß bei foot wie Schnee3DLogic.groundAt */
export function makeHill(THREE, h, top, foot) {
  const geo = paint(THREE, new THREE.CylinderGeometry(top, foot, h + 0.3, 14, 1).toNonIndexed(), C.snow, 0.06);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.position.y = (h - 0.3) / 2; m.name = 'huegel';
  m.userData.dispose = () => { m.geometry.dispose(); m.material.dispose(); };
  return m;
}

/* Fliegendes Geschenk am Ballon, Mitte des Pakets im Ursprung */
export function makeGift(THREE) {
  const g = new THREE.Group(); g.name = 'geschenk';
  const add = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, toon(THREE, color)); m.position.set(x, y, z); g.add(m); return m; };
  add(once('giftBox', () => new THREE.BoxGeometry(0.56, 0.48, 0.56)), C.red, 0, 0, 0);
  add(once('giftBandA', () => new THREE.BoxGeometry(0.13, 0.5, 0.58)), 0xffd45a, 0, 0, 0);
  add(once('giftBandB', () => new THREE.BoxGeometry(0.58, 0.5, 0.13)), 0xffd45a, 0, 0, 0);
  add(once('giftString', () => new THREE.CylinderGeometry(0.012, 0.012, 0.6, 5)), 0xffffff, 0, 0.52, 0);
  add(once('giftBalloon', () => new THREE.SphereGeometry(0.34, 14, 10)), 0x5ec6ff, 0, 1.1, 0).scale.y = 1.15;
  return g;
}

/* ---------- Platsch: Partikelwolke ---------- */
export function makeSplash(THREE, pos, color = 0xffffff, opts = {}) {
  const n = opts.count || (opts.reducedMotion ? 10 : 26);
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z;
    const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.6;
    v[i * 3] = Math.cos(a) * s; v[i * 3 + 1] = 1.5 + Math.random() * 3; v[i * 3 + 2] = Math.sin(a) * s;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const tex = once('splashTex', () => { const t = starTexture(THREE); return t; });
  const mat = new THREE.PointsMaterial({ color, size: 0.22, map: tex, transparent: true, depthWrite: false });
  const object = new THREE.Points(geo, mat); object.name = 'splash'; object.frustumCulled = false;
  let life = 0; const MAX = 0.8;
  function update(dt) {
    life += dt;
    if (life >= MAX) { dispose(); return false; }
    const a = geo.attributes.position.array;
    for (let i = 0; i < n; i++) {
      v[i * 3 + 1] -= 9.8 * dt;
      a[i * 3] += v[i * 3] * dt; a[i * 3 + 1] = Math.max(0.03, a[i * 3 + 1] + v[i * 3 + 1] * dt); a[i * 3 + 2] += v[i * 3 + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 1 - life / MAX; mat.size = 0.22 + life * 0.15;
    return true;
  }
  let gone = false;
  function dispose() { if (gone) return; gone = true; geo.dispose(); mat.dispose(); if (object.parent) object.parent.remove(object); }
  return { object, update, dispose };
}
