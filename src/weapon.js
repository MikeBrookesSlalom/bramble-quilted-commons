import * as THREE from 'three';

/* ------------------------------------------------------------------
   The toy bazooka. Fires soft foam rockets along the camera's line of
   sight, with a generous aim-assist so a tablet player doesn't need
   a sniper's eye: if the crosshair is anywhere near the boss (or a
   balloon), the rocket flies at it.
------------------------------------------------------------------ */

const SPEED = 30;
const COOLDOWN = 0.5;
const LIFETIME = 3.0;

export class Weapon {
  constructor(game) {
    this.game = game;
    this.rockets = [];
    this.cooldown = 0;
    const std = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 });
    this.geo = {
      body: new THREE.CylinderGeometry(0.13, 0.13, 0.55, 12),
      nose: new THREE.ConeGeometry(0.13, 0.28, 12),
      fin: new THREE.BoxGeometry(0.03, 0.2, 0.16),
      glow: new THREE.SphereGeometry(0.2, 10, 8),
    };
    this.mat = {
      body: std(0xffd43b), nose: std(0xe63946), fin: std(0xffffff),
      glow: new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    };
    this.tmp = { dir: new THREE.Vector3(), origin: new THREE.Vector3(), muzzle: new THREE.Vector3(), aim: new THREE.Vector3(), v: new THREE.Vector3() };
  }

  makeRocket() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.geo.body, this.mat.body);
    body.rotation.x = Math.PI / 2;
    const nose = new THREE.Mesh(this.geo.nose, this.mat.nose);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 0.4;
    g.add(body, nose);
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(this.geo.fin, this.mat.fin);
      fin.position.z = -0.22;
      fin.rotation.z = (i / 3) * Math.PI * 2;
      fin.translateY(0.12);
      g.add(fin);
    }
    const glow = new THREE.Mesh(this.geo.glow, this.mat.glow);
    glow.position.z = -0.36;
    glow.scale.set(1, 1, 1.8);
    g.add(glow);
    g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    return g;
  }

  // where should a rocket aim? The camera sits above and behind the bear and
  // looks down at it, so the crosshair can't be a true 3D ray. Instead the
  // rocket flies where the camera is *heading* (its horizontal direction),
  // and snaps onto any target roughly in that line, whatever its height.
  aimPoint() {
    const { dir, origin, aim, v } = this.tmp;
    const game = this.game;
    game.camera.getWorldDirection(dir);
    const cy = dir.y;
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    origin.copy(game.pos).y += 1.3;
    let best = null, bestLat = Infinity;
    for (const t of game.aimTargets()) {
      v.copy(t.center).sub(origin);
      const along = v.x * dir.x + v.z * dir.z;
      if (along < 2) continue;
      const lat = Math.abs(v.x * dir.z - v.z * dir.x);
      const reach = t.radius * 1.5 + 1.2;
      if (lat < reach && lat < bestLat) { bestLat = lat; best = t; }
    }
    if (best) { aim.copy(best.center); return aim; }
    // nothing in line: fire roughly level, tilted only a touch by the camera
    const pitch = Math.max(-0.02, Math.min(0.35, -cy * 0.2));
    aim.copy(origin).addScaledVector(dir, 60);
    aim.y += pitch * 60;
    return aim;
  }

  tryFire() {
    if (this.cooldown > 0) return false;
    const game = this.game;
    const { muzzle, dir } = this.tmp;
    const ud = game.bear.userData;
    if (ud.muzzle) ud.muzzle.getWorldPosition(muzzle);
    else muzzle.copy(game.pos).add(new THREE.Vector3(0, 1.2, 0));
    const aim = this.aimPoint();
    dir.copy(aim).sub(muzzle).normalize();

    const rocket = this.makeRocket();
    rocket.position.copy(muzzle);
    rocket.lookAt(muzzle.clone().add(dir));
    game.scene.add(rocket);
    this.rockets.push({ group: rocket, pos: muzzle.clone(), vel: dir.clone().multiplyScalar(SPEED), life: 0 });
    this.cooldown = COOLDOWN;
    game.particles.puff(muzzle.clone(), 8, 0xfff0d0, 1.6);
    game.sound.fire();
    return { dir: dir.clone() };
  }

  explode(r, quiet = false) {
    const game = this.game;
    game.particles.puff(r.pos.clone(), 22, 0xffd43b, 3.2);
    game.particles.puff(r.pos.clone(), 14, 0xff6b6b, 2.4);
    game.particles.sparkle(r.pos.clone(), 18);
    if (!quiet) game.sound.boom();
    game.scene.remove(r.group);
    r.dead = true;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const game = this.game;
    for (const r of this.rockets) {
      r.life += dt;
      r.vel.y -= 3 * dt;
      r.pos.addScaledVector(r.vel, dt);
      r.group.position.copy(r.pos);
      r.group.lookAt(this.tmp.v.copy(r.pos).add(r.vel));
      if (Math.random() < 0.9) {
        game.particles.spawn(r.pos.clone(), new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6),
          Math.random() > 0.5 ? 0xffffff : 0xffb347, 0.45, 0.2, 0, 0);
      }

      if (game.boss && game.boss.checkRocket(r.pos, 0.35)) { this.explode(r); continue; }
      let popped = false;
      for (const t of game.world.targets || []) {
        if (t.popped) continue;
        if (t.group.position.distanceTo(r.pos) < t.r + 0.35) { game.popBalloon(t); popped = true; break; }
      }
      if (popped) { this.explode(r, true); continue; }
      // thump into any platform
      let hitSolid = false;
      for (const col of game.world.colliders) {
        if (col.bounce || !game.overlapsXZ(col, r.pos.x, r.pos.z)) continue;
        const half = game.colHalfY(col);
        if (r.pos.y < col.pos.y + half && r.pos.y > col.pos.y - half) { hitSolid = true; break; }
      }
      if (hitSolid || r.life > LIFETIME || r.pos.y < -20) this.explode(r, r.life > LIFETIME);
    }
    this.rockets = this.rockets.filter((r) => !r.dead);
  }

  clear() {
    for (const r of this.rockets) this.game.scene.remove(r.group);
    this.rockets = [];
  }

  dispose() {
    this.clear();
    Object.values(this.geo).forEach((g) => g.dispose());
    Object.values(this.mat).forEach((m) => m.dispose());
  }
}
