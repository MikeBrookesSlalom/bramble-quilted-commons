import * as THREE from 'three';

/* ------------------------------------------------------------------
   Baron Von Wind-Up: a giant tin robot in a top hat and monocle, with a
   great brass key in his back. He is bouncy, not mean — he throws big
   rubber balls and stomps shockwaves, and he gets more wound up as the
   fight goes on. Twelve foam rockets and the key stops turning.
------------------------------------------------------------------ */

export const BOSS_NAME = 'Baron Von Wind-Up';
const MAX_HP = 12;
const BALL_G = 20;

const std = (color, rough = 0.38, metal = 0.55, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

export class Boss {
  constructor(game, arena) {
    this.game = game;
    this.arena = arena;
    this.floorY = arena.floorY;
    this.home = new THREE.Vector3(arena.bossHome.x, arena.floorY, arena.bossHome.z);
    this.group = new THREE.Group();
    this.group.position.copy(this.home);
    game.scene.add(this.group);

    this.maxHp = MAX_HP;
    this.hp = MAX_HP;
    this.phase = 1;
    this.state = 'sleeping';          // sleeping | fight | defeated
    this.t = 0;
    this.action = null;               // { kind, t }
    this.attackTimer = 2.5;
    this.stompTimer = 6;
    this.flash = 0;
    this.stagger = 0;
    this.balls = [];
    this.shock = null;
    this.debris = null;
    this.stompWarned = false;
    this.moveX = 0;

    this.ballGeo = new THREE.SphereGeometry(0.65, 18, 14);
    this.ballMats = [0xe63946, 0x2f80ed, 0xffd23f, 0x3ccf6e, 0xff922b].map((c) => std(c, 0.35, 0.05));
    this.build();
  }

  /* ---------------- the model ---------------- */

  build() {
    const tinBlue = std(0x2d8fd5), tinRed = std(0xe63946), gold = std(0xffc83d, 0.3, 0.7), dark = std(0x2b2d3a, 0.5, 0.3), white = std(0xffffff, 0.3, 0.05);
    this.flashMats = [tinBlue, tinRed, gold, dark];
    const rivet = (x, y, z, r = 0.11) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), gold); m.position.set(x, y, z); return m; };
    const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const cyl = (rt, rb, h, mat, seg = 20) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);

    const rig = new THREE.Group();
    this.group.add(rig);
    this.rig = rig;

    // legs on swinging hips
    this.legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(1.3 * side, 2.3, 0);
      const leg = cyl(0.75, 0.85, 2.2, tinBlue);
      leg.position.y = -1.1;
      const foot = cyl(1.25, 1.35, 0.55, tinRed, 24);
      foot.position.set(0, -2.02, 0.35);
      foot.scale.set(1, 1, 1.35);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), gold);
      knee.position.y = -0.9;
      hip.add(leg, foot, knee);
      rig.add(hip);
      this.legs.push(hip);
    }

    // torso
    const torso = new THREE.Group();
    this.torsoG = torso;
    const tb = box(4.2, 3.4, 3.0, tinBlue);
    tb.position.y = 3.9;
    const belt = box(4.4, 0.45, 3.2, tinRed);
    belt.position.y = 2.55;
    const buckle = box(0.9, 0.55, 0.15, gold);
    buckle.position.set(0, 2.55, 1.62);
    const panel = box(2.3, 1.7, 0.16, gold);
    panel.position.set(0, 4.15, 1.55);
    torso.add(tb, belt, buckle, panel);
    for (const [x, y] of [[-1.05, 4.85], [1.05, 4.85], [-1.05, 3.45], [1.05, 3.45]]) torso.add(rivet(x, y, 1.66));
    // the heart-lamp that shows how wound up he is
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x40d86a, emissive: 0x40d86a, emissiveIntensity: 1.1, roughness: 0.3 });
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), this.lampMat);
    this.lamp.scale.set(1, 1, 0.55);
    this.lamp.position.set(0, 4.15, 1.72);
    torso.add(this.lamp);
    // shoulders
    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), tinRed);
      pad.position.set(2.45 * side, 5.1, 0);
      torso.add(pad);
    }
    rig.add(torso);

    // head with hat, monocle and bobbing antenna
    const head = new THREE.Group();
    head.position.y = 0;
    this.headG = head;
    const neck = cyl(0.6, 0.7, 0.7, dark);
    neck.position.y = 5.85;
    const hb = box(2.9, 2.4, 2.6, tinRed);
    hb.position.y = 7.3;
    head.add(neck, hb);
    for (const side of [-1, 1]) {
      const bolt = cyl(0.3, 0.3, 0.5, gold, 12);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(1.65 * side, 7.3, 0);
      head.add(bolt);
    }
    // eyes: a white ball and a black pupil that follows you
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(0.72 * side, 7.55, 1.3);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), dark);
      pupil.position.z = 0.42;
      eye.add(ball, pupil);
      head.add(eye);
      this.eyes.push({ eye, pupil });
    }
    const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.07, 8, 24), gold);
    monocle.position.set(0.72, 7.55, 1.5);
    head.add(monocle);
    const chain = cyl(0.03, 0.03, 1.6, gold, 6);
    chain.position.set(1.4, 6.9, 1.4);
    chain.rotation.z = 0.35;
    head.add(chain);
    // a grille mouth
    const mouth = box(1.7, 0.5, 0.12, dark);
    mouth.position.set(0, 6.55, 1.32);
    head.add(mouth);
    for (let i = -2; i <= 2; i++) {
      const tooth = box(0.2, 0.4, 0.06, white);
      tooth.position.set(i * 0.32, 6.55, 1.4);
      head.add(tooth);
    }
    // antenna
    const ant = cyl(0.07, 0.07, 0.9, gold, 8);
    ant.position.set(-1.0, 8.9, 0);
    this.bulbMat = new THREE.MeshStandardMaterial({ color: 0xff5a5a, emissive: 0xff2a2a, emissiveIntensity: 1.0 });
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.bulbMat);
    this.bulb.position.set(-1.0, 9.45, 0);
    head.add(ant, this.bulb);
    rig.add(head);

    // top hat
    const hat = new THREE.Group();
    const crown = cyl(0.95, 1.05, 1.25, dark, 22);
    crown.position.y = 9.35;
    const brim = cyl(1.65, 1.65, 0.14, dark, 26);
    brim.position.y = 8.75;
    const band = cyl(1.07, 1.07, 0.3, tinRed, 22);
    band.position.y = 9.0;
    hat.add(crown, brim, band);
    hat.position.x = 0.5;
    hat.rotation.z = -0.12;
    this.hatG = hat;
    rig.add(hat);

    // arms on shoulder pivots; the hands are where balls come from
    this.arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(2.6 * side, 5.1, 0);
      const up = cyl(0.5, 0.55, 1.9, tinBlue, 16);
      up.position.y = -0.95;
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), gold);
      elbow.position.y = -1.9;
      const fore = cyl(0.55, 0.45, 1.7, tinRed, 16);
      fore.position.y = -2.75;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), gold);
      hand.position.y = -3.8;
      sh.add(up, elbow, fore, hand);
      sh.rotation.z = 0.12 * side;
      rig.add(sh);
      this.arms.push({ sh, hand, side });
    }

    // the great wind-up key
    const key = new THREE.Group();
    const shaft = cyl(0.22, 0.22, 1.5, gold, 10);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.75;
    const bar = box(3.2, 0.5, 0.3, gold);
    bar.position.z = -1.55;
    for (const side of [-1, 1]) {
      const lobe = cyl(0.8, 0.8, 0.3, gold, 20);
      lobe.rotation.x = Math.PI / 2;
      lobe.position.set(1.6 * side, 0, -1.55);
      key.add(lobe);
    }
    key.add(shaft, bar);
    key.position.set(0, 4.2, -1.5);
    this.keyG = key;
    rig.add(key);

    rig.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    // keep every mesh so we can free them all even after the robot has fallen apart
    this.meshes = [];
    rig.traverse((m) => { if (m.isMesh) this.meshes.push(m); });
    this.setEyes(false);

    // a thin red warning disc for stomps
    this.warnMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
    this.warn = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), this.warnMat);
    this.warn.rotation.x = -Math.PI / 2;
    this.warn.position.y = 0.06;
    this.group.add(this.warn);
  }

  setEyes(open) {
    this.eyes.forEach((e) => e.eye.scale.set(1, open ? 1 : 0.12, 1));
  }

  /* ---------------- combat helpers ---------------- */

  centers() {
    const p = this.group.position;
    return [
      { center: new THREE.Vector3(p.x, p.y + 4.0, p.z), radius: 2.9 },
      { center: new THREE.Vector3(p.x, p.y + 7.4, p.z), radius: 1.9 },
    ];
  }

  aimTargets() {
    return this.state === 'defeated' ? [] : this.centers();
  }

  // returns true if the rocket struck the boss
  checkRocket(pos, r) {
    if (this.state === 'defeated') return false;
    for (const c of this.centers()) {
      if (c.center.distanceTo(pos) < c.radius + r) {
        if (this.state === 'sleeping') { this.wake(); return true; }
        this.hit(pos);
        return true;
      }
    }
    return false;
  }

  wake() {
    if (this.state !== 'sleeping') return;
    const g = this.game;
    this.state = 'fight';
    this.setEyes(true);
    this.attackTimer = 2.2;
    this.stompTimer = 6;
    g.sound.roar();
    g.addShake(0.6);
    if (!g.armed) g.equipBazooka(true);
    g.ui.toast(`${BOSS_NAME} wakes up! Aim and fire — F, or the 🚀 button`);
    g.ui.setBoss({ show: true, name: BOSS_NAME, frac: 1 });
    g.sound.setMusicTempo(136);
  }

  hit(at) {
    const g = this.game;
    this.hp -= 1;
    this.flash = 1;
    this.stagger = 0.35;
    g.sound.bossHit();
    g.particles.puff(at.clone(), 18, 0xffd43b, 3);
    g.particles.sparkle(at.clone(), 20);
    g.addShake(0.35);
    g.ui.setBoss({ show: true, name: BOSS_NAME, frac: Math.max(0, this.hp / this.maxHp) });
    if (this.hp <= 0) { this.defeat(); return; }
    const newPhase = this.hp <= 4 ? 3 : this.hp <= 8 ? 2 : 1;
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.action = null;
      this.attackTimer = 1.6;
      this.stompTimer = newPhase === 2 ? 4 : 3;
      g.sound.roar();
      g.addShake(0.8);
      g.ui.toast(newPhase === 2 ? `${BOSS_NAME} is getting wound up! Watch the floor — jump his stomps!` : `${BOSS_NAME} is SPINNING UP! Triple balls!`);
    }
  }

  // the player has run out of hearts: take a little breather, forget the balls
  resetAfterDefeat() {
    this.balls.forEach((b) => this.group.parent && this.game.scene.remove(b.mesh));
    this.balls = [];
    this.clearShock();
    this.action = null;
    this.attackTimer = 3;
    // heal back up to the start of the current phase
    const floor = this.phase === 3 ? 4 : this.phase === 2 ? 8 : 12;
    this.hp = Math.max(this.hp, floor);
    this.game.ui.setBoss({ show: true, name: BOSS_NAME, frac: this.hp / this.maxHp });
  }

  clearShock() {
    if (this.shock) { this.game.scene.remove(this.shock.mesh); this.shock = null; }
    this.warnMat.opacity = 0;
  }

  /* ---------------- attacks ---------------- */

  handPos(i = 1) {
    const v = new THREE.Vector3();
    this.arms[i].hand.getWorldPosition(v);
    return v;
  }

  throwBalls() {
    const g = this.game;
    const from = this.handPos(1);
    const target = g.pos.clone().add(new THREE.Vector3(g.vel.x * 0.45, 0, g.vel.z * 0.45));
    const speed = this.phase === 1 ? 9 : this.phase === 2 ? 10.5 : 12;
    const angles = this.phase === 3 ? [-0.32, 0, 0.32] : [0];
    const base = Math.atan2(target.x - from.x, target.z - from.z);
    const dist = Math.hypot(target.x - from.x, target.z - from.z);
    const T = Math.max(0.4, dist / speed);
    const vy = (this.floorY + 0.8 - from.y + 0.5 * BALL_G * T * T) / T;
    for (const a of angles) {
      const mesh = new THREE.Mesh(this.ballGeo, this.ballMats[Math.floor(Math.random() * this.ballMats.length)]);
      mesh.castShadow = true;
      mesh.position.copy(from);
      this.game.scene.add(mesh);
      this.balls.push({
        mesh, vel: new THREE.Vector3(Math.sin(base + a) * speed, vy, Math.cos(base + a) * speed), life: 0, bounces: 0,
      });
    }
    this.game.sound.note(260, 0.15, 'square', 0.18, 0, 0.6);
  }

  startThrow() { this.action = { kind: 'throw', t: 0, thrown: false }; }

  startStomp() {
    this.action = { kind: 'stomp', t: 0, slammed: false };
    this.warnMat.opacity = 0.35;
    if (!this.stompWarned) { this.stompWarned = true; this.game.ui.toast('He is going to STOMP — jump when the ring reaches you!'); }
  }

  slam() {
    const g = this.game;
    g.sound.stomp();
    g.addShake(1.0);
    g.particles.puff(new THREE.Vector3(this.group.position.x, this.floorY + 0.3, this.group.position.z), 26, 0xffffff, 4);
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1, 56),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(this.group.position.x, this.floorY + 0.12, this.group.position.z);
    g.scene.add(mesh);
    this.shock = { mesh, r: 1.5, hit: false, cx: this.group.position.x, cz: this.group.position.z };
  }

  /* ---------------- per-frame ---------------- */

  update(dt) {
    this.t += dt;
    const g = this.game;
    const rig = this.rig;

    if (this.state === 'defeated') { this.updateDebris(dt); return; }

    // flash + stagger
    this.flash = Math.max(0, this.flash - dt * 3.5);
    this.stagger = Math.max(0, this.stagger - dt);
    this.flashMats.forEach((m) => { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = this.flash * 0.85; });

    const frac = Math.max(0, this.hp / this.maxHp);
    this.lampMat.color.setHSL(0.33 * frac, 0.8, 0.5);
    this.lampMat.emissive.copy(this.lampMat.color);
    const pulse = 1 + Math.sin(this.t * (3 + (1 - frac) * 7)) * 0.12;
    this.lamp.scale.set(pulse, pulse, 0.55);
    this.bulbMat.emissiveIntensity = 0.6 + Math.sin(this.t * 6) * 0.4;

    // the key turns, and winds down as he takes damage
    const sleeping = this.state === 'sleeping';
    this.keyG.rotation.z += dt * (sleeping ? 0.4 : 1.2 + frac * 2.2);
    this.legs.forEach((l) => { l.rotation.x *= 0.9; });

    if (sleeping) {
      rig.position.y = Math.sin(this.t * 1.4) * 0.06;
      rig.rotation.z = Math.sin(this.t * 0.7) * 0.02;
      const p = g.pos, a = this.arena;
      const inside = Math.hypot(p.x - a.center.x, p.z - a.center.z) < a.radius + 0.5 && p.y > this.floorY - 1.5;
      if (inside) this.wake();
      return;
    }

    // strafe along the back of the arena, facing the player
    const speed = this.phase === 1 ? 0.5 : this.phase === 2 ? 0.7 : 0.95;
    const slow = this.action && this.action.kind === 'stomp' ? 0.2 : 1;
    this.moveX = this.moveX + dt * speed * slow;
    const targetX = this.home.x + Math.sin(this.moveX) * 8;
    const dx = targetX - this.group.position.x;
    this.group.position.x += dx * Math.min(1, dt * 3);
    const walk = Math.sin(this.t * 6);
    this.legs[0].rotation.x = walk * Math.min(0.5, Math.abs(dx) * 1.2);
    this.legs[1].rotation.x = -walk * Math.min(0.5, Math.abs(dx) * 1.2);
    const want = Math.atan2(g.pos.x - this.group.position.x, g.pos.z - this.group.position.z);
    let diff = want - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += THREE.MathUtils.clamp(diff, -0.8, 0.8) * Math.min(1, dt * 3);
    rig.position.y = Math.abs(Math.sin(this.t * 3)) * 0.12;
    rig.rotation.z = Math.sin(this.t * 3) * 0.025 * (this.phase);

    // pupils follow the player
    const local = new THREE.Vector3(g.pos.x, g.pos.y + 1, g.pos.z);
    this.group.worldToLocal(local);
    const look = new THREE.Vector2(local.x, local.y - 7.5).normalize().multiplyScalar(0.17);
    this.eyes.forEach((e) => { e.pupil.position.x = look.x; e.pupil.position.y = look.y; });

    // arms hang and sway unless an attack is using them
    this.arms[0].sh.rotation.x = Math.sin(this.t * 3 + 1) * 0.12;
    this.arms[1].sh.rotation.x = Math.sin(this.t * 3) * 0.12;

    // ----- attack state machine -----
    if (!this.action) {
      this.attackTimer -= dt;
      if (this.phase >= 2) this.stompTimer -= dt;
      if (this.phase >= 2 && this.stompTimer <= 0 && this.stagger <= 0) this.startStomp();
      else if (this.attackTimer <= 0 && this.stagger <= 0) this.startThrow();
    } else if (this.action.kind === 'throw') {
      const a = this.action; a.t += dt;
      const arm = this.arms[1].sh;
      if (a.t < 0.7) arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, -2.5, Math.min(1, dt * 9));
      else {
        if (!a.thrown) { a.thrown = true; this.throwBalls(); }
        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, 0.5, Math.min(1, dt * 14));
      }
      if (a.t > 1.1) {
        this.action = null;
        this.attackTimer = this.phase === 1 ? 3.0 : this.phase === 2 ? 2.4 : 2.7;
      }
    } else if (this.action.kind === 'stomp') {
      const a = this.action; a.t += dt;
      this.warnMat.opacity = 0.2 + Math.abs(Math.sin(a.t * 10)) * 0.3;
      if (a.t < 1.0) {
        this.legs[0].rotation.x = -0.9;
        rig.position.y += 0.35 * Math.min(1, a.t * 2);
      } else {
        if (!a.slammed) { a.slammed = true; this.warnMat.opacity = 0; this.slam(); }
        rig.position.y = -0.2;
        this.legs[0].rotation.x = 0.2;
      }
      if (a.t > 1.6) {
        this.action = null;
        this.stompTimer = this.phase === 2 ? 8 : 5.5;
      }
    }

    // stagger: rock back and squash
    const s = this.stagger / 0.35;
    rig.rotation.x = -0.14 * s;
    this.group.scale.set(1 + 0.05 * s, 1 - 0.07 * s, 1 + 0.05 * s);

    this.updateBalls(dt);
    this.updateShock(dt);
  }

  updateBalls(dt) {
    const g = this.game;
    const a = this.arena;
    for (const b of this.balls) {
      b.life += dt;
      b.vel.y -= BALL_G * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 5; b.mesh.rotation.z += dt * 4;
      const floor = this.floorY + 0.65;
      if (b.mesh.position.y < floor && b.vel.y < 0) {
        b.mesh.position.y = floor;
        b.vel.y = Math.max(4.5, -b.vel.y * 0.72);
        b.vel.x *= 0.93; b.vel.z *= 0.93;
        b.bounces++;
      }
      // hits the player?
      if (!b.hit) {
        const c = g.pos.clone(); c.y += 0.8;
        if (c.distanceTo(b.mesh.position) < 1.25) {
          b.hit = true;
          g.hurtPlayer(b.mesh.position);
          b.dead = true;
          g.particles.puff(b.mesh.position.clone(), 12, 0xffffff, 2.2);
        }
      }
      if (b.life > 8 || b.bounces > 6 || Math.hypot(b.mesh.position.x - a.center.x, b.mesh.position.z - a.center.z) > a.radius + 6) b.dead = true;
    }
    this.balls = this.balls.filter((b) => {
      if (b.dead) g.scene.remove(b.mesh);
      return !b.dead;
    });
  }

  updateShock(dt) {
    const s = this.shock;
    if (!s) return;
    const g = this.game;
    s.r += dt * 10.5;
    s.mesh.scale.set(s.r, s.r, 1);
    s.mesh.material.opacity = Math.max(0, 0.85 - s.r / 22);
    const d = Math.hypot(g.pos.x - s.cx, g.pos.z - s.cz);
    const band = Math.max(0.8, s.r * 0.07);
    if (!s.hit && Math.abs(d - s.r) < band && g.pos.y - this.floorY < 0.7 && g.grounded) {
      s.hit = true;
      g.hurtPlayer(new THREE.Vector3(s.cx, g.pos.y, s.cz));
    }
    if (s.r > this.arena.radius + 4) this.clearShock();
  }

  /* ---------------- defeat ---------------- */

  defeat() {
    const g = this.game;
    this.state = 'defeated';
    this.hp = 0;
    this.balls.forEach((b) => g.scene.remove(b.mesh));
    this.balls = [];
    this.clearShock();
    this.group.scale.set(1, 1, 1);
    this.rig.rotation.set(0, 0, 0);
    g.ui.setBoss({ show: true, name: BOSS_NAME, frac: 0 });
    g.sound.roar();
    g.sound.boom();
    g.addShake(1.2);
    g.ui.toast(`${BOSS_NAME} is all wound down!`);

    // the whole robot falls to pieces, one toy part at a time
    const parts = [this.headG, this.hatG, this.torsoG, this.keyG, ...this.legs, ...this.arms.map((a) => a.sh)];
    this.debris = { t: 0, called: false, parts: [] };
    parts.forEach((p, i) => {
      g.scene.attach(p);
      const out = new THREE.Vector3(p.position.x - this.group.position.x, 0, p.position.z - this.group.position.z);
      if (out.lengthSq() < 0.01) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      out.normalize();
      this.debris.parts.push({
        p, vel: new THREE.Vector3(out.x * (3 + Math.random() * 4), 9 + Math.random() * 7, out.z * (3 + Math.random() * 4)),
        spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
        delay: i * 0.12, started: false,
      });
    });
    g.particles.confetti(this.group.position.clone().setY(this.floorY + 5), 160);
  }

  updateDebris(dt) {
    const d = this.debris;
    if (!d) return;
    const g = this.game;
    d.t += dt;
    for (const part of d.parts) {
      if (d.t < part.delay) continue;
      if (!part.started) {
        part.started = true;
        g.particles.puff(part.p.position.clone(), 14, 0xffd43b, 3);
        g.sound.note(200 + Math.random() * 300, 0.15, 'square', 0.15, 0, 0.5);
      }
      part.vel.y -= 26 * dt;
      part.p.position.addScaledVector(part.vel, dt);
      part.p.rotation.x += part.spin.x * dt; part.p.rotation.y += part.spin.y * dt; part.p.rotation.z += part.spin.z * dt;
      if (part.p.position.y < this.floorY + 0.8 && part.vel.y < 0) {
        part.p.position.y = this.floorY + 0.8;
        part.vel.y *= -0.35; part.vel.x *= 0.75; part.vel.z *= 0.75; part.spin.multiplyScalar(0.7);
      }
      if (d.t > 3.8) {
        const k = Math.max(0, 1 - (d.t - 3.8) / 0.8);
        part.p.scale.setScalar(k);
      }
    }
    if (d.t > 3.0 && !d.called) {
      d.called = true;
      g.onBossDefeated();
    }
    if (d.t > 4.8) { this.disposeDebris(); }
  }

  disposeDebris() {
    if (!this.debris) return;
    this.debris.parts.forEach((x) => this.game.scene.remove(x.p));
    this.debris = null;
  }

  dispose() {
    const g = this.game;
    this.balls.forEach((b) => g.scene.remove(b.mesh));
    this.clearShock();
    this.disposeDebris();
    g.scene.remove(this.group);
    const seen = new Set();
    [...this.meshes, this.warn].forEach((n) => {
      if (n.geometry) n.geometry.dispose();
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach((m) => { if (m && !seen.has(m)) { seen.add(m); m.dispose(); } });
    });
    this.ballGeo.dispose();
    this.ballMats.forEach((m) => m.dispose());
  }
}
