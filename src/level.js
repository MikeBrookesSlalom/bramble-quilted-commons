import * as THREE from 'three';
import {
  knitCanvas, feltCanvas, weaveCanvas, quiltCanvas, threadCanvas,
  fabricMaterial, makeTexture, blockCanvas, playmatCanvas, beltCanvas, roadCanvas, boostCanvas, checkerCanvas, pipeCanvas,
} from './textures.js';
import { leafShape } from './leaves.js';

/* ------------------------------------------------------------------
   The Quilted Commons — one level, stitched together out of a
   patchwork meadow, a pond of felt, a pincushion, a tower of thread
   spools and a summit flower. Nothing here wants to hurt you.
------------------------------------------------------------------ */


/* A rail is a surface the runner sticks to: a loop-the-loop or a tube you
   run around the inside of — so upside-down sections need no special
   physics. It is sampled into a table of points + surface normals (the
   direction "up" for the runner), indexed by distance travelled. */
export class Rail {
  constructor(posFn, nFn, dir, { samples = 280, minSpeed = 24 } = {}) {
    this.pts = [];
    this.ns = [];
    this.cum = [0];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      this.pts.push(posFn(u));
      this.ns.push(nFn(u).normalize());
      if (i) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    }
    this.length = this.cum[samples];
    this.dir = dir.clone();       // horizontal heading on the way in and out
    this.entry = this.pts[0].clone();
    this.minSpeed = minSpeed;
    this.last = -9;
  }

  at(s) {
    const N = this.pts.length - 1;
    s = Math.min(Math.max(s, 0), this.length);
    let lo = 0, hi = N;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.cum[mid] <= s) lo = mid; else hi = mid; }
    const f = (s - this.cum[lo]) / ((this.cum[hi] - this.cum[lo]) || 1);
    const p = this.pts[lo].clone().lerp(this.pts[hi], f);
    const n = this.ns[lo].clone().lerp(this.ns[hi], f).normalize();
    const a = this.pts[Math.max(0, lo - 1)], b = this.pts[Math.min(N, hi + 1)];
    const t = b.clone().sub(a).normalize();
    return { p, n, t };
  }
}

export class World {
  constructor(scene, levelNumber = 1) {
    this.scene = scene;
    this.levelNumber = levelNumber;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.colliders = [];
    this.movers = [];
    this.buttons = [];
    this.checkpoints = [];
    this.spinners = [];
    this.goal = null;

    this.geo = {};
    this.route = [];   // the intended path, recorded by levels that want automated route tests
    this.wind = null;  // set by levels with gusty air
    this.targets = [];   // balloons and other things worth shooting
    this.gear = [];      // pick-ups like the toy bazooka
    this.belts = [];     // conveyor belt textures to scroll
    this.arena = null;   // boss arena description, if this level has a boss
    this.boosts = [];    // dash pads: step on one and you are flung forward
    this.rings = [];     // dash rings: fly through for a mid-air burst of speed
    this.rails = [];     // loop-the-loops and speed tubes: surfaces you run around, upside down included
    this.botPath = [];   // waypoints for the automated run test
    if (levelNumber === 5) {
      this.mat = this.buildMaterialsLevel5();
      this.buildLevel5();
    } else if (levelNumber === 4) {
      this.mat = this.buildMaterialsLevel4();
      this.buildLevel4();
    } else if (levelNumber === 3) {
      this.mat = this.buildMaterialsLevel3();
      this.buildLevel3();
    } else if (levelNumber === 2) {
      this.mat = this.buildMaterialsLevel2();
      this.buildLevel2();
    } else {
      this.mat = this.buildMaterials();
      this.build();
    }
  }

  buildMaterialsLevel2() {
    return {
      quilt: fabricMaterial(quiltCanvas({ seed: 91, palette: ['#2c3568', '#3a3f7a', '#4a4a8c', '#28345e', '#39406e', '#242c52', '#4f4a80', '#333a6a'] }), { repeat: 1, bump: 0.25 }),
      quiltSide: fabricMaterial(weaveCanvas({ color: '#20264a', seed: 88 }), { repeat: 3, bump: 0.3 }),
      grass: fabricMaterial(feltCanvas({ color: '#3b4a78', seed: 95 }), { repeat: 4, bump: 0.3 }),
      feltPink: fabricMaterial(feltCanvas({ color: '#c9a8e0', seed: 101 }), { repeat: 2 }),
      feltMint: fabricMaterial(feltCanvas({ color: '#8fd0c9', seed: 102 }), { repeat: 2 }),
      feltButter: fabricMaterial(feltCanvas({ color: '#f0cf7a', seed: 103 }), { repeat: 2 }),
      feltLilac: fabricMaterial(feltCanvas({ color: '#a599e0', seed: 104 }), { repeat: 2 }),
      feltSky: fabricMaterial(feltCanvas({ color: '#4a5a9e', seed: 105 }), { repeat: 2 }),
      feltCoral: fabricMaterial(feltCanvas({ color: '#e08fa0', seed: 106 }), { repeat: 2 }),
      feltCream: fabricMaterial(feltCanvas({ color: '#e8e4f5', seed: 107 }), { repeat: 2 }),
      feltMoss: fabricMaterial(feltCanvas({ color: '#48563c', seed: 108 }), { repeat: 2 }),
      linen: fabricMaterial(weaveCanvas({ color: '#3a3f6e', seed: 109 }), { repeat: 2, bump: 0.35 }),
      denim: fabricMaterial(weaveCanvas({ color: '#324070', seed: 110 }), { repeat: 2, bump: 0.35 }),
      knitMint: fabricMaterial(knitCanvas({ yarnA: '#e8e4f5', yarnB: '#7fc9c0', blend: 0.5, seed: 111 }), { repeat: 2, bump: 0.5 }),
      knitPeach: fabricMaterial(knitCanvas({ yarnA: '#f0e6d8', yarnB: '#e0a86a', blend: 0.5, seed: 112 }), { repeat: 2, bump: 0.5 }),
      knitBlue: fabricMaterial(knitCanvas({ yarnA: '#e8e4f5', yarnB: '#7a8fd8', blend: 0.45, seed: 113 }), { repeat: 2, bump: 0.5 }),
      threadPink: fabricMaterial(threadCanvas({ color: '#c9a8e0', seed: 114 }), { repeat: 2, bump: 0.4 }),
      threadMint: fabricMaterial(threadCanvas({ color: '#7fc9c0', seed: 115 }), { repeat: 2, bump: 0.4 }),
      threadButter: fabricMaterial(threadCanvas({ color: '#e0c070', seed: 116 }), { repeat: 2, bump: 0.4 }),
      threadLilac: fabricMaterial(threadCanvas({ color: '#8f7fd0', seed: 117 }), { repeat: 2, bump: 0.4 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.85 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xd8dde8, roughness: 0.25, metalness: 0.5 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf0d078, roughness: 0.3, metalness: 0.4, emissive: 0x8a6a1a, emissiveIntensity: 0.5 }),
      moonMetal: new THREE.MeshStandardMaterial({ color: 0xdfe6f5, roughness: 0.22, metalness: 0.35, emissive: 0x8fa8e0, emissiveIntensity: 0.4 }),
      stuffing: new THREE.MeshStandardMaterial({ color: 0xe8e4f0, roughness: 1 }),
      pinkYarn: new THREE.MeshStandardMaterial({ color: 0xc9a8e0, roughness: 0.95 }),
    };
  }

  buildMaterials() {
    return {
      quilt: fabricMaterial(quiltCanvas({ seed: 3 }), { repeat: 1, bump: 0.25 }),
      quiltSide: fabricMaterial(weaveCanvas({ color: '#c9b48f', seed: 8 }), { repeat: 3, bump: 0.3 }),
      grass: fabricMaterial(feltCanvas({ color: '#9ecf9a', seed: 15 }), { repeat: 4, bump: 0.3 }),
      feltPink: fabricMaterial(feltCanvas({ color: '#f2b6c8', seed: 21 }), { repeat: 2 }),
      feltMint: fabricMaterial(feltCanvas({ color: '#a9dcc9', seed: 22 }), { repeat: 2 }),
      feltButter: fabricMaterial(feltCanvas({ color: '#f7dfa5', seed: 23 }), { repeat: 2 }),
      feltLilac: fabricMaterial(feltCanvas({ color: '#cbbde8', seed: 24 }), { repeat: 2 }),
      feltSky: fabricMaterial(feltCanvas({ color: '#a8cfe8', seed: 25 }), { repeat: 2 }),
      feltCoral: fabricMaterial(feltCanvas({ color: '#f4a48c', seed: 26 }), { repeat: 2 }),
      feltCream: fabricMaterial(feltCanvas({ color: '#f6ecd8', seed: 27 }), { repeat: 2 }),
      feltMoss: fabricMaterial(feltCanvas({ color: '#8fc79c', seed: 28 }), { repeat: 2 }),
      linen: fabricMaterial(weaveCanvas({ color: '#e6d7ba', seed: 33 }), { repeat: 2, bump: 0.35 }),
      denim: fabricMaterial(weaveCanvas({ color: '#8fb6d6', seed: 34 }), { repeat: 2, bump: 0.35 }),
      knitMint: fabricMaterial(knitCanvas({ yarnA: '#dff3e6', yarnB: '#8ed4b4', blend: 0.5, seed: 41 }), { repeat: 2, bump: 0.5 }),
      knitPeach: fabricMaterial(knitCanvas({ yarnA: '#ffe9d6', yarnB: '#f4b183', blend: 0.5, seed: 42 }), { repeat: 2, bump: 0.5 }),
      knitBlue: fabricMaterial(knitCanvas({ yarnA: '#ffffff', yarnB: '#69b9e6', blend: 0.45, seed: 43 }), { repeat: 2, bump: 0.5 }),
      threadPink: fabricMaterial(threadCanvas({ color: '#f2a0b5', seed: 51 }), { repeat: 2, bump: 0.4 }),
      threadMint: fabricMaterial(threadCanvas({ color: '#8fd4c0', seed: 52 }), { repeat: 2, bump: 0.4 }),
      threadButter: fabricMaterial(threadCanvas({ color: '#efd08a', seed: 53 }), { repeat: 2, bump: 0.4 }),
      threadLilac: fabricMaterial(threadCanvas({ color: '#bda9e0', seed: 54 }), { repeat: 2, bump: 0.4 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: 0.85 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xeef2f5, roughness: 0.28, metalness: 0.45 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.35, metalness: 0.5, emissive: 0x6b4a05, emissiveIntensity: 0.35 }),
      stuffing: new THREE.MeshStandardMaterial({ color: 0xfffaf3, roughness: 1 }),
      pinkYarn: new THREE.MeshStandardMaterial({ color: 0xf7a9bd, roughness: 0.95 }),
    };
  }

  /* ---------------- collider helpers ---------------- */

  addBox(cx, topY, cz, w, h, d, mat, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, topY - h / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    const col = {
      type: 'box', mesh, half: new THREE.Vector3(w / 2, h / 2, d / 2),
      pos: mesh.position.clone(), bounce: opts.bounce || 0, tag: opts.tag,
    };
    this.colliders.push(col);
    if (opts.move) this.addMover(col, opts.move);
    return col;
  }

  addCyl(cx, topY, cz, r, h, mat, opts = {}) {
    const seg = opts.seg || 26;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, opts.rBottom ?? r, h, seg), mat);
    mesh.position.set(cx, topY - h / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    const col = {
      type: 'cyl', mesh, radius: r, height: h,
      pos: mesh.position.clone(), bounce: opts.bounce || 0, tag: opts.tag,
    };
    this.colliders.push(col);
    if (opts.move) this.addMover(col, opts.move);
    return col;
  }

  // movers slide along one axis; anything standing on them is carried
  addMover(col, move) {
    const base = col.pos.clone();
    const m = {
      col, base, axis: move.axis || 'y', amp: move.amp ?? 2,
      speed: move.speed ?? 0.6, phase: move.phase ?? 0,
      delta: new THREE.Vector3(), extra: move.extra || null,
    };
    col.mover = m;
    this.movers.push(m);
    return m;
  }

  updateMovers(t) {
    for (const m of this.movers) {
      const prev = m.col.pos.clone();
      const off = Math.sin(t * m.speed + m.phase) * m.amp;
      m.col.pos.copy(m.base);
      m.col.pos[m.axis] += off;
      if (m.extra) m.extra(m, t);
      m.col.mesh.position.copy(m.col.pos);
      if (m.col.visual) m.col.visual.position.copy(m.col.pos);
      m.delta.subVectors(m.col.pos, prev);
    }
    for (const s of this.spinners) s.rotation.y += s.userData.spin;
    for (const b of this.belts) b.tex.offset.x = -(b.speed * t) / 1.92;
    for (const tg of this.targets) {
      // balloons bob on their strings, and a popped one floats back after a while
      if (tg.popped && t > tg.respawnAt) { tg.popped = false; tg.group.visible = true; tg.group.scale.setScalar(1); }
      if (!tg.popped) tg.group.position.y = tg.home.y + Math.sin(t * 1.3 + tg.phase) * 0.35;
    }
  }

  /* ---------------- decorative props ---------------- */

  feltFlower(x, y, z, scale = 1, petalMat = this.mat.feltPink) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 8), this.mat.feltMoss);
    stem.position.y = 0.55;
    g.add(stem);
    const petalGeo = new THREE.SphereGeometry(0.22, 12, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.position.set(Math.cos(a) * 0.26, 1.12, Math.sin(a) * 0.26);
      p.scale.set(1, 0.45, 1);
      g.add(p);
    }
    const centre = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.mat.feltButter);
    centre.position.y = 1.16;
    centre.scale.y = 0.6;
    g.add(centre);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), this.mat.feltMoss);
    leaf.position.set(0.2, 0.5, 0);
    leaf.scale.set(1.4, 0.25, 0.7);
    g.add(leaf);
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    g.rotation.y = Math.random() * Math.PI;
    this.group.add(g);
    return g;
  }

  grassTuft(x, y, z, mat = this.mat.grass) {
    const g = new THREE.Group();
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5 + Math.random() * 0.5, 5), mat);
      blade.position.set((Math.random() - 0.5) * 0.35, 0.3, (Math.random() - 0.5) * 0.35);
      blade.rotation.z = (Math.random() - 0.5) * 0.6;
      g.add(blade);
    }
    g.position.set(x, y, z);
    this.group.add(g);
    return g;
  }

  // a wooden spool wound with thread — the workhorse platform of the level
  spool(x, topY, z, r, h, threadMat, opts = {}) {
    const rimH = h * 0.12;
    const col = this.addCyl(x, topY, z, r, h, this.mat.wood, opts);
    col.mesh.visible = false; // replaced by the detailed model below

    const g = new THREE.Group();
    g.position.copy(col.pos);
    const disc = new THREE.CylinderGeometry(r, r, rimH, 30);
    const top = new THREE.Mesh(disc, this.mat.wood);
    top.position.y = h / 2 - rimH / 2;
    const bot = new THREE.Mesh(disc, this.mat.wood);
    bot.position.y = -h / 2 + rimH / 2;
    const wound = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, h - rimH * 2, 30), threadMat);
    [top, bot, wound].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
    // a loose thread trailing off the reel
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(r * 0.8, 0, 0),
      new THREE.Vector3(r * 1.5, -0.4, 0.6),
      new THREE.Vector3(r * 1.7, -1.4, -0.3),
      new THREE.Vector3(r * 1.3, -2.4, 0.4),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 6), threadMat);
    g.add(tail);
    this.group.add(g);
    col.visual = g;
    return col;
  }

  giantButton(x, topY, z, r, mat, opts = {}) {
    const h = opts.height ?? 0.55;
    const col = this.addCyl(x, topY, z, r, h, mat, opts);
    col.mesh.castShadow = true;
    // four thread holes with an X of stitching over them
    const holeGeo = new THREE.CylinderGeometry(r * 0.09, r * 0.09, h * 1.3, 10);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x8f7f6a, roughness: 1 });
    const g = new THREE.Group();
    const offs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [ox, oz] of offs) {
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.position.set(ox * r * 0.2, 0, oz * r * 0.2);
      g.add(hole);
    }
    const threadMat = opts.thread || this.mat.pinkYarn;
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.045, r * 0.045, r * 0.62, 6), threadMat);
      t.rotation.set(Math.PI / 2, 0, rot);
      t.position.y = h / 2;
      g.add(t);
    }
    // dished rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, r * 0.07, 8, 30), mat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h / 2;
    g.add(rim);
    g.position.copy(col.pos);
    this.group.add(g);
    col.visual = g;
    if (col.mover) col.mover.col.visual = g;
    return col;
  }

  cloud(x, y, z, scale = 1) {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1 + Math.random() * 0.7, 14, 12), this.mat.stuffing);
      puff.position.set((Math.random() - 0.5) * 3.4, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 2.4);
      g.add(puff);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    this.group.add(g);
    return g;
  }

  bunting(from, to, sag = 2.2, mats) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -sag, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.035, 5), this.mat.pinkYarn);
    this.group.add(line);
    const flags = mats || [this.mat.feltPink, this.mat.feltMint, this.mat.feltButter, this.mat.feltLilac, this.mat.feltSky];
    const n = 9;
    for (let i = 1; i < n; i++) {
      const p = curve.getPoint(i / n);
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 3), flags[i % flags.length]);
      flag.position.copy(p).add(new THREE.Vector3(0, -0.36, 0));
      flag.rotation.x = Math.PI;
      flag.rotation.y = Math.PI / 4;
      this.group.add(flag);
    }
  }

  embroideryHoop(x, y, z, r, rot = 0) {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.055, 10, 44), this.mat.wood);
    g.add(outer);
    const cloth = new THREE.Mesh(
      new THREE.CircleGeometry(r * 0.97, 40),
      new THREE.MeshStandardMaterial({
        map: makeTexture(weaveCanvas({ color: '#f3e6cd', seed: 61 }), 3),
        roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.92,
      })
    );
    g.add(cloth);
    // a stitched flower on the cloth
    const petalMat = this.mat.feltPink;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 10, 8), petalMat);
      p.position.set(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, 0.04);
      p.scale.z = 0.4;
      g.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 10, 8), this.mat.feltButter);
    c.position.z = 0.05;
    c.scale.z = 0.4;
    g.add(c);
    g.position.set(x, y, z);
    g.rotation.y = rot;
    this.group.add(g);
    return g;
  }

  /* ---------------- pickups ---------------- */

  addCollectible(x, y, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 20), this.mat.gold);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 8, 20), this.mat.gold);
    g.add(rim);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x9a7413, roughness: 0.8 });
    for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), holeMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(ox * 0.1, oy * 0.1, 0);
      g.add(hole);
    }
    g.position.set(x, y, z);
    this.group.add(g);
    const item = { group: g, home: new THREE.Vector3(x, y, z), taken: false };
    this.buttons.push(item);
    return item;
  }

  addCheckpoint(x, y, z, label) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 20, 1, true), this.mat.metal);
    cup.position.y = 0.45;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mat.metal);
    dome.position.y = 0.9;
    [cup, dome].forEach((m) => { m.material = this.mat.metal; g.add(m); });
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 8, 22), this.mat.pinkYarn);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.3;
    g.add(ribbon);
    g.position.set(x, y, z);
    this.group.add(g);
    const cp = { group: g, pos: new THREE.Vector3(x, y, z), active: false, label, ribbon };
    this.checkpoints.push(cp);
    return cp;
  }

  /* ================= the level itself ================= */

  build() {
    const M = this.mat;

    /* --- 1. the patchwork meadow you wake up on --- */
    const island = this.addCyl(0, 0, 4, 10, 3, M.quilt, { seg: 40 });
    island.mesh.material = [M.quiltSide, M.quilt, M.quiltSide];
    island.mesh.geometry = new THREE.CylinderGeometry(10, 9.4, 3, 40);
    // a felt skirt of grass around the rim
    const skirt = new THREE.Mesh(new THREE.TorusGeometry(9.9, 0.55, 10, 44), M.grass);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(0, -0.2, 4);
    this.group.add(skirt);

    const flowerMats = [M.feltPink, M.feltButter, M.feltLilac, M.feltCoral, M.feltSky];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 6.2;
      this.feltFlower(Math.cos(a) * r, 0, 4 + Math.sin(a) * r, 0.6 + Math.random() * 0.6,
        flowerMats[Math.floor(Math.random() * flowerMats.length)]);
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 7.5;
      this.grassTuft(Math.cos(a) * r, 0, 4 + Math.sin(a) * r);
    }

    // welcome hoop: a landmark off to the side, not a gate across the
    // path — spawn looks straight down -z at the first jump, so nothing
    // stands on that sightline
    this.embroideryHoop(-7.2, 5.5, 1.5, 4.0, Math.PI * 0.32);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5, 10), M.wood);
      post.position.set(-7.2 + Math.cos(Math.PI * 0.32) * side * 3.75, 2.5, 1.5 + Math.sin(Math.PI * 0.32) * side * 3.75);
      this.group.add(post);
    }

    // a sleeping ball of yarn to sit beside the start
    const yarnBall = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 18), M.knitPeach);
    yarnBall.position.set(-6, 1.4, 7);
    yarnBall.castShadow = true;
    this.group.add(yarnBall);
    this.addCyl(-6, 2.6, 7, 1.15, 3, M.knitPeach, { seg: 18 }).mesh.visible = false;

    this.addCheckpoint(2.8, 0, 3.2, 'The Meadow').active = true;

    /* --- 2. stepping buttons over the felt pond --- */
    const pond = new THREE.Mesh(new THREE.CircleGeometry(13, 44), M.feltSky);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(0, -3.4, -17);
    this.group.add(pond);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3 + i * 2, 0.16, 8, 50), M.feltMint);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, -3.3, -17);
      this.group.add(ring);
    }
    // lily pads of felt drifting on it
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 8;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.9 + Math.random() * 0.7, 18, 0, Math.PI * 1.82), M.feltMoss);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = Math.random() * Math.PI * 2;
      pad.position.set(Math.cos(a) * r, -3.28, -17 + Math.sin(a) * r);
      this.group.add(pad);
    }

    const btnMats = [M.feltPink, M.feltButter, M.feltMint, M.feltLilac];
    const stepDefs = [
      [1.2, 0.4, -0.3, 1.9, 5.0],
      [-1.0, 0.8, -4.7, 1.9, 5.8],
      [0, 1.2, -9.0, 1.9, 0.0],
      [2.4, 2.3, -13.2, 1.8, 1.0],
      [-0.6, 3.4, -17.0, 1.8, 2.0],
      [2.2, 4.5, -20.8, 1.8, 3.0],
      [-0.2, 5.5, -24.4, 1.8, 4.0],
    ];
    stepDefs.forEach(([x, y, z, r, ph], i) => {
      this.giantButton(x, y, z, r, btnMats[i % btnMats.length], {
        move: { axis: 'y', amp: 0.32, speed: 0.9, phase: ph },
        thread: [M.pinkYarn, M.pinkYarn, M.pinkYarn][0],
      });
    });
    this.addCollectible(-1.0, 1.6, -4.7);
    this.addCollectible(2.4, 3.9, -13.2);
    this.addCollectible(-0.6, 5.0, -17.0);
    this.addCollectible(-8.5, 1.6, 4);

    /* --- 3. the felt ledge and its bunting --- */
    this.addBox(0, 5.8, -31, 10, 1.5, 9, M.linen, {});
    const ledgeTrim = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.3, 9.4), M.feltCoral);
    ledgeTrim.position.set(0, 5.9, -31);
    this.group.add(ledgeTrim);
    this.addCheckpoint(-3, 5.8, -29, 'Linen Ledge');
    this.feltFlower(3.5, 5.8, -29, 0.8, M.feltLilac);
    this.feltFlower(4.2, 5.8, -33, 0.7, M.feltPink);
    this.addCollectible(3.9, 7.1, -34);
    this.bunting([-5, 8.4, -31], [5, 8.4, -31], 1.4);
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3, 8), M.wood);
      pole.position.set(side * 5, 7.3, -31);
      this.group.add(pole);
    }

    /* --- 4. ribbon sliders --- */
    const ribbonDefs = [
      [6.4, -34.25, 3.6, 4.2, M.threadPink],
      [7.0, -37.5, 3.6, 0.0, M.threadPink],
      [8.3, -42.3, 3.6, 0.8, M.threadMint],
      [8.95, -44.6, 3.0, 1.2, M.threadLilac],
      [9.6, -46.9, 3.2, 1.6, M.threadButter],
      [10.9, -51.6, 2.8, 2.4, M.threadLilac],
    ];
    ribbonDefs.forEach(([y, z, amp, ph, mat]) => {
      const col = this.addBox(0, y, z, 3.6, 0.5, 3.6, mat, {
        move: { axis: 'x', amp, speed: 0.5, phase: ph },
      });
      // a stitched cream border round the ribbon, leaving the weave on show
      for (const [ex, ez, ew, ed] of [[0, 1.85, 3.9, 0.2], [0, -1.85, 3.9, 0.2], [1.85, 0, 0.2, 3.9], [-1.85, 0, 0.2, 3.9]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.18, ed), M.feltCream);
        bar.position.set(ex, 0.2, ez);
        col.mesh.add(bar);
      }
    });
    this.addCollectible(0, 8.4, -34.25);
    this.addCollectible(0, 9.0, -42.3);
    this.addCollectible(0, 10.35, -44.6);
    // long ribbons streaming through the gap, just for the look of it
    for (let i = 0; i < 5; i++) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-13 + i * 6, 14 + Math.random() * 4, -34 - i * 4),
        new THREE.Vector3(-9 + i * 6, 10, -40 - i * 3),
        new THREE.Vector3(-14 + i * 7, 5, -46 - i * 3),
        new THREE.Vector3(-10 + i * 6, -2, -50 - i * 2),
      ]);
      const ribbon = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 40, 0.22, 4),
        [M.threadPink, M.threadMint, M.threadLilac, M.threadButter, M.threadPink][i]
      );
      this.group.add(ribbon);
    }

    /* --- 5. the pincushion trampoline --- */
    // squat plush dome: flat enough on top to stand on, round at the shoulder
    const cushion = this.addCyl(0, 11.6, -57, 3.3, 5.4, M.feltCoral, { seg: 34 });
    cushion.mesh.visible = false;
    const cushionProfile = [
      [0, 2.7], [2.0, 2.65], [3.1, 2.35], [3.9, 1.6],
      [4.35, 0.4], [4.2, -1.2], [3.4, -2.4], [0, -2.7],
    ].reverse().map(([r, y]) => new THREE.Vector2(r, y)); // bottom-up, so the normals face out
    const cushionMesh = new THREE.Mesh(new THREE.LatheGeometry(cushionProfile, 34), M.feltCoral);
    cushionMesh.position.copy(cushion.pos);
    cushionMesh.castShadow = true;
    cushionMesh.receiveShadow = true;
    this.group.add(cushionMesh);
    // the seam that divides a tomato pincushion into segments
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pts = cushionProfile
        .filter((v) => v.x > 0.05)
        .map((v) => new THREE.Vector3(Math.cos(a) * v.x * 1.01, v.y * 1.01, Math.sin(a) * v.x * 1.01));
      pts.push(new THREE.Vector3(0, cushionProfile[cushionProfile.length - 1].y * 1.01, 0)); // meet at the top
      const seam = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.05, 5), M.pinkYarn
      );
      seam.position.copy(cushion.pos);
      this.group.add(seam);
    }
    // pins stuck in at jaunty angles (decoration only — nothing sharp underfoot)
    const pinHeadMats = [M.feltPink, M.feltMint, M.feltButter, M.feltLilac, M.feltSky];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r = 3.3;
      const pin = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), M.metal);
      shaft.position.y = 1.2;
      pin.add(shaft);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), pinHeadMats[i % 5]);
      head.position.y = 2.5;
      pin.add(head);
      pin.position.set(Math.cos(a) * r, 10.2, -57 + Math.sin(a) * r);
      pin.rotation.z = -Math.cos(a) * 0.75;
      pin.rotation.x = Math.sin(a) * 0.75;
      this.group.add(pin);
    }
    this.addCheckpoint(0, 11.6, -54.6, 'Pincushion');
    this.addCollectible(0, 13.2, -57);

    // three springy thimble-tops that fling you skyward
    const padPositions = [[-2.0, -58.4], [2.0, -58.4], [0, -54.9]];
    padPositions.forEach(([px, pz], i) => {
      const pad = this.addCyl(px, 11.9, pz, 1.05, 0.9, M.knitMint, { bounce: 25, seg: 20 });
      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.11, 8, 26), M.pinkYarn);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(px, 11.9, pz);
      this.group.add(coil);
      pad.padCoil = coil;
    });

    /* --- 6. the spool tower --- */
    this.spool(0, 20.2, -63.5, 3.6, 3.2, M.threadLilac);
    this.spool(5.6, 21.8, -68, 2.4, 2.6, M.threadPink);
    this.spool(9.2, 23.4, -72.5, 2.2, 2.6, M.threadMint);
    this.spool(5.6, 25.0, -77, 2.2, 2.6, M.threadButter);
    this.addCheckpoint(5.6, 25.0, -77, 'Spool Top');
    this.addCollectible(9.2, 25.2, -72.5);
    this.addCollectible(0, 22.0, -63.5);
    this.bunting([0, 23.5, -63.5], [9.2, 26, -72.5], 1.6);

    // giant scissors resting against the tower, purely scenic
    const scissors = new THREE.Group();
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.5, 0.12), M.metal);
      blade.position.set(side * 0.28, 3.3, 0);
      blade.rotation.z = side * 0.06;
      scissors.add(blade);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.2, 8, 22), M.feltCoral);
      ring.position.set(side * 1.15, -0.9, 0);
      scissors.add(ring);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 8), M.feltCoral);
      handle.position.set(side * 0.7, 0, 0);
      handle.rotation.z = side * 0.6;
      scissors.add(handle);
    }
    scissors.position.set(-8.5, 15.5, -66);
    scissors.rotation.z = 0.45;
    scissors.rotation.y = 0.5;
    this.group.add(scissors);

    /* --- 7. the thread-reel lift --- */
    // dips to the height of the last spool, so there is always a moment to step on
    const lift = this.addCyl(1.0, 26.6, -82, 2.4, 1.2, M.threadMint, {
      move: { axis: 'y', amp: 2.4, speed: 0.5, phase: 0 }, seg: 26,
    });
    const liftRim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.16, 8, 30), M.wood);
    liftRim.rotation.x = Math.PI / 2;
    liftRim.position.y = 0.6;
    lift.mesh.add(liftRim);
    // the thread it hangs from, running up out of sight
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 30, 6), M.pinkYarn);
    wire.position.set(1.0, 44, -82);
    this.group.add(wire);

    /* --- 8. bobbing yarn balls --- */
    const ballDefs = [
      [-3.0, 30.2, -85.0, 1.9, M.knitPeach, 0.0],
      [1.0, 31.5, -87.5, 1.9, M.knitMint, 1.5],
      [-1.6, 32.8, -90.2, 1.9, M.knitBlue, 3.0],
      [-0.8, 33.6, -93.1, 1.9, M.knitPeach, 4.4],
    ];
    ballDefs.forEach(([x, y, z, r, mat, ph]) => {
      const col = this.addCyl(x, y, z, r * 0.8, 2.2, mat, {
        move: { axis: 'y', amp: 0.45, speed: 1.1, phase: ph }, seg: 20,
      });
      col.mesh.visible = false;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 20), mat);
      ball.position.copy(col.pos).add(new THREE.Vector3(0, -r + 1.1, 0));
      ball.castShadow = true;
      const holder = new THREE.Group();
      holder.add(ball);
      holder.position.copy(col.pos);
      ball.position.set(0, -r + 1.1, 0);
      this.group.add(holder);
      col.visual = holder;
      holder.userData.spin = 0.004;
      this.spinners.push(holder);
      // strand of yarn trailing off each ball
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -r + 1.1, r * 0.9),
        new THREE.Vector3(0.6, -r - 0.5, r * 1.4),
        new THREE.Vector3(-0.4, -r - 2.0, r * 1.1),
      ]);
      holder.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.06, 5), mat));
    });
    this.addCollectible(1.0, 32.9, -87.5);
    this.addCollectible(-0.8, 35.0, -93.1);

    /* --- 9. the needle bridge --- */
    const needle = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 14, 14), M.metal);
    shaft.rotation.x = Math.PI / 2;
    needle.add(shaft);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.22, 10, 26), M.metal);
    eye.position.z = -6.4;
    eye.rotation.y = Math.PI / 2;
    needle.add(eye);
    needle.position.set(0, 33.6, -99);
    this.group.add(needle);
    // walkable strip laid along the needle's spine
    this.addBox(0, 34.4, -99, 1.6, 0.5, 13.6, M.linen, {});
    // thread running through the needle's eye and away
    const threadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 33.6, -105.4),
      new THREE.Vector3(3.0, 35.4, -109),
      new THREE.Vector3(-1.5, 37.5, -113),
    ]);
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(threadCurve, 30, 0.08, 6), M.pinkYarn));

    /* --- 10. the summit flower --- */
    const summitY = 34.4;
    const summit = this.addCyl(0, summitY, -112, 6.2, 2.4, M.feltButter, { seg: 40 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(2.5, 18, 14), M.feltPink);
      petal.position.set(Math.cos(a) * 6.4, summitY - 1.1, -112 + Math.sin(a) * 6.4);
      petal.scale.set(1.25, 0.42, 1.25);
      petal.castShadow = true;
      this.group.add(petal);
    }
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.6, 30, 14), M.feltMoss);
    stalk.position.set(0, summitY - 16, -112);
    this.group.add(stalk);
    this.addCheckpoint(-3.4, summitY, -110, 'Summit');
    this.addCollectible(4.2, summitY + 1.4, -113.5);
    this.addCollectible(0, summitY + 2.0, -117.2);
    this.addCollectible(-4.6, summitY + 1.4, -113.5);
    this.bunting([-6, summitY + 5, -112], [6, summitY + 5, -112], 1.8);

    // the golden thimble at the very top
    const goal = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 1.8, 24, 1, true), M.gold);
    cup.position.y = 0.9;
    goal.add(cup);
    const domeG = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.gold);
    domeG.position.y = 1.8;
    goal.add(domeG);
    for (let ring = 0; ring < 3; ring++) {
      const dimple = new THREE.Mesh(new THREE.TorusGeometry(0.9 - ring * 0.03, 0.05, 6, 24), M.gold);
      dimple.rotation.x = Math.PI / 2;
      dimple.position.y = 0.5 + ring * 0.45;
      goal.add(dimple);
    }
    goal.position.set(0, summitY + 0.4, -112);
    this.group.add(goal);
    this.goal = { group: goal, pos: new THREE.Vector3(0, summitY + 1, -112), reached: false };
    const pedestal = this.addCyl(0, summitY + 0.4, -112, 1.4, 0.8, M.knitBlue, { seg: 20 });
    pedestal.tag = 'pedestal';

    /* --- clouds of stuffing, drifting through the whole climb --- */
    const cloudDefs = [
      [-16, 9, -20, 1.2], [18, 14, -34, 1.5], [-20, 20, -52, 1.3],
      [16, 24, -70, 1.1], [-18, 30, -88, 1.4], [14, 33, -100, 1.2],
      [-14, 38, -112, 1.6], [0, 44, -60, 1.8], [22, 30, -95, 1.0],
    ];
    for (const [x, y, z, s] of cloudDefs) {
      const c = this.cloud(x, y, z, s);
      c.userData.drift = { base: x, amp: 1.6 + Math.random() * 1.8, speed: 0.12 + Math.random() * 0.12, phase: Math.random() * 6 };
      this.movers.push({
        col: { pos: c.position, mesh: c }, base: c.position.clone(), axis: 'x',
        amp: c.userData.drift.amp, speed: c.userData.drift.speed,
        phase: c.userData.drift.phase, delta: new THREE.Vector3(),
      });
    }
  }
  /* ================= level 2: The Midnight Mending Loft ================= */
  /* A genuinely different route from level 1: a quick zigzag warm-up,
     platforms that sway toward and away from you instead of side to
     side, a chain of small bouncy pops, a horizontal gondola you ride
     across a gap, a switchback spool spiral, one big spring launch,
     then a calm bridge to the summit. Same fabric world, new shape. */

  buildLevel2() {
    const M = this.mat;

    /* --- 1. moonlit meadow --- */
    const island = this.addCyl(0, 0, 4, 8, 3, M.quilt, { seg: 36 });
    island.mesh.material = [M.quiltSide, M.quilt, M.quiltSide];
    island.mesh.geometry = new THREE.CylinderGeometry(8, 7.5, 3, 36);
    const skirt = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.5, 10, 40), M.grass);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(0, -0.2, 4);
    this.group.add(skirt);

    const flowerMats = [M.feltPink, M.feltLilac, M.feltMint];
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.random() * 4.5;
      this.feltFlower(Math.cos(a) * r, 0, 4 + Math.sin(a) * r, 0.55 + Math.random() * 0.5,
        flowerMats[Math.floor(Math.random() * flowerMats.length)]);
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 6;
      this.grassTuft(Math.cos(a) * r, 0, 4 + Math.sin(a) * r, M.grass);
    }
    this.embroideryHoop(-6.2, 5.0, 1.5, 3.6, Math.PI * 0.3);
    this.addCheckpoint(2.2, 0, 3, 'Moonlit Meadow').active = true;

    /* --- 2. firefly steps: a quick zigzag warm-up --- */
    const fireflyDefs = [
      [1.6, 0.95, -0.6, 0.0],
      [-1.7, 1.95, -4.9, 1.2],
      [1.5, 2.9, -8.7, 2.4],
    ];
    fireflyDefs.forEach(([x, y, z, ph]) => {
      this.giantButton(x, y, z, 1.7, M.feltButter, {
        move: { axis: 'y', amp: 0.28, speed: 0.9, phase: ph },
        thread: M.pinkYarn,
      });
      const glow = new THREE.PointLight(0xffcf7a, 0.5, 6, 2);
      glow.position.set(x, y + 1.2, z);
      this.group.add(glow);
    });
    this.addCollectible(-1.7, 3.6, -4.9);

    this.addBox(0, 3.3, -12.5, 3.6, 1, 3.6, M.linen, {});
    this.addCheckpoint(-1.4, 3.3, -11.3, 'Firefly Steps');
    this.feltFlower(1.6, 3.3, -14.0, 0.6, M.feltLilac);

    /* --- 3. swaying curtains: platforms that swing toward and away
       from you (z-axis), a different timing feel from level 1's
       side-to-side ribbons --- */
    const curtainDefs = [
      [0, 4.2, -16.3, 1.6, 0.0, M.threadLilac],
      [0, 5.3, -19.9, 1.6, 1.6, M.threadMint],
      [0, 6.4, -23.5, 1.6, 3.2, M.threadButter],
    ];
    curtainDefs.forEach(([x, y, z, amp, ph, mat]) => {
      const col = this.addBox(x, y, z, 3.2, 0.5, 3.2, mat, {
        move: { axis: 'z', amp, speed: 0.6, phase: ph },
      });
      for (const [ex, ez, ew, ed] of [[0, 1.65, 3.5, 0.2], [0, -1.65, 3.5, 0.2], [1.65, 0, 0.2, 3.5], [-1.65, 0, 0.2, 3.5]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.18, ed), M.feltCream);
        bar.position.set(ex, 0.2, ez);
        col.mesh.add(bar);
      }
    });
    this.addCollectible(0, 6.9, -23.5);

    this.addBox(0, 6.8, -27.0, 3.4, 1, 3.4, M.linen, {});
    this.addCheckpoint(0, 6.8, -25.8, 'Swaying Curtains');
    this.bunting([-2, 8.4, -27], [2, 8.4, -27], 0.9);

    /* --- 4. a bouncy little pop-pop-pop chain --- */
    const popDefs = [
      [0, 7.4, -29.6],
      [0, 8.3, -31.9],
      [0, 9.2, -34.2],
    ];
    popDefs.forEach(([x, y, z]) => {
      const pad = this.addCyl(x, y, z, 0.95, 0.85, M.knitMint, { bounce: 14, seg: 20 });
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.1, 8, 26), M.pinkYarn);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(x, y, z);
      this.group.add(coil);
      pad.padCoil = coil;
    });

    /* --- 5. the star gondola: ride it across the gap --- */
    const gondola = this.addBox(0, 9.7, -37.7, 3.0, 0.5, 3.0, M.threadPink, {
      move: { axis: 'x', amp: 4.2, speed: 0.42, phase: 0 },
    });
    for (const [ex, ez, ew, ed] of [[0, 1.55, 3.3, 0.2], [0, -1.55, 3.3, 0.2], [1.55, 0, 0.2, 3.3], [-1.55, 0, 0.2, 3.3]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.18, ed), M.feltCream);
      bar.position.set(ex, 0.2, ez);
      gondola.mesh.add(bar);
    }
    // a little canopy overhead so it reads as a gondola, not just a raft
    const canopyPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), M.wood);
    canopyPost.position.y = 1.0;
    gondola.mesh.add(canopyPost);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 14), M.feltLilac);
    canopy.position.y = 1.9;
    gondola.mesh.add(canopy);
    this.addCollectible(0, 11.6, -37.7);

    this.addBox(5.6, 10.2, -40.5, 3.6, 1, 3.6, M.linen, {});
    this.addCheckpoint(5.6, 10.2, -39.3, 'Star Gondola');

    /* --- 6. spiral spools: a switchback climb, not a straight line --- */
    this.spool(5.6, 12.0, -44.0, 2.2, 2.4, M.threadLilac);
    this.spool(1.8, 13.6, -47.5, 2.2, 2.4, M.threadMint);
    this.spool(5.4, 15.2, -51.0, 2.0, 2.4, M.threadButter);
    this.addCollectible(1.8, 14.6, -47.5);
    this.addCheckpoint(5.4, 15.2, -51.0, 'Spiral Spools');
    this.bunting([1.8, 14.6, -47.5], [5.4, 16.6, -51.0], 0.9);

    /* --- 7. the big launch: one great spring, same trusted shape as
       level 1's pincushion, just recoloured and repositioned --- */
    const cushionCol = this.addCyl(5.4, 15.6, -53.8, 2.6, 4.2, M.feltCoral, { seg: 30 });
    cushionCol.mesh.visible = false;
    const cushionProfile = [
      [0, 2.1], [1.4, 2.05], [2.1, 1.8], [2.55, 1.2],
      [2.75, 0.25], [2.6, -0.9], [2.05, -1.8], [0, -2.1],
    ].reverse().map(([r, y]) => new THREE.Vector2(r, y));
    const cushionMesh = new THREE.Mesh(new THREE.LatheGeometry(cushionProfile, 30), M.feltCoral);
    cushionMesh.position.copy(cushionCol.pos);
    cushionMesh.castShadow = true;
    cushionMesh.receiveShadow = true;
    this.group.add(cushionMesh);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pts = cushionProfile
        .filter((v) => v.x > 0.05)
        .map((v) => new THREE.Vector3(Math.cos(a) * v.x * 1.01, v.y * 1.01, Math.sin(a) * v.x * 1.01));
      pts.push(new THREE.Vector3(0, cushionProfile[cushionProfile.length - 1].y * 1.01, 0));
      const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.04, 5), M.pinkYarn);
      seam.position.copy(cushionCol.pos);
      this.group.add(seam);
    }
    this.addCheckpoint(5.4, 15.6, -51.7, 'The Big Launch');

    const padPositions = [[4.2, -53.0], [6.6, -53.0], [5.4, -55.9]];
    padPositions.forEach(([px, pz]) => {
      const pad = this.addCyl(px, 15.9, pz, 0.95, 0.9, M.knitBlue, { bounce: 25, seg: 20 });
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.1, 8, 26), M.pinkYarn);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(px, 15.9, pz);
      this.group.add(coil);
      pad.padCoil = coil;
    });

    /* --- 8. landing among the stars --- */
    this.spool(5.4, 25.0, -58.5, 2.2, 2.6, M.threadLilac);
    this.addCollectible(5.4, 27.0, -58.5);
    this.addCheckpoint(5.4, 25.0, -58.5, 'Among the Stars');

    const ballDefs = [
      [2.0, 26.3, -61.5, 1.7, M.knitPeach, 0.0],
      [5.0, 27.6, -64.5, 1.7, M.knitBlue, 1.5],
    ];
    ballDefs.forEach(([x, y, z, r, mat, ph]) => {
      const col = this.addCyl(x, y, z, r * 0.8, 2.0, mat, {
        move: { axis: 'y', amp: 0.4, speed: 1.1, phase: ph }, seg: 20,
      });
      col.mesh.visible = false;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat);
      const holder = new THREE.Group();
      holder.add(ball);
      holder.position.copy(col.pos);
      ball.position.set(0, -r + 1.0, 0);
      this.group.add(holder);
      col.visual = holder;
      holder.userData.spin = 0.004;
      this.spinners.push(holder);
    });
    this.addCollectible(5.0, 29.3, -64.5);

    /* --- 9. the silver needle bridge — a calm finish after the launch --- */
    const needle = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.36, 13, 14), M.metal);
    shaft.rotation.x = Math.PI / 2;
    needle.add(shaft);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.2, 10, 26), M.metal);
    eye.position.z = -6;
    eye.rotation.y = Math.PI / 2;
    needle.add(eye);
    needle.position.set(5.0, 28.1, -74.3);
    this.group.add(needle);
    this.addBox(5.0, 28.6, -74.3, 1.4, 0.4, 12.6, M.linen, {});

    /* --- 10. the moon summit --- */
    const summitY = 29.4;
    this.addCyl(5.0, summitY, -87, 5, 2.2, M.feltCream, { seg: 40 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 12), M.feltLilac);
      petal.position.set(5.0 + Math.cos(a) * 5.1, summitY - 0.9, -87 + Math.sin(a) * 5.1);
      petal.scale.set(1.2, 0.4, 1.2);
      petal.castShadow = true;
      this.group.add(petal);
    }
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 26, 14), M.feltMoss);
    stalk.position.set(5.0, summitY - 14, -87);
    this.group.add(stalk);
    this.addCheckpoint(2.1, summitY, -85, 'Moon Summit');
    this.addCollectible(7.3, summitY + 1.2, -88.5);
    this.addCollectible(2.7, summitY + 1.2, -88.5);
    this.bunting([-0.5, summitY + 4, -87], [10.5, summitY + 4, -87], 1.5);

    const goal = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 1.7, 24, 1, true), M.moonMetal);
    cup.position.y = 0.85;
    goal.add(cup);
    const domeG = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.moonMetal);
    domeG.position.y = 1.7;
    goal.add(domeG);
    for (let ring = 0; ring < 3; ring++) {
      const dimple = new THREE.Mesh(new THREE.TorusGeometry(0.85 - ring * 0.03, 0.045, 6, 24), M.moonMetal);
      dimple.rotation.x = Math.PI / 2;
      dimple.position.y = 0.47 + ring * 0.42;
      goal.add(dimple);
    }
    goal.position.set(5.0, summitY + 0.4, -87);
    this.group.add(goal);
    this.goal = { group: goal, pos: new THREE.Vector3(5.0, summitY + 1, -87), reached: false };
    this.addCyl(5.0, summitY + 0.4, -87, 1.3, 0.8, M.knitBlue, { seg: 20 });

    const moonGlow = new THREE.PointLight(0xcfe0ff, 1.2, 20, 2);
    moonGlow.position.set(5.0, summitY + 4, -87);
    this.group.add(moonGlow);

    const cloudDefs = [
      [-12, 8, -18, 1.1], [16, 10, -30, 1.3], [-14, 13, -40, 1.2],
      [18, 16, -50, 1.0], [-10, 20, -58, 1.3], [14, 24, -68, 1.1],
      [-8, 28, -80, 1.4],
    ];
    for (const [x, y, z, s] of cloudDefs) {
      const c = this.cloud(x, y, z, s);
      this.movers.push({
        col: { pos: c.position, mesh: c }, base: c.position.clone(), axis: 'x',
        amp: 1.6 + Math.random() * 1.8, speed: 0.12 + Math.random() * 0.12,
        phase: Math.random() * 6, delta: new THREE.Vector3(),
      });
    }
  }

  buildMaterialsLevel3() {
    const felt = (color, seed, rep = 2) => fabricMaterial(feltCanvas({ color, seed }), { repeat: rep });
    const bark = fabricMaterial(
      knitCanvas({ yarnA: '#8a5a38', yarnB: '#4e301c', blend: 0.5, cols: 6, rows: 12, seed: 231 }),
      { repeat: 1, bump: 0.7 }
    );
    bark.map.repeat.set(5, 3);
    bark.bumpMap.repeat.set(5, 3);
    const hay = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    return {
      quilt: fabricMaterial(quiltCanvas({ seed: 141, palette: ['#e8b04a', '#d9822b', '#c8452e', '#f0c870', '#b9772e', '#d6a23c', '#a8532a', '#e9ba5a'] }), { repeat: 1, bump: 0.25 }),
      quiltSide: fabricMaterial(weaveCanvas({ color: '#8a5a38', seed: 232 }), { repeat: 3, bump: 0.3 }),
      grass: felt('#c9a23c', 233, 4),
      feltPink: felt('#c8452e', 234),     // crimson
      feltMint: felt('#e8822f', 235),     // pumpkin orange
      feltButter: felt('#f2c14e', 236),   // harvest yellow
      feltLilac: felt('#9b3a3a', 237),    // burgundy
      feltSky: felt('#d9953a', 238),      // amber
      feltCoral: felt('#d86a3a', 239),    // rust
      feltCream: felt('#f6e7c8', 240),
      feltMoss: felt('#8b8a3a', 241),     // olive stems
      linen: fabricMaterial(weaveCanvas({ color: '#d9b878', seed: 242 }), { repeat: 2, bump: 0.35 }),
      denim: fabricMaterial(weaveCanvas({ color: '#8a5a38', seed: 243 }), { repeat: 2, bump: 0.35 }),
      knitMint: fabricMaterial(knitCanvas({ yarnA: '#fbe3b0', yarnB: '#e8822f', blend: 0.5, seed: 244 }), { repeat: 2, bump: 0.5 }),
      knitPeach: fabricMaterial(knitCanvas({ yarnA: '#fbe3b0', yarnB: '#d9582b', blend: 0.5, seed: 245 }), { repeat: 2, bump: 0.5 }),
      knitBlue: fabricMaterial(knitCanvas({ yarnA: '#fbe3b0', yarnB: '#f2c14e', blend: 0.45, seed: 246 }), { repeat: 2, bump: 0.5 }),
      threadPink: fabricMaterial(threadCanvas({ color: '#c8452e', seed: 247 }), { repeat: 2, bump: 0.4 }),
      threadMint: fabricMaterial(threadCanvas({ color: '#e8822f', seed: 248 }), { repeat: 2, bump: 0.4 }),
      threadButter: fabricMaterial(threadCanvas({ color: '#f2c14e', seed: 249 }), { repeat: 2, bump: 0.4 }),
      threadLilac: fabricMaterial(threadCanvas({ color: '#9b3a3a', seed: 250 }), { repeat: 2, bump: 0.4 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x7a4e2c, roughness: 0.9 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.3, metalness: 0.45 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.35, metalness: 0.5, emissive: 0x6b4a05, emissiveIntensity: 0.35 }),
      stuffing: new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 1 }),
      pinkYarn: new THREE.MeshStandardMaterial({ color: 0xb8412a, roughness: 0.95 }),
      bark,
      hay,
      pumpkin: felt('#e8762c', 251),
      acornCap: felt('#b9854c', 252),
      acornNut: felt('#d8a45c', 253),
    };
  }

  /* ================= level 3: The Great Autumn Oak ================= */
  /* Not a straight climb this time: the whole level wraps around one
     enormous oak. You hop through a pumpkin patch, spiral up the trunk
     on fungus shelves, swinging acorns and big drifting leaves while
     autumn gusts shove you sideways, launch off a leaf pile into the
     canopy, and climb the crown to the Golden Acorn. */

  buildLevel3() {
    const M = this.mat;
    const T = { x: 0, z: -24 };
    const spiral = (phi, rad = 8) => [T.x + rad * Math.sin(phi), T.z + rad * Math.cos(phi)];
    const route = (name, kind, x, y, z, r, extra = {}) => this.route.push({ name, kind, x, y, z, r, ...extra });
    this.wind = { dir: [1, 0.22], base: 0.5, gust: 3.6, minY: 9, maxY: 17 };

    /* --- 1. the quilted harvest meadow --- */
    const island = this.addCyl(0, 0, -12, 22, 3, M.quilt, { seg: 56 });
    island.mesh.material = [M.quiltSide, M.quilt, M.quiltSide];
    island.mesh.geometry = new THREE.CylinderGeometry(22, 20.8, 3, 56);
    const skirt = new THREE.Mesh(new THREE.TorusGeometry(21.9, 0.6, 10, 60), M.grass);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(0, -0.2, -12);
    this.group.add(skirt);

    // standing wheat, two fields either side of the path
    const wheatGeo = new THREE.CapsuleGeometry(0.035, 1.1, 3, 5);
    wheatGeo.translate(0, 0.55, 0);
    const headGeo = new THREE.SphereGeometry(0.09, 6, 5);
    headGeo.scale(1, 2.6, 1);
    headGeo.translate(0, 1.25, 0);
    const wheatSpots = [];
    const inField = (x, z) =>
      (x > -19 && x < -9 && z > -22 && z < 4) || (x > 10.5 && x < 19 && z > -8 && z < 9) || (x > -16 && x < -6 && z > 6 && z < 13);
    while (wheatSpots.length < 520) {
      const x = (Math.random() - 0.5) * 40, z = -12 + (Math.random() - 0.5) * 40;
      if (inField(x, z)) wheatSpots.push([x, z]);
    }
    const stalks = new THREE.InstancedMesh(wheatGeo, M.hay, wheatSpots.length);
    const heads = new THREE.InstancedMesh(headGeo, M.hay, wheatSpots.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    wheatSpots.forEach(([x, z], i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * 6, (Math.random() - 0.5) * 0.25);
      dummy.scale.set(1, 0.8 + Math.random() * 0.55, 1);
      dummy.updateMatrix();
      stalks.setMatrixAt(i, dummy.matrix);
      heads.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.11 + Math.random() * 0.03, 0.62, 0.5 + Math.random() * 0.14);
      stalks.setColorAt(i, col);
      heads.setColorAt(i, col);
    });
    stalks.castShadow = true;
    this.group.add(stalks, heads);

    // fallen leaves scattered flat on the ground
    const flat = new THREE.ShapeGeometry(leafShape(0.9, 0.34));
    flat.rotateX(-Math.PI / 2);
    const litter = new THREE.InstancedMesh(flat, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 170);
    const litterCols = [0xc8452e, 0xd9582b, 0xe8822f, 0xf0a030, 0xf2c14e, 0x9b3a22];
    for (let i = 0; i < 170; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 20;
      dummy.position.set(Math.cos(a) * r, 0.03 + Math.random() * 0.02, -12 + Math.sin(a) * r);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.setScalar(0.8 + Math.random() * 1.1);
      dummy.updateMatrix();
      litter.setMatrixAt(i, dummy.matrix);
      litter.setColorAt(i, col.setHex(litterCols[Math.floor(Math.random() * litterCols.length)]));
    }
    this.group.add(litter);

    // haystacks
    for (const [hx, hz] of [[-12, -8], [-14.5, -2], [12.5, 2.5], [14, -5]]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.8, 1.6, 20), M.feltButter);
      base.position.set(hx, 0.8, hz);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.5, 20), M.feltSky);
      top.position.set(hx, 2.3, hz);
      [base, top].forEach((m) => { m.castShadow = true; this.group.add(m); });
    }

    // a scarecrow keeping watch near the start
    const sx = -5.5, sz = 0.5;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 8), M.wood);
    post.position.set(sx, 1.55, sz);
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 8), M.wood);
    arms.rotation.z = Math.PI / 2;
    arms.position.set(sx, 2.3, sz);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), M.feltSky);
    body.scale.set(1, 1.15, 0.8);
    body.position.set(sx, 1.95, sz);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), M.feltCream);
    sack.position.set(sx, 3.2, sz);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 14), M.feltLilac);
    hat.position.set(sx, 3.8, sz);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 18), M.feltLilac);
    brim.position.set(sx, 3.52, sz);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 16), M.feltPink);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(sx, 2.8, sz);
    [post, arms, body, sack, hat, brim, scarf].forEach((m) => { m.castShadow = true; this.group.add(m); });
    for (const side of [-1, 1]) {
      const straw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), M.feltButter);
      straw.rotation.z = Math.PI / 2 * -side;
      straw.position.set(sx + side * 1.35, 2.3, sz);
      this.group.add(straw);
    }

    // autumn asters
    const aster = [M.feltPink, M.feltMint, M.feltButter, M.feltCoral, M.feltLilac];
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 16;
      const fx = Math.cos(a) * r, fz = -12 + Math.sin(a) * r;
      if (inField(fx, fz) || (fx > -1 && fx < 9 && fz > -17 && fz < 8)) continue;
      this.feltFlower(fx, 0, fz, 0.55 + Math.random() * 0.5, aster[Math.floor(Math.random() * aster.length)]);
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 17;
      const gx = Math.cos(a) * r, gz = -12 + Math.sin(a) * r;
      if (inField(gx, gz)) continue;
      this.grassTuft(gx, 0, gz, M.grass);
    }

    // bunting across the welcome path
    for (const sideX of [-4.4, 4.4]) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.6, 8), M.wood);
      fp.position.set(sideX, 1.8, 2.6);
      fp.castShadow = true;
      this.group.add(fp);
    }
    this.bunting([-4.4, 3.5, 2.6], [4.4, 3.5, 2.6], 1.0);

    this.addCheckpoint(2.8, 0, 3.4, 'The Harvest Meadow').active = true;
    this.addCollectible(-5.5, 1.5, 2.8);

    /* --- 2. the pumpkin patch: a curving hop toward the oak --- */
    const pumpkin = (x, topY, z, r, collide = true) => {
      const geo = new THREE.SphereGeometry(r, 26, 18);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        const ang = Math.atan2(pz, px);
        const k = 1 + 0.07 * Math.cos(ang * 9);
        pos.setXYZ(i, px * k, py * 0.74, pz * k);
      }
      geo.computeVertexNormals();
      const body = new THREE.Mesh(geo, M.pumpkin);
      body.position.set(x, topY - r * 0.74, z);
      body.castShadow = true;
      this.group.add(body);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.38, 8), M.feltMoss);
      stem.position.set(x, topY + 0.08, z);
      this.group.add(stem);
      if (collide) {
        const c = this.addCyl(x, topY, z, r * 0.95, topY + 0.01, M.pumpkin, { seg: 20 });
        c.mesh.visible = false;
        return c;
      }
    };
    const pumpkins = [
      [2.5, 0.9, -1.5, 1.6], [5.2, 1.6, -5.8, 1.6], [7.0, 2.3, -10.0, 1.6], [7.3, 3.0, -14.2, 1.6],
    ];
    pumpkins.forEach(([x, y, z, r], i) => {
      pumpkin(x, y, z, r);
      route(`pumpkin ${i + 1}`, 'static', x, y, z, r * 0.95);
    });
    for (const [x, z, r] of [[-3, -7, 1.1], [-1.5, -11, 0.9], [11, -9.5, 1.3], [-8, -13, 1.2], [4, 5.5, 0.8]]) {
      pumpkin(x, r * 0.74 * 1.0 + 0.05, z, r, false);
    }
    this.addCollectible(5.2, 3.0, -5.8);
    this.addCollectible(7.3, 4.4, -14.2);
    this.addCheckpoint(7.3, 3.0, -15.0, 'The Pumpkin Patch');

    /* --- 3. the great oak --- */
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 4.8, 33, 32), M.bark);
    trunk.position.set(T.x, 14.5, T.z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.group.add(trunk);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const root = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), M.bark);
      root.scale.set(2.3, 0.55, 0.9);
      root.rotation.y = -a;
      root.position.set(T.x + Math.sin(a) * 5.3, 0.2, T.z + Math.cos(a) * 5.3);
      root.castShadow = true;
      this.group.add(root);
    }
    // a ring of little toadstools round the roots
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.7;
      const mx = T.x + Math.sin(a) * 7.2, mz = T.z + Math.cos(a) * 7.2;
      const stemM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 8), M.feltCream);
      stemM.position.set(mx, 0.25, mz);
      const capM = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? M.feltPink : M.feltMint);
      capM.position.set(mx, 0.5, mz);
      this.group.add(stemM, capM);
    }

    // platform builders -------------------------------------------------
    const shelfMats = [M.feltCoral, M.feltMint, M.feltPink, M.feltButter, M.feltSky];
    let mi = 0;
    const stubTo = (x, z, y, rad) => {
      const dx = T.x - x, dz = T.z - z;
      const len = Math.max(0.5, rad - 3.4);
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, len, 8), M.bark);
      stub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      stub.position.set(x + dir.x * (len / 2 + 0.6), y - 0.55, z + dir.z * (len / 2 + 0.6));
      stub.castShadow = true;
      this.group.add(stub);
    };
    const shelf = (name, phi, y, r = 1.75) => {
      const [x, z] = spiral(phi);
      const c = this.addCyl(x, y, z, r, 0.6, shelfMats[mi++ % shelfMats.length], { rBottom: r * 0.62, seg: 24 });
      for (const k of [0.66, 0.36]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * k, 0.035, 6, 28), M.feltCream);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.31;
        c.mesh.add(ring);
      }
      stubTo(x, z, y, 8);
      route(name, 'static', x, y, z, r);
      return c;
    };
    const rest = (name, phi, y, label) => {
      const [x, z] = spiral(phi);
      const c = this.addCyl(x, y, z, 2.6, 0.8, M.feltCream, { rBottom: 2.3, seg: 30 });
      for (const k of [0.25, 0.45, 0.65, 0.85]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 * k, 0.04, 6, 30), M.bark);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.41;
        c.mesh.add(ring);
      }
      stubTo(x, z, y, 8);
      this.addCheckpoint(x, y, z, label);
      route(name, 'static', x, y, z, 2.6);
      return c;
    };
    const swing = (name, phi, y, amp = 1.05) => {
      const [x, z] = spiral(phi);
      const axis = Math.abs(Math.cos(phi)) >= Math.abs(Math.sin(phi)) ? 'x' : 'z';
      const c = this.addCyl(x, y, z, 1.5, 0.5, M.acornCap, {
        rBottom: 1.2, seg: 22,
        move: {
          axis, amp, speed: 0.6, phase: phi * 1.7,
          // a pendulum rises a little at each end of its swing
          extra: (m) => { const off = m.col.pos[m.axis] - m.base[m.axis]; m.col.pos.y = m.base.y + 0.12 * off * off; },
        },
      });
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), M.acornNut);
      nut.scale.set(0.9, 1.15, 0.9);
      nut.position.y = -0.95;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 8), M.bark);
      tip.rotation.x = Math.PI;
      tip.position.y = -2.0;
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 9, 6), M.pinkYarn);
      rope.position.y = 4.75;
      c.mesh.add(nut, tip, rope);
      route(name, 'mover', x, y, z, 1.5, { axis, amp });
      return c;
    };
    const pile = (name, phi, y, bounce, r = 1.5, rad = 8) => {
      const [x, z] = spiral(phi, rad);
      const c = this.addCyl(x, y, z, r, 0.5, M.feltCoral, { bounce, seg: 22 });
      const mound = new THREE.Group();
      const lumps = [M.feltPink, M.feltMint, M.feltButter, M.feltLilac, M.feltSky];
      for (let i = 0; i < 7; i++) {
        const lump = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 12, 9), lumps[i % lumps.length]);
        const a = (i / 7) * Math.PI * 2;
        lump.position.set(Math.cos(a) * r * 0.5, 0.18 + (i % 2) * 0.12, Math.sin(a) * r * 0.5);
        lump.scale.set(1, 0.55, 1);
        mound.add(lump);
      }
      const crown = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 14, 10), M.feltButter);
      crown.scale.set(1, 0.6, 1);
      crown.position.y = 0.34;
      mound.add(crown);
      mound.position.set(x, y + 0.02, z);
      this.group.add(mound);
      c.padCoil = mound;
      route(name, 'bounce', x, y, z, r, { bounce });
      return c;
    };
    const bigLeaf = (name, phi, y, ph, tint) => {
      const [x, z] = spiral(phi);
      const c = this.addCyl(x, y, z, 1.55, 0.3, tint, {
        seg: 22, move: { axis: 'y', amp: 0.45, speed: 0.8, phase: ph },
      });
      c.mesh.visible = false;
      const g = new THREE.Group();
      const geo = new THREE.ExtrudeGeometry(leafShape(4.0, 1.5), { depth: 0.3, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, -0.15 + 0.15, 0);
      const body = new THREE.Mesh(geo, tint);
      body.position.y = -0.3 + 0.15;
      body.rotation.y = -phi + 0.4;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 3.7), M.feltCream);
      vein.position.y = 0.17;
      vein.rotation.y = -phi + 0.4;
      g.add(vein);
      g.position.copy(c.pos);
      this.group.add(g);
      c.visual = g;
      route(name, 'mover', x, y, z, 1.55, { axis: 'y', amp: 0.45 });
      return c;
    };

    /* --- 4. up the spiral --- */
    shelf('n1', 0.80, 3.9);
    shelf('n2', 1.35, 4.8);
    swing('n3 swing', 1.90, 5.7);
    shelf('n4', 2.45, 6.6);
    rest('R1', 3.05, 7.5, 'Fungus Steps');
    pile('n6 leaf pile', 3.70, 8.2, 15.5);
    shelf('n7', 4.30, 11.0);
    swing('n8 swing', 4.85, 11.9);
    shelf('n9', 5.40, 12.8);
    rest('R2', 6.00, 13.7, 'The Windy Bend');
    bigLeaf('n11 leaf', 6.75, 14.6, 0.0, M.feltButter);
    bigLeaf('n12 leaf', 7.45, 15.5, 2.1, M.feltMint);
    shelf('n13', 8.05, 16.4);
    swing('n14 swing', 8.60, 17.3);
    shelf('n15', 9.15, 18.2);
    shelf('n16', 9.70, 19.1);
    pile('launch pad', 10.25, 19.1, 25, 2.0);
    rest('R3', 10.90, 28.4, 'Treetop Landing');
    swing('c2 swing', 11.50, 29.3);
    shelf('c3', 12.05, 30.2);
    shelf('c4', 12.60, 31.1);

    // buttons: placed explicitly so each sits just above its platform
    const buttonAt = (phi, y) => { const [x, z] = spiral(phi); this.addCollectible(x, y + 1.35, z); };
    buttonAt(1.90, 5.7);
    buttonAt(3.05, 7.5);
    buttonAt(4.85, 11.9);
    buttonAt(6.75, 14.6);
    buttonAt(7.45, 15.5);
    buttonAt(8.60, 17.3);
    buttonAt(10.90, 28.4);
    buttonAt(12.05, 30.2);

    /* --- 5. the crown and the golden acorn --- */
    const crownTop = 32.0;
    this.addCyl(T.x, crownTop, T.z, 5.6, 1.4, M.feltCream, { rBottom: 4.4, seg: 40 });
    route('crown', 'static', T.x, crownTop, T.z, 5.6);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0 + i * 0.8, 0.05, 6, 36), M.bark);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(T.x, crownTop + 0.02, T.z);
      this.group.add(ring);
    }
    this.addCheckpoint(T.x - 3.2, crownTop, T.z + 2.6, 'The Crown');
    this.addCollectible(T.x + 3.4, crownTop + 1.35, T.z + 2.2);
    this.addCollectible(T.x - 3.0, crownTop + 1.35, T.z - 2.8);

    // the canopy: great puffs of red, orange and gold above the crown
    const canopyMats = [M.feltPink, M.feltMint, M.feltButter, M.feltCoral, M.feltSky, M.feltLilac];
    // a roof of foliage high above the crown, and a leafy wall further out,
    // so the camera has clear air around the Golden Acorn
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * 12;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + Math.random() * 2.4, 14, 11), canopyMats[i % canopyMats.length]);
      puff.scale.set(1, 0.65 + Math.random() * 0.3, 1);
      puff.position.set(T.x + Math.cos(a) * rr, 44 + Math.random() * 4, T.z + Math.sin(a) * rr);
      puff.castShadow = true;
      this.group.add(puff);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3, rr = 22 + Math.random() * 5;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(3.4 + Math.random() * 2.6, 14, 11), canopyMats[(i + 2) % canopyMats.length]);
      puff.position.set(T.x + Math.cos(a) * rr, 26 + Math.random() * 16, T.z + Math.sin(a) * rr);
      puff.castShadow = true;
      this.group.add(puff);
    }
    // a bundle of hanging leaves just under the canopy
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lf = new THREE.Mesh(new THREE.ShapeGeometry(leafShape(1.3, 0.5)), new THREE.MeshLambertMaterial({ color: [0xc8452e, 0xe8822f, 0xf2c14e][i % 3], side: THREE.DoubleSide }));
      lf.position.set(T.x + Math.cos(a) * 6.8, 33.8 + (i % 3) * 0.5, T.z + Math.sin(a) * 6.8);
      lf.rotation.set(0.2, a, 0.1);
      this.group.add(lf);
    }

    // the Golden Acorn
    const goal = new THREE.Group();
    const nutG = new THREE.Mesh(new THREE.SphereGeometry(0.85, 22, 16), M.gold);
    nutG.scale.set(0.95, 1.2, 0.95);
    nutG.position.y = 1.0;
    goal.add(nutG);
    const capG = new THREE.Mesh(new THREE.SphereGeometry(0.92, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.feltCoral);
    capG.scale.set(1, 0.8, 1);
    capG.position.y = 1.55;
    goal.add(capG);
    const tipG = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 8), M.gold);
    tipG.rotation.x = Math.PI;
    tipG.position.y = 0.0;
    goal.add(tipG);
    const stemG = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.4, 8), M.bark);
    stemG.position.y = 2.35;
    goal.add(stemG);
    goal.position.set(T.x, crownTop + 0.9, T.z);
    this.group.add(goal);
    this.goal = { group: goal, pos: new THREE.Vector3(T.x, crownTop + 1.5, T.z), reached: false };
    const plinth = this.addCyl(T.x, crownTop + 0.9, T.z, 1.3, 0.5, M.knitBlue, { seg: 22 });
    plinth.tag = 'pedestal';

    // warm clouds drifting past the tree
    const cloudDefs = [
      [-22, 8, -10, 1.3], [24, 14, -30, 1.5], [-26, 22, -24, 1.4],
      [22, 28, -14, 1.1], [-18, 34, -40, 1.5], [26, 38, -34, 1.2],
    ];
    for (const [cx, cy, cz, cs] of cloudDefs) {
      const c = this.cloud(cx, cy, cz, cs);
      this.movers.push({
        col: { pos: c.position, mesh: c }, base: c.position.clone(), axis: 'x',
        amp: 1.6 + Math.random() * 1.8, speed: 0.1 + Math.random() * 0.1,
        phase: Math.random() * 6, delta: new THREE.Vector3(),
      });
    }
  }


  buildMaterialsLevel4() {
    const plastic = (hex, rough = 0.38) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.04 });
    return {
      quilt: new THREE.MeshStandardMaterial({ map: makeTexture(playmatCanvas(), 1), roughness: 0.95 }),
      quiltSide: fabricMaterial(weaveCanvas({ color: '#c88a4a', seed: 301 }), { repeat: 3, bump: 0.3 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xb9793a, roughness: 0.8 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.85 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xe8ecf4, roughness: 0.28, metalness: 0.55 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.3, metalness: 0.6, emissive: 0x6b4a05, emissiveIntensity: 0.3 }),
      stuffing: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
      pinkYarn: plastic(0xff6b9d),
      feltPink: plastic(0xff6b9d), feltMint: plastic(0x69db7c), feltButter: plastic(0xffd43b),
      feltLilac: plastic(0x9775fa), feltSky: plastic(0x4dabf7), feltCoral: plastic(0xff922b),
      feltCream: plastic(0xfff3d6), feltMoss: plastic(0x2f9e44),
      red: plastic(0xe63946), blue: plastic(0x2f80ed), yellow: plastic(0xffd23f), green: plastic(0x3ccf6e),
      orange: plastic(0xff922b), purple: plastic(0x9775fa), dark: plastic(0x2b2d3a, 0.6), rubber: plastic(0x2b2d3a, 0.95),
      white: plastic(0xffffff, 0.4), glass: new THREE.MeshStandardMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.1 }),
    };
  }

  /* ================= level 4: The Grand Toybox ================= */
  /* A playroom floor and a very big toy chest. Nothing here is a straight
     line or a spiral: you hop ABC blocks, ride a toy train across a gap,
     bounce along a xylophone, get fired out of a jack-in-the-box, fight
     your way along conveyor belts, collect a toy bazooka, take yo-yo
     lifts to the lid of the toy chest — and face Baron Von Wind-Up. */

  buildLevel4() {
    const M = this.mat;
    const route = (name, kind, col, x, y, z, r, extra = {}) => this.route.push({ name, kind, col, x, y, z, r, ...extra });
    this.targets = [];
    this.gear = [];
    this.belts = [];
    const dummy = new THREE.Object3D();
    const std = (c, r = 0.4) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (...m) => m.forEach((x) => { x.castShadow = true; this.group.add(x); });

    /* --- 1. the playroom floor --- */
    const island = this.addCyl(0, 0, -2, 15, 3, M.quilt, { seg: 56 });
    island.mesh.material = [M.quiltSide, M.quilt, M.quiltSide];
    island.mesh.geometry = new THREE.CylinderGeometry(15, 14.2, 3, 56);
    const skirt = new THREE.Mesh(new THREE.TorusGeometry(14.9, 0.5, 10, 60), M.wood);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(0, -0.2, -2);
    this.group.add(skirt);

    // crayons lying about
    const crayonCols = [0xe63946, 0xff922b, 0xffd23f, 0x3ccf6e, 0x2f80ed, 0x9775fa, 0xff6b9d];
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 8.5;
      const x = Math.cos(a) * r, z = -2 + Math.sin(a) * r;
      if (Math.abs(x) < 3 && z > -3) continue;
      const c = crayonCols[i % crayonCols.length];
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 12), std(c, 0.6));
      body.rotation.z = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 12), std(c, 0.6));
      tip.rotation.z = -Math.PI / 2;
      tip.position.x = 1.35;
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.9, 12), M.white);
      wrap.rotation.z = Math.PI / 2;
      g.add(body, tip, wrap);
      g.position.set(x, 0.24, z);
      g.rotation.y = Math.random() * 6;
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      this.group.add(g);
    }
    // beach balls and marbles
    const stripes = document.createElement('canvas');
    stripes.width = stripes.height = 128;
    const sctx = stripes.getContext('2d');
    ['#e63946', '#fff', '#2f80ed', '#fff', '#ffd23f', '#fff'].forEach((c, i) => { sctx.fillStyle = c; sctx.fillRect(i * 21.4, 0, 21.4, 128); });
    const ballMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(stripes), roughness: 0.5 });
    for (const [bx, bz, br] of [[-9.5, -9, 1.5], [10, -6, 1.2], [-11, 2, 1.0]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(br, 20, 14), ballMat);
      b.position.set(bx, br, bz);
      add(b);
    }
    for (let i = 0; i < 9; i++) {
      const mm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), std([0x4dabf7, 0xff6b9d, 0x69db7c, 0xffd43b][i % 4], 0.1));
      mm.position.set(-8 + Math.random() * 16, 0.35, -9 + Math.random() * 20);
      if (Math.abs(mm.position.x) < 3 && mm.position.z > -3) continue;
      add(mm);
    }
    // a pile of big building bricks with studs
    for (const [bx, by, bz, bw, bd, bc] of [[-8.5, 0.6, -5, 3.2, 1.6, 0xe63946], [-8.2, 1.8, -5.1, 3.2, 1.6, 0x2f80ed], [-8.8, 3.0, -4.9, 3.2, 1.6, 0xffd23f]]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.2, bd), std(bc));
      br.position.set(bx, by, bz);
      add(br);
      for (let sx = -1; sx <= 1; sx += 2) for (let sz = -0.5; sz <= 0.5; sz += 1) {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), std(bc));
        stud.position.set(bx + sx * 0.8, by + 0.7, bz + sz * 0.8 * (bd / 1.6));
        add(stud);
      }
    }
    // toy soldiers on parade
    for (let i = 0; i < 6; i++) {
      const sx = 5.5 + i * 0.9, sz = 6.5;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.0, 10), std(0x2f9e44));
      body.position.set(sx, 0.5, sz);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), std(0xffd6b0));
      head.position.set(sx, 1.2, sz);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 10), std(0x2b2d3a));
      hat.position.set(sx, 1.55, sz);
      add(body, head, hat);
    }
    // a little row of dominoes
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.3, 0.8), i % 2 ? M.white : M.red);
      const a = i * 0.16;
      d.position.set(-10 + Math.cos(a) * 3 - 1, 0.65, 7 - i * 0.42);
      d.rotation.y = -0.2;
      d.rotation.z = (i > 8 ? (i - 8) * 0.18 : 0);
      add(d);
    }
    // two toy cars
    for (const [cx, cz, cc] of [[9, 5, 0xe63946], [-6, 9, 0x2f80ed]]) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 1.2), std(cc));
      body.position.y = 0.55;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.0), std(0xffffff));
      cab.position.set(-0.1, 1.1, 0);
      car.add(body, cab);
      for (const wx of [-0.8, 0.8]) for (const wz of [-0.65, 0.65]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 12), M.dark);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.32, wz);
        car.add(w);
      }
      car.position.set(cx, 0, cz);
      car.rotation.y = Math.random() * 6;
      car.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      this.group.add(car);
    }
    this.addCheckpoint(2.8, 0, 4, 'The Playroom Floor').active = true;
    this.addCollectible(-4, 1.4, 4.5);
    this.addCollectible(8, 1.4, -8);
    this.addCollectible(-6.5, 1.4, -10);

    /* --- 2. alphabet block stairs --- */
    const blockMat = (letter, hex) => new THREE.MeshStandardMaterial({ map: makeTexture(blockCanvas(letter, hex), 1), roughness: 0.45 });
    const stairs = [[-1.5, 1.0, -13, 'A', '#e63946'], [1.8, 2.0, -16.3, 'B', '#2f80ed'], [-1.5, 3.0, -19.6, 'C', '#f2b705'], [1.8, 4.0, -22.9, 'D', '#2fb35a']];
    stairs.forEach(([x, y, z, L, hex], i) => {
      const c = this.addBox(x, y, z, 3.4, 3.4, 3.4, blockMat(L, hex));
      route(`block ${L}`, 'static', c, x, y, z, 1.7);
    });
    this.addCollectible(1.8, 3.35, -16.3);
    this.addCollectible(1.8, 5.35, -22.9);

    const station = (x, y, z, mat, label, cpx, cpz, name) => {
      const c = this.addBox(x, y, z, 5, 1.0, 5, mat);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 5.2), M.white);
      rim.position.y = 0.5;
      c.mesh.add(rim);
      if (label) this.addCheckpoint(cpx, y, cpz, label);
      route(name, 'static', c, x, y, z, 2.5);
      return c;
    };
    station(2.0, 4.0, -27.2, M.blue, 'Block Stairs', 1.0, -27.8, 'station 1');

    /* --- 3. the toy train: board it and ride --- */
    const trackY = 3.15;
    for (const dz of [-1.1, 1.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(21, 0.16, 0.3), M.metal);
      rail.position.set(13.4, trackY, -27.2 + dz);
      this.group.add(rail);
    }
    for (let i = 0; i < 24; i++) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 3.2), M.woodDark);
      sl.position.set(3.3 + i * 0.88, trackY - 0.16, -27.2);
      this.group.add(sl);
    }
    const car = this.addBox(13, 4.0, -27.2, 4.6, 0.8, 3.4, M.red, { move: { axis: 'x', amp: 5.0, speed: 0.38, phase: 0 } });
    for (const dz of [-1.65, 1.65]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 0.14), M.yellow);
      wall.position.set(0, 0.5, dz);
      car.mesh.add(wall);
    }
    for (const wx of [-1.4, 1.4]) for (const wz of [-1.3, 1.3]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), M.dark);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, -0.5, wz * 1.2);
      car.mesh.add(w);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd23f, emissiveIntensity: 0.9 }));
    lamp.position.set(2.3, 0.1, 0);
    car.mesh.add(lamp);
    route('train', 'mover', car, 13, 4.0, -27.2, 2.3, { live: true });
    this.addCollectible(13, 5.5, -27.2);
    station(24.0, 4.0, -27.2, M.green, 'Toy Train', 23.0, -27.9, 'station 2');

    /* --- 4. the xylophone bridge --- */
    const barCols = [M.red, M.orange, M.yellow, M.green, M.blue, M.purple];
    for (let i = 0; i < 6; i++) {
      const z = -31.8 - 3.5 * i, y = 4.3 + 0.6 * i, len = 6.2 - 0.5 * i, cx = 24 + (i % 2 ? 1.3 : -1.3);
      const c = this.addBox(cx, y, z, len, 0.5, 2.0, barCols[i], { move: { axis: 'y', amp: 0.3, speed: 1.1, phase: i * 0.9 } });
      for (const sx of [-1, 1]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), M.gold);
        screw.position.set(sx * (len / 2 - 0.45), 0.27, 0);
        c.mesh.add(screw);
      }
      route(`bar ${i + 1}`, 'mover', c, cx, y, z, len / 2, { live: true });
    }
    this.addCollectible(22.7, 6.9, -38.8);
    this.addCollectible(22.7, 8.1, -45.8);

    /* --- 5. the jack-in-the-box launcher --- */
    const j1 = this.addBox(24, 7.6, -55.0, 6, 1.0, 8, M.yellow);
    const j1rim = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 8.2), M.white);
    j1rim.position.y = 0.5;
    j1.mesh.add(j1rim);
    this.addCheckpoint(21.9, 7.6, -53.2, 'The Xylophone');
    route('J1', 'static', j1, 24, 7.6, -55.0, 3);
    this.addCollectible(26, 9.0, -52.5);
    const jackPad = this.addCyl(24, 7.9, -57.2, 1.3, 0.6, M.red, { bounce: 21.5, seg: 22 });
    const jack = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 16), M.metal);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.12 + i * 0.16;
      jack.add(coil);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), M.feltCream);
    head.position.y = 1.2;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M.red);
    nose.position.set(0, 1.2, 0.6);
    const hatJ = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.8, 12), M.green);
    hatJ.position.y = 1.95;
    jack.add(head, nose, hatJ);
    jack.position.set(24, 7.9, -57.2);
    jack.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    this.group.add(jack);
    jackPad.padCoil = jack;
    for (const [wx, wz, ww, wd] of [[0, 2.0, 4.4, 0.25], [0, -2.0, 4.4, 0.25], [2.0, 0, 0.25, 4.0], [-2.0, 0, 0.25, 4.0]]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.3, wd), M.purple);
      wall.position.set(24 + wx, 8.25, -57.2 + wz);
      add(wall);
    }
    route('jack-in-the-box', 'bounce', jackPad, 24, 7.9, -57.2, 1.3, { bounce: 21.5 });

    const h1 = this.addBox(19.5, 14.6, -59.5, 5, 1.0, 5, M.purple);
    const h1rim = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 5.2), M.white);
    h1rim.position.y = 0.5;
    h1.mesh.add(h1rim);
    this.addCheckpoint(19.0, 14.6, -60.4, 'Jack-in-the-Box');
    route('H1', 'static', h1, 19.5, 14.6, -59.5, 2.5);

    /* --- 6. the conveyor belts (they carry you!) --- */
    const belt = (name, x, y, vx) => {
      const c = this.addBox(x, y, -59.5, 5, 0.6, 3.6, M.rubber);
      c.conveyor = { x: vx, z: 0 };
      const tex = makeTexture(beltCanvas(), 1);
      tex.repeat.set(2.5, 1.8);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      top.rotation.x = -Math.PI / 2;
      top.rotation.z = vx < 0 ? Math.PI : 0;
      top.position.y = 0.31;
      c.mesh.add(top);
      for (const sz of [-1.8, 1.8]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.4, 0.18), M.yellow);
        rail.position.set(0, 0.25, sz);
        c.mesh.add(rail);
      }
      for (const sx of [-2.5, 2.5]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.6, 12), M.metal);
        roller.rotation.x = Math.PI / 2;
        roller.position.set(sx, 0, 0);
        c.mesh.add(roller);
      }
      this.belts.push({ tex, speed: Math.abs(vx) });
      route(name, 'conveyor', c, x, y, -59.5, 2.5, { vx });
      return c;
    };
    belt('belt A', 13.5, 14.6, 3.0);
    belt('belt B', 8.0, 15.2, -4.0);
    belt('belt C', 2.5, 15.8, 3.0);
    this.addCollectible(8, 16.6, -59.5);

    /* --- 7. the prize counter: pick up the toy bazooka --- */
    const d = this.addBox(-4.5, 16.4, -59.5, 7, 1.0, 6, M.orange);
    const drim = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 6.2), M.white);
    drim.position.y = 0.5;
    d.mesh.add(drim);
    this.addCheckpoint(-4.5, 16.4, -58.0, 'The Prize Counter');
    route('prize counter', 'static', d, -4.5, 16.4, -59.5, 3);
    this.addCollectible(-7.5, 17.8, -57.5);

    // the bazooka itself, floating on a little podium, with a sign
    const gearG = new THREE.Group();
    const gStd = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 });
    const gTube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.9, 16), gStd(0xe63946));
    gTube.rotation.z = Math.PI / 2;
    const gFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.24, 0.45, 16), gStd(0xffd43b));
    gFlare.rotation.z = -Math.PI / 2;
    gFlare.position.x = 1.15;
    for (const gx of [-0.5, 0.1, 0.65]) {
      const gb = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.045, 8, 18), gStd(0xffd43b));
      gb.rotation.y = Math.PI / 2;
      gb.position.x = gx;
      gearG.add(gb);
    }
    const gGrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.2), gStd(0x3a3d4a));
    gGrip.position.set(-0.1, -0.4, 0);
    gearG.add(gTube, gFlare, gGrip);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.7 }));
    halo.rotation.x = Math.PI / 2;
    gearG.add(halo);
    gearG.position.set(-6.8, 18.3, -61.0);
    this.group.add(gearG);
    this.gear.push({ type: 'bazooka', group: gearG, pos: new THREE.Vector3(-6.8, 18.3, -61.0), taken: false });
    const signC = document.createElement('canvas');
    signC.width = 512; signC.height = 256;
    const sg = signC.getContext('2d');
    sg.fillStyle = '#ffd23f'; sg.fillRect(0, 0, 512, 256);
    sg.strokeStyle = '#e63946'; sg.lineWidth = 14; sg.strokeRect(8, 8, 496, 240);
    sg.fillStyle = '#2b2d3a'; sg.textAlign = 'center';
    sg.font = 'bold 64px "Chalkboard SE", "Comic Sans MS", sans-serif'; sg.fillText('PRIZE COUNTER', 256, 100);
    sg.fillStyle = '#e63946'; sg.font = 'bold 56px "Chalkboard SE", "Comic Sans MS", sans-serif'; sg.fillText('TOY BAZOOKA!', 256, 175);
    sg.fillStyle = '#2b2d3a'; sg.font = 'bold 34px sans-serif'; sg.fillText('★  pop the balloons  ★', 256, 226);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(signC), roughness: 0.7, side: THREE.DoubleSide }));
    sign.position.set(-2.2, 19.4, -62.4);
    sign.rotation.y = 0.25;
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8), M.wood);
    signPost.position.set(-2.2, 17.9, -62.4);
    add(sign, signPost);

    // balloons to practise on
    const balloonCols = [0xe63946, 0x2f80ed, 0xffd23f, 0x3ccf6e, 0xff6b9d, 0x9775fa];
    [[-8.5, 21.5, -58.0], [-6, 23.0, -63.0], [-2.8, 21.8, -57.0], [-0.8, 23.4, -61.5], [-9.5, 23.8, -62.0], [-4.5, 25.0, -60.0]].forEach(([bx, by, bz], i) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 14), std(balloonCols[i % balloonCols.length], 0.25));
      b.scale.set(1, 1.18, 1);
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 8), std(balloonCols[i % balloonCols.length], 0.25));
      knot.rotation.x = Math.PI;
      knot.position.y = -1.1;
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.4, 4), M.white);
      string.position.y = -2.9;
      g.add(b, knot, string);
      g.position.set(bx, by, bz);
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      this.group.add(g);
      this.targets.push({ group: g, home: new THREE.Vector3(bx, by, bz), r: 1.05, popped: false, respawnAt: 0, phase: i * 1.3 });
    });

    /* --- 8. yo-yo lifts up to the toy chest lid --- */
    const yoyo = (name, x, y, z, ph) => {
      const c = this.addCyl(x, y, z, 1.7, 0.5, M.yellow, { rBottom: 1.5, seg: 28, move: { axis: 'y', amp: 1.3, speed: 0.7, phase: ph } });
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.4, 28), M.red);
      lower.position.y = -0.62;
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 12), M.metal);
      axle.position.y = -0.3;
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), M.white);
      str.position.y = 1.6;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 24), M.white);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.27;
      c.mesh.add(lower, axle, str, ring);
      route(name, 'mover', c, x, y, z, 1.7, { live: true });
      return c;
    };
    yoyo('yo-yo 1', -4.5, 17.6, -65.5, 0);
    yoyo('yo-yo 2', -4.5, 19.9, -71.0, 2.0);
    this.addCollectible(-4.5, 20.0, -65.5);

    /* --- 9. the boss arena: the lid of a giant toy chest --- */
    const AC = { x: -4.5, z: -90 }, floorY = 21.5;
    const lid = this.addCyl(AC.x, floorY, AC.z, 16, 2.2, M.red, { seg: 64, rBottom: 15.4 });
    this.arena = { center: { x: AC.x, z: AC.z }, radius: 16, floorY, bossHome: { x: AC.x, z: AC.z - 10 } };
    for (const [rr, col] of [[3.5, M.yellow], [8.5, M.blue], [13.5, M.yellow]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.16, 6, 64), col);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(AC.x, floorY + 0.03, AC.z);
      this.group.add(ring);
    }
    const lidRim = new THREE.Mesh(new THREE.TorusGeometry(16, 0.35, 10, 72), M.gold);
    lidRim.rotation.x = Math.PI / 2;
    lidRim.position.set(AC.x, floorY, AC.z);
    this.group.add(lidRim);
    // a wall of toy blocks all the way round (with a gap at the entrance)
    const wallLetters = ['T', 'O', 'Y', 'S', 'F', 'U', 'N'];
    const wallCols = ['#e63946', '#2f80ed', '#f2b705', '#2fb35a', '#9775fa', '#ff922b'];
    const wallMats = wallLetters.map((L, i) => blockMat(L, wallCols[i % wallCols.length]));
    const blocks = 34;
    for (let i = 0; i < blocks; i++) {
      const a = (i / blocks) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a), -Math.cos(a)) - 0) > 100) continue;
      // keep the south side (toward the entrance at +z) open
      const toEntrance = Math.abs(((a - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (Math.abs(Math.sin(a) - 1) < 0.07) continue;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 2.0), wallMats[i % wallMats.length]);
      b.position.set(AC.x + Math.cos(a) * 16.8, floorY + 1.0, AC.z + Math.sin(a) * 16.8);
      b.rotation.y = -a + (i % 3) * 0.1;
      add(b);
    }
    for (const hx of [-5, 5]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.8), M.gold);
      hinge.position.set(AC.x + hx, floorY + 1.2, AC.z - 17.6);
      add(hinge);
    }
    this.addCheckpoint(AC.x, floorY, AC.z + 13, 'The Boss Arena');
    this.addCollectible(AC.x - 12, floorY + 1.35, AC.z + 10);
    this.addCollectible(AC.x + 12, floorY + 1.35, AC.z + 10);
    route('arena entry', 'static', lid, AC.x, floorY, AC.z + 13, 3);
    this.goal = null;   // this level ends by defeating the boss, not touching a prize

    /* --- 10. a toy-box sky: giant blocks and balloons drifting by --- */
    const sky = [[-34, 12, -20], [40, 18, -45], [-30, 28, -60], [44, 8, -5], [-36, 36, -92], [42, 30, -80], [-20, 6, 20], [30, 22, 14]];
    sky.forEach(([sx, sy, sz], i) => {
      const L = 'ABCDEFGH'[i];
      const sizeB = 4 + (i % 3) * 1.5;
      const b = new THREE.Mesh(new THREE.BoxGeometry(sizeB, sizeB, sizeB), blockMat(L, wallCols[i % wallCols.length]));
      b.position.set(sx, sy, sz);
      b.rotation.set(Math.random(), Math.random(), 0);
      b.castShadow = true;
      this.group.add(b);
      this.movers.push({ col: { pos: b.position, mesh: b }, base: b.position.clone(), axis: 'y', amp: 1.2 + Math.random(), speed: 0.2 + Math.random() * 0.2, phase: Math.random() * 6, delta: new THREE.Vector3() });
    });
    for (const [cx, cy, cz, cs] of [[-24, 14, -40, 1.2], [26, 24, -68, 1.3], [-26, 30, -78, 1.1], [30, 12, -10, 1.0]]) {
      const c = this.cloud(cx, cy, cz, cs);
      this.movers.push({ col: { pos: c.position, mesh: c }, base: c.position.clone(), axis: 'x', amp: 1.8, speed: 0.12, phase: Math.random() * 6, delta: new THREE.Vector3() });
    }
  }


  buildMaterialsLevel5() {
    const plastic = (hex, rough = 0.4) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.04 });
    const glow = (hex, i = 1.1) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.4 });
    return {
      roadTex: makeTexture(roadCanvas(), 1),
      side: plastic(0x2a2145, 0.85),
      wood: new THREE.MeshStandardMaterial({ color: 0xb9793a, roughness: 0.8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xe8ecf4, roughness: 0.28, metalness: 0.55 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.3, metalness: 0.6, emissive: 0x6b4a05, emissiveIntensity: 0.35 }),
      stuffing: new THREE.MeshStandardMaterial({ color: 0xffd9ec, roughness: 1 }),
      pinkYarn: plastic(0xff6b9d),
      red: plastic(0xe63946), blue: plastic(0x2f80ed), yellow: plastic(0xffd23f), green: plastic(0x3ccf6e),
      orange: plastic(0xff922b), purple: plastic(0x9775fa), dark: plastic(0x2b2d3a, 0.6), white: plastic(0xffffff, 0.4),
      glowPink: glow(0xff4f9a), glowCyan: glow(0x39e6ff), glowYellow: glow(0xffe066, 0.9),
      checker: new THREE.MeshStandardMaterial({ map: makeTexture(checkerCanvas(), 1), roughness: 0.6 }),
      pipeTex: makeTexture(pipeCanvas(), 1),
    };
  }

  /* ================= level 5: The Zipper Speedway ================= */
  /* A sprint, not a stroll. The track is a ribbon of tarmac strung across
     a sunset sky: build up speed, hit the dash pads, thread the loop rings,
     leap the tape-measure gaps, tumble down the staircase and swing across
     the spool bridge to the chequered flag. The clock runs from your first
     step, and your best time is remembered. */

  buildLevel5() {
    const M = this.mat;
    const group = this.group;
    const posts = [];
    const UP = new THREE.Vector3(0, 1, 0);
    const coin = (x, y, z) => this.addCollectible(x, y, z);
    const wp = (x, z, jump = 0) => this.botPath.push([x, z, jump]);

    // a straight strip of road along one axis; returns its collider
    const road = (x1, z1, x2, z2, y, w, o = {}) => {
      const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
      const len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, thick = o.thick || 1.4;
      const c = this.addBox(cx, y, cz, alongX ? len : w, thick, alongX ? w : len, M.side, o.move ? { move: o.move } : {});
      const top = M.roadTex.clone();
      top.needsUpdate = true;
      top.repeat.set(1, Math.max(1, Math.round(len / w)));
      if (alongX) { top.center.set(0.5, 0.5); top.rotation = Math.PI / 2; }
      c.mesh.material = [M.side, M.side, new THREE.MeshStandardMaterial({ map: top, roughness: 0.9 }), M.side, M.side, M.side];
      if (!o.move) {
        for (const s of [-1, 1]) {
          const e = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : 0.22, 0.2, alongX ? 0.22 : len), s > 0 ? M.glowCyan : M.glowPink);
          e.position.set(cx + (alongX ? 0 : s * w / 2), y + 0.1, cz + (alongX ? s * w / 2 : 0));
          group.add(e);
        }
        if (o.posts !== false) {
          for (let t = 7; t < len - 3; t += 14) {
            for (const s of [-1, 1]) {
              const off = s * (w / 2 + 0.9);
              posts.push(alongX ? [x1 + Math.sign(x2 - x1) * t, y, cz + off] : [cx + off, y, z1 + Math.sign(z2 - z1) * t]);
            }
          }
        }
      }
      return c;
    };

    // a dash pad lying on the road, pointing along (dx, dz)
    const pad = (x, y, z, dx, dz, speed = 36, up = 0) => {
      const g = new THREE.Group();
      const tex = makeTexture(boostCanvas(), 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.5 }));
      m.rotation.x = -Math.PI / 2;
      g.add(m);
      g.rotation.y = Math.atan2(-dx, -dz);
      g.position.set(x, y + 0.05, z);
      group.add(g);
      this.boosts.push({ x, y, z, dx, dz, len: 5, w: 6, speed, up, last: -9 });
    };

    // a dash ring floating over the road: fly through for a burst of speed
    const ring = (x, y, z, dx, dz, r = 4.2, speed = 40) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.4, 10, 36), M.glowYellow));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), M.glowPink);
        bead.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        g.add(bead);
      }
      g.rotation.y = Math.atan2(dx, dz);
      g.position.set(x, y, z);
      group.add(g);
      this.rings.push({ x, y, z, dx, dz, r, speed, last: -9, group: g });
    };

    // a strip of road swept along a rail (the surface of a loop)
    const ribbon = (rail, side, w = 7, th = 0.6) => {
      const N = rail.pts.length;
      const i0 = Math.round(N * 0.012), i1 = N - 1 - i0;
      const tp = [], tn = [], tu = [], ti = [];
      const bp = [], bi = [];
      for (let i = i0, k = 0; i <= i1; i++, k++) {
        const p = rail.pts[i], n = rail.ns[i];
        const L = p.clone().addScaledVector(side, w / 2), R = p.clone().addScaledVector(side, -w / 2);
        const Lb = L.clone().addScaledVector(n, -th), Rb = R.clone().addScaledVector(n, -th);
        tp.push(L.x, L.y, L.z, R.x, R.y, R.z);
        tn.push(n.x, n.y, n.z, n.x, n.y, n.z);
        const v = rail.cum[i] / 9;
        tu.push(0, v, 1, v);
        bp.push(L.x, L.y, L.z, R.x, R.y, R.z, Lb.x, Lb.y, Lb.z, Rb.x, Rb.y, Rb.z);
        if (i < i1) {
          const a = k * 2;
          ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          const b = k * 4, nb = b + 4;
          // bottom, left wall, right wall
          bi.push(b + 2, b + 3, nb + 2, b + 3, nb + 3, nb + 2);
          bi.push(b, b + 2, nb, b + 2, nb + 2, nb);
          bi.push(b + 1, b + 3, nb + 1, b + 3, nb + 3, nb + 1);
        }
      }
      const topG = new THREE.BufferGeometry();
      topG.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
      topG.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3));
      topG.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2));
      topG.setIndex(ti);
      const tex = M.roadTex.clone();
      tex.needsUpdate = true;
      const topM = new THREE.Mesh(topG, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6 }));
      const bodyG = new THREE.BufferGeometry();
      bodyG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      bodyG.setIndex(bi);
      bodyG.computeVertexNormals();
      const bodyM = new THREE.Mesh(bodyG, new THREE.MeshStandardMaterial({ color: 0x2a2145, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x2a2145, emissiveIntensity: 0.5 }));
      group.add(topM, bodyM);
      // neon edges
      for (const [s, mat] of [[1, M.glowCyan], [-1, M.glowPink]]) {
        const pts = [];
        for (let i = i0; i <= i1; i += 4) pts.push(rail.pts[i].clone().addScaledVector(side, s * w / 2).addScaledVector(rail.ns[i], 0.12));
        group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.15, 6), mat));
      }
    };

    // a loop-the-loop in the road ahead: run in fast, come out the other side
    const loop = (x, y, z, R) => {
      const d = new THREE.Vector3(0, 0, -1);
      const side = new THREE.Vector3().crossVectors(UP, d);
      const start = new THREE.Vector3(x, y, z);
      const rail = new Rail(
        (u) => { const a = u * Math.PI * 2; return start.clone().addScaledVector(d, R * Math.sin(a)).addScaledVector(UP, R - R * Math.cos(a)); },
        (u) => { const a = u * Math.PI * 2; return d.clone().multiplyScalar(-Math.sin(a)).addScaledVector(UP, Math.cos(a)); },
        d, { minSpeed: 24 }
      );
      this.rails.push(rail);
      ribbon(rail, side);
      // a coin trail round the inside
      for (let k = 1; k < 9; k++) {
        const f = rail.at(rail.length * (k / 9));
        coin(f.p.x + f.n.x * 0.9, f.p.y + f.n.y * 0.9, f.p.z + f.n.z * 0.9);
      }
      // two big arrows on the road leading in
      pad(x, y, z + 7, 0, -1, 34);
    };

    // a speed tube: the track rolls up the wall, along the ceiling and back down
    const tube = (x, y, z, R, len) => {
      const d = new THREE.Vector3(0, 0, -1);
      const side = new THREE.Vector3().crossVectors(UP, d);
      const A = new THREE.Vector3(x, y, z);
      const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
      const phi = (u) => Math.PI * (ss((u - 0.1) / 0.28) + ss((u - 0.62) / 0.28));
      const rail = new Rail(
        (u) => { const f = phi(u); return A.clone().addScaledVector(d, u * len).addScaledVector(UP, R - R * Math.cos(f)).addScaledVector(side, -R * Math.sin(f)); },
        (u) => { const f = phi(u); return UP.clone().multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)); },
        d, { samples: 360, minSpeed: 24 }
      );
      this.rails.push(rail);
      const tex = M.pipeTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(6, len / 16);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(R, R, len, 36, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7 }));
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(x, y + R, z - len / 2);
      group.add(pipe);
      for (let a = 0; a <= len; a += 15) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(R + 0.04, 0.22, 8, 40), a % 30 ? M.glowPink : M.glowCyan);
        hoop.position.set(x, y + R, z - a);
        group.add(hoop);
      }
      const lipMat = M.purple;
      for (const a of [0, len]) {
        const lip = new THREE.Mesh(new THREE.TorusGeometry(R + 0.2, 0.6, 10, 40), lipMat);
        lip.position.set(x, y + R, z - a);
        lip.castShadow = true;
        group.add(lip);
      }
      for (let k = 1; k < 14; k++) {
        const f = rail.at(rail.length * (k / 14));
        coin(f.p.x + f.n.x * 1.0, f.p.y + f.n.y * 1.0, f.p.z + f.n.z * 1.0);
      }
    };

    const spring = (x, y, z, bounce) => {
      const c = this.addBox(x, y, z, 5, 1.2, 5, M.red, { bounce });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 20), M.yellow);
      disc.position.y = 0.65;
      c.mesh.add(disc);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.18, 8, 20), M.metal);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.8;
      c.mesh.add(coil);
      c.padCoil = coil;
      coil.userData.squish = 0;
      return c;
    };

    const gate = (x, y, z, span, banner) => {
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 9, 12), M.metal);
        p.position.set(x + s * span, y + 4.5, z);
        p.castShadow = true;
        group.add(p);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), M.glowPink);
        cap.position.set(x + s * span, y + 9.2, z);
        group.add(cap);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2, 2.2, 0.5), banner ? M.checker : M.purple);
      if (banner) { beam.material = M.checker.clone(); beam.material.map = M.checker.map.clone(); beam.material.map.needsUpdate = true; beam.material.map.repeat.set(span / 1.2, 1); }
      beam.position.set(x, y + 8.2, z);
      beam.castShadow = true;
      group.add(beam);
    };

    /* --- 1. the starting grid --- */
    road(0, 9, 0, -24, 0, 16, { posts: false });
    gate(0, 0, 3, 7.5, false);
    this.addCheckpoint(0, 0, 4, 'The Starting Grid').active = true;
    pad(0, 0, -14, 0, -1, 34);

    /* --- 2. the long straight (build up speed, hit the pads, thread the rings) --- */
    road(0, -24, 0, -200, 0, 9);
    for (const z of [-50, -92, -134, -178]) pad(0, 0, z, 0, -1, 38);
    ring(0, 3.6, -112, 0, -1, 4.4, 42);
    for (let z = -32; z >= -194; z -= 8) coin(Math.sin(z * 0.2) * 2.4, 1.3, z);
    wp(0, -60); wp(0, -197.8, 1);

    /* --- 3. the tape-measure hops --- */
    for (let i = 0; i < 6; i++) {
      const z0 = -216 - 30 * i;
      road(0, z0, 0, z0 - 16, 0, 5.2, { posts: false });
      pad(0, 0, z0 - 3.5, 0, -1, 38);
      coin(0, 1.4, z0 - 9);
      coin(0, 3.8, z0 - 23);
      wp(0, z0 - 14.2, 1);
    }
    this.addCheckpoint(2.2, 0, -284, 'Tape Measure Hops');

    /* --- 4. needle corner: a hard right onto the east road --- */
    const CZ = -408;
    road(0, -396, 0, -420, 0, 18);
    this.addCheckpoint(-3, 0, -402, 'Needle Corner');
    wp(0, CZ + 2); wp(30, CZ);
    pad(4, 0, CZ, 1, 0, 38);
    road(8, CZ, 150, CZ, 0, 9);
    for (const x of [26, 62, 124]) pad(x, 0, CZ, 1, 0, 38);
    ring(100, 3.8, CZ, 1, 0, 4.4, 42);
    for (let x = 18; x < 146; x += 8) coin(x, 1.3, CZ + Math.sin(x * 0.25) * 2.4);
    // a conveyor belt that shoves you along even faster
    const belt = this.addBox(83, 0.0, CZ, 26, 0.6, 9, M.dark);
    belt.conveyor = { x: 14, z: 0 };
    const btex = makeTexture(beltCanvas(), 1);
    btex.repeat.set(26 / 1.92, 9 / 1.92);
    const btop = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.8, emissive: 0x332200, emissiveIntensity: 0.4 }));
    btop.rotation.x = -Math.PI / 2;
    btop.position.y = 0.31;
    belt.mesh.add(btop);
    this.belts.push({ tex: btex, speed: 14 });
    wp(146, CZ);
    // the springboard that flings you up to the high road
    spring(152.5, 0, CZ, 33);
    ring(170, 15, CZ, 1, 0, 5.6, 40);
    coin(160, 12, CZ);
    coin(180, 17, CZ);

    /* --- 5. the high road, then the staircase down --- */
    const HX = 205;
    road(HX - 27, CZ, HX + 27, CZ, 14, 70);
    this.addCheckpoint(HX - 4, 14, CZ, 'The High Road');
    wp(HX, CZ - 8);
    const stairLen = (-654 - (CZ - 35)) / 8 * -1;
    for (let i = 0; i < 8; i++) {
      const y = 14 - 2 * i;
      const za = CZ - 35 - stairLen * i, zb = za - stairLen;
      // the first flights are wide: you arrive carrying a lot of sideways speed
      const sx = i < 3 ? HX + 8 : i < 5 ? HX + 3 : HX, sw = i < 3 ? 24 : i < 5 ? 14 : 9;
      road(sx, za, sx, zb, y, sw);
      if (i % 2 === 1) pad(sx, y, (za + zb) / 2, 0, -1, 40);
      if (i % 2 === 0) coin(HX + (i % 4 ? 2 : -2), y + 1.4, (za + zb) / 2);
    }
    let zc = -654;
    wp(HX, zc + 6);

    /* --- 6. loop land: three loop-the-loops, back to back --- */
    road(HX, zc, HX, zc - 30, 0, 9);
    this.addCheckpoint(HX + 2, 0, zc - 6, 'Loop Land');
    loop(HX, 0, zc - 30, 7);
    road(HX, zc - 30, HX, zc - 68, 0, 9);
    loop(HX, 0, zc - 68, 9.5);
    road(HX, zc - 68, HX, zc - 116, 0, 9);
    loop(HX, 0, zc - 116, 7);
    road(HX, zc - 116, HX, zc - 156, 0, 9);
    pad(HX, 0, zc - 140, 0, -1, 40);
    zc -= 156;   // -810
    wp(HX, zc + 1.7, 1);

    /* --- 7. the spool swingers --- */
    road(HX, zc - 18, HX, zc - 30, 0, 9, { posts: false });
    this.addCheckpoint(HX + 2, 0, zc - 24, 'Spool Swingers');
    wp(HX, zc - 30 + 1.2, 1);
    const swingers = [];
    [-848, -864, -880].forEach((z, i) => {
      const c = road(HX, z + 4, HX, z - 4, 0, 10, { move: { axis: 'x', amp: 4, speed: 1.1, phase: i * 1.6 }, thick: 1.2 });
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 18), M.glowYellow);
      wheel.position.y = 0.7;
      c.mesh.add(wheel);
      coin(HX, 3.2, z);
      wp(HX, z - 4 + 1.2, 1);
      swingers.push(z);
    });
    this.swingers = swingers;
    road(HX, -888, HX, -900, 0, 9, { posts: false });
    this.addCheckpoint(HX + 2, 0, -894, 'Past The Swingers');

    /* --- 8. the speed tube: up the wall, along the ceiling, back down --- */
    road(HX, -900, HX, -940, 0, 9);
    pad(HX, 0, -925, 0, -1, 42);
    this.addCheckpoint(HX - 2, 0, -918, 'The Speed Tube');
    tube(HX, 0, -940, 7, 110);
    road(HX, -1050, HX, -1100, 0, 9);
    for (const z of [-1062, -1080]) pad(HX, 0, z, 0, -1, 44);
    wp(HX, -1100);

    /* --- 9. the mega loop --- */
    this.addCheckpoint(HX + 2, 0, -1058, 'Mega Loop Run-up');
    road(HX, -1100, HX, -1150, 0, 9);
    loop(HX, 0, -1130, 14);
    road(HX, -1150, HX, -1210, 0, 9);
    for (const z of [-1160, -1180]) pad(HX, 0, z, 0, -1, 46);
    this.addCheckpoint(HX + 2, 0, -1156, 'The Home Straight');
    for (let z = -1164; z > -1206; z -= 7) coin(HX + Math.sin(z * 0.3) * 2.6, 1.4, z);

    /* --- 10. the last great leap --- */
    spring(HX, 0, -1212.5, 22);
    road(HX, -1236, HX, -1290, 0, 24);
    gate(HX, 0, -1248, 12, true);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) coin(HX + s * 7, 1.4, -1240 - i * 3);
    wp(HX, -1280);

    // the trophy at the very end — a giant golden thimble
    const trophy = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 1.5, 24), M.gold);
    cup.position.y = 0.75;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.gold);
    dome.position.y = 1.5;
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 8, 24), M.pinkYarn);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.25;
    trophy.add(cup, dome, band);
    trophy.scale.setScalar(2.2);
    trophy.position.set(HX, 0.4, -1272);
    group.add(trophy);
    this.goal = {
      group: trophy, pos: new THREE.Vector3(HX, 1, -1272), reached: false,
      test: (p) => p.z < -1248 && Math.abs(p.x - HX) < 12.5 && p.y > -1 && p.y < 7,
    };

    /* --- scenery: posts, clouds, floating giants --- */
    const postGeo = new THREE.CylinderGeometry(0.1, 0.14, 2.4, 8);
    const lampGeo = new THREE.SphereGeometry(0.3, 10, 8);
    const postMesh = new THREE.InstancedMesh(postGeo, M.metal, posts.length);
    const lampMesh = new THREE.InstancedMesh(lampGeo, M.glowYellow, posts.length);
    const m4 = new THREE.Matrix4();
    posts.forEach(([x, y, z], i) => {
      m4.makeTranslation(x, y + 1.2, z); postMesh.setMatrixAt(i, m4);
      m4.makeTranslation(x, y + 2.5, z); lampMesh.setMatrixAt(i, m4);
    });
    group.add(postMesh, lampMesh);

    const rand = (a, b) => a + Math.random() * (b - a);
    const pathPts = [[0, -80], [0, -250], [0, -380], [60, CZ], [140, CZ], [HX, -520], [HX, -700], [HX, -850], [HX, -1000], [HX, -1120], [HX, -1250]];
    for (const [px, pz] of pathPts) {
      for (let k = 0; k < 3; k++) {
        const c = this.cloud(px + rand(-60, 60), rand(-34, -16), pz + rand(-40, 40), rand(4, 7));
        c.children.forEach((m) => { m.castShadow = false; });
      }
    }
    // big spools and buttons drifting by the track — the speed has to be seen against something
    const giantMats = [M.red, M.blue, M.yellow, M.green, M.orange, M.purple];
    for (let i = 0; i < 40; i++) {
      const [px, pz] = pathPts[i % pathPts.length];
      const side = i % 2 ? 1 : -1;
      const r = rand(5, 11);
      const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, rand(1.5, 3), 24), giantMats[i % giantMats.length]);
      g.position.set(px + side * rand(30, 62), rand(-6, 24), pz + rand(-60, 60));
      g.rotation.set(rand(0, 1.6), 0, rand(0, 1.6));
      g.userData.spin = rand(0.002, 0.006);
      g.castShadow = false;
      group.add(g);
      this.spinners.push(g);
    }
  }

}
