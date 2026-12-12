import * as THREE from 'three';
import { World } from './level.js';
import { createBear, animateBear, bearLandSquash } from './bear.js';
import { findCharacter } from './characters.js';
import { getSelected, setSelected, addCurrency, unlock, getUnlocked, getBest, setBest } from './progress.js';
import { skyTexture, nightSkyTexture, autumnSkyTexture, toySkyTexture, speedSkyTexture } from './textures.js';
import { Weapon } from './weapon.js';
import { Boss, BOSS_NAME } from './boss.js';
import { LeafField } from './leaves.js';
import { Particles } from './particles.js';
import { Sound } from './sound.js';

const GRAVITY = 30;
const FALL_GRAVITY = 46;
const JUMP_V = 13.2;
const FLUTTER_V = 10.6;
const HOVER_GRAVITY = 8;   // gentle sink while the flutter hover is active
const HOVER_TIME = 0.95;   // seconds of hover after a flutter
const MAX_SPEED = 7.2;
const ACCEL_GROUND = 52;
const ACCEL_AIR = 26;
const FRICTION = 14;
const PLAYER_R = 0.42;
const PLAYER_H = 1.55;

// the Zipper Speedway plays by different rules: you build up momentum
// (the "flow" meter) and your top speed climbs with it
const RUN_BASE = 22;        // cruising top speed
const RUN_BONUS = 12;       // extra top speed at full flow
const RUN_ACCEL = 42;
const RUN_ACCEL_AIR = 22;
const RUN_FRICTION = 2.2;   // you coast a long way when you let go
const RUN_STEER = 4.6;      // how fast you can carve a turn without losing speed
const RUN_OVERSPEED_DECAY = 11;

// per-level metadata: spawn point, display name, and the spool reward
// formula for finishing it
export const LEVELS = {
  1: {
    name: 'The Quilted Commons',
    spawn: [0, 0.2, 6],
    reward: (collected) => 20 + collected * 5,
  },
  2: {
    name: 'The Midnight Mending Loft',
    spawn: [0, 0.2, 6],
    reward: (collected) => 60 + collected * 8,
  },
  3: {
    name: 'The Great Autumn Oak',
    spawn: [0, 0.2, 6],
    reward: (collected) => 110 + collected * 12,
  },
  4: {
    name: 'The Grand Toybox',
    spawn: [0, 0.2, 6],
    reward: (collected) => 220 + collected * 15,
  },
  5: {
    name: 'The Zipper Speedway',
    spawn: [0, 0.2, 6],
    tempo: 152,
    speedrun: true,
    medals: { gold: 65, silver: 85, bronze: 115 },   // seconds
    reward: (collected) => 260 + collected * 10,
  },
};
export const LAST_LEVEL = 5;
const MAX_HEARTS = 3;

export class Game {
  constructor(canvas, ui) {
    this.ui = ui;
    this.clock = new THREE.Clock();
    this.time = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    // the TV app starts at 1x and scales itself up/down to hold a smooth frame rate
    const maxRatio = window.AndroidPad ? 1 : Math.min(devicePixelRatio, 2);
    this.quality = { ratio: maxRatio, max: maxRatio, ema: 1 / 60, cool: 3 };
    this.renderer.setPixelRatio(maxRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    const sky = skyTexture();
    this.scene.background = sky;
    this.sky = sky;
    this.scene.fog = new THREE.FogExp2(0xe4eef5, 0.0028);

    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 600);
    this.setupLights();

    this.levelNumber = 1;
    this.world = new World(this.scene, this.levelNumber);
    this.applyWorldEnvMap();
    this.particles = new Particles(this.scene);
    this.sound = new Sound();

    this.skin = findCharacter(getSelected());
    this.bear = createBear(this.skin);
    this.leaves = null;
    this.trailAcc = 0;
    this.windWarned = false;
    this.scene.add(this.bear);

    this.pos = new THREE.Vector3(0, 0.2, 6);
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;
    this.grounded = false;
    this.groundCol = null;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.canFlutter = true;
    this.cutJump = false;
    this.flutterTimer = 0;
    this.idleTimer = 0;
    this.hasMoveInput = false;
    this.respawnPos = this.pos.clone();
    this.collected = 0;
    this.won = false;
    this.winTime = 0;
    this.started = false;
    this.armed = false;
    this.weapon = null;
    this.boss = null;
    this.hearts = MAX_HEARTS;
    this.invuln = 0;
    this.shake = 0;
    this.aimHold = 0;       // seconds the bear keeps facing the crosshair after firing
    this.lastLook = -99;    // last time the player dragged the camera
    this.heartsShown = false;
    this.speedrun = false;  // level 5: sprint physics, timer, speed camera
    this.flow = 0;          // 0..1 momentum meter that raises top speed
    this.run = { started: false, t: 0 };
    this.fovKick = 0;
    this.camExtra = 0;
    this.rail = null;       // loop / tube currently being run around
    this.railS = 0;
    this.railSpeed = 0;
    this.railFrame = null;

    this.yaw = 0;          // camera behind the bear, looking down the level
    this.pitch = 0.22;
    this.dist = 8.5;
    this.camPos = new THREE.Vector3(0, 4, 14);
    this.camLook = new THREE.Vector3();

    this.keys = new Set();
    this.touchAxis = { x: 0, z: 0 };   // virtual joystick, -1..1 per axis
    this.padAxis = { x: 0, z: 0 };     // gamepad left stick, same convention
    this.bindInput(canvas);
    this.onResize();
    addEventListener('resize', () => this.onResize());

    this.ui.setTotal(this.world.buttons.length);
    this.ui.setCount(0);
  }

  setupLights() {
    const sun = new THREE.DirectionalLight(0xfff6e8, 2.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 34;
    sun.shadow.camera.left = -s;
    sun.shadow.camera.right = s;
    sun.shadow.camera.top = s;
    sun.shadow.camera.bottom = -s;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;

    const hemi = new THREE.HemisphereLight(0xdff0ff, 0xf3ddc4, 0.95);
    this.scene.add(hemi);
    this.hemi = hemi;
    const fill = new THREE.DirectionalLight(0xd8ecff, 0.45);
    fill.position.set(-12, 8, -14);
    this.scene.add(fill);
    this.fill = fill;
  }

  // only the metalware reflects the sky — the fabrics stay matte
  applyWorldEnvMap() {
    for (const key of ['metal', 'gold', 'moonMetal']) {
      const m = this.world.mat[key];
      if (!m) continue;
      m.envMap = this.sky;
      m.envMapIntensity = 0.9;
      m.needsUpdate = true;
    }
  }

  // day for level 1, moonlit for level 2 — swaps sky, fog and lighting
  applyLevelTheme(levelNumber) {
    // every theme builds a fresh sky — free the old one (and the GPU copies
    // three.js derived from it) so repeated level swaps don't pile up
    if (this.sky) this.sky.dispose();
    if (levelNumber === 2) {
      const sky = nightSkyTexture();
      this.scene.background = sky;
      this.sky = sky;
      this.scene.fog = new THREE.FogExp2(0x1c2044, 0.0026);
      this.sun.color.set(0xbcd0ff);
      this.sun.intensity = 1.15;
      this.hemi.color.set(0x8fa8e0);
      this.hemi.groundColor.set(0x3a3560);
      this.hemi.intensity = 0.55;
      this.fill.color.set(0x6a7fd0);
      this.fill.intensity = 0.4;
      this.renderer.toneMappingExposure = 0.92;
    } else if (levelNumber === 3) {
      // golden hour in an autumn meadow
      const sky = autumnSkyTexture();
      this.scene.background = sky;
      this.sky = sky;
      this.scene.fog = new THREE.FogExp2(0xf3d3a2, 0.0026);
      this.sun.color.set(0xffd49a);
      this.sun.intensity = 2.3;
      this.hemi.color.set(0xffe2b4);
      this.hemi.groundColor.set(0xb8683a);
      this.hemi.intensity = 0.9;
      this.fill.color.set(0xffbe82);
      this.fill.intensity = 0.42;
      this.renderer.toneMappingExposure = 1.08;
    } else if (levelNumber === 5) {
      // a blazing sunset over the speedway
      const sky = speedSkyTexture();
      this.scene.background = sky;
      this.sky = sky;
      this.scene.fog = new THREE.FogExp2(0xf4a6b8, 0.0016);
      this.sun.color.set(0xffb98a);
      this.sun.intensity = 2.3;
      this.hemi.color.set(0xffd0e6);
      this.hemi.groundColor.set(0x8f5aa8);
      this.hemi.intensity = 0.95;
      this.fill.color.set(0x9a7bff);
      this.fill.intensity = 0.5;
      this.renderer.toneMappingExposure = 1.05;
    } else if (levelNumber === 4) {
      // a bright, primary-coloured playroom
      const sky = toySkyTexture();
      this.scene.background = sky;
      this.sky = sky;
      this.scene.fog = new THREE.FogExp2(0xcfe6ff, 0.0022);
      this.sun.color.set(0xfff4dc);
      this.sun.intensity = 2.2;
      this.hemi.color.set(0xe6f2ff);
      this.hemi.groundColor.set(0xf6e1c3);
      this.hemi.intensity = 1.0;
      this.fill.color.set(0xdcecff);
      this.fill.intensity = 0.5;
      this.renderer.toneMappingExposure = 1.1;
    } else {
      const sky = skyTexture();
      this.scene.background = sky;
      this.sky = sky;
      this.scene.fog = new THREE.FogExp2(0xe4eef5, 0.0028);
      this.sun.color.set(0xfff6e8);
      this.sun.intensity = 2.0;
      this.hemi.color.set(0xdff0ff);
      this.hemi.groundColor.set(0xf3ddc4);
      this.hemi.intensity = 0.95;
      this.fill.color.set(0xd8ecff);
      this.fill.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.06;
    }
    this.applyWorldEnvMap();
  }

  // tear down every mesh in a World so its geometries/materials/textures
  // don't linger in GPU memory once we swap levels
  disposeWorld(world) {
    const seen = new Set();
    world.group.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (seen.has(m)) return;
          seen.add(m);
          m.map?.dispose();
          m.bumpMap?.dispose();
          m.dispose();
        });
      }
    });
    this.scene.remove(world.group);
  }

  // swap to a different level in place — used by the win screen's
  // "Continue to Level 2" / "Start over" choices
  loadLevel(levelNumber) {
    this.disposeWorld(this.world);
    this.levelNumber = levelNumber;
    this.world = new World(this.scene, levelNumber);
    this.applyLevelTheme(levelNumber);

    // autumn leaves only blow in level 3
    if (this.leaves) { this.leaves.dispose(); this.leaves = null; }
    if (levelNumber === 3) this.leaves = new LeafField(this.scene, 240);
    this.windWarned = false;

    // the boss fight (and the bazooka) only exist in level 4
    if (this.weapon) { this.weapon.dispose(); this.weapon = null; }
    if (this.boss) { this.boss.dispose(); this.boss = null; }
    this.armed = false;
    this.hearts = MAX_HEARTS;
    this.invuln = 0;
    this.shake = 0;
    this.aimHold = 0;
    this.heartsShown = false;
    this.bear.userData.bazooka && (this.bear.userData.bazooka.visible = false);
    this.sound.setMusicTempo(LEVELS[levelNumber].tempo || 112);
    this.speedrun = !!LEVELS[levelNumber].speedrun;
    this.flow = 0;
    this.rail = null;
    this.railFrame = null;
    this.bear.rotation.set(0, 0, 0);
    this.camera.up.set(0, 1, 0);
    this.run = { started: false, t: 0 };
    this.fovKick = 0;
    this.camExtra = 0;
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.ui.setRun({ show: this.speedrun, time: 0, speed: 0, best: this.speedrun ? getBest(levelNumber) : null });
    if (this.speedrun) setTimeout(() => { if (this.levelNumber === levelNumber && !this.run.started) this.ui.toast('Hold forward to build speed — hit the arrow pads!'); }, 3200);
    this.ui.setBoss({ show: false });
    this.ui.setHearts({ show: false, n: MAX_HEARTS });
    this.ui.setArmed(false);
    if (levelNumber === 4 && this.world.arena) {
      this.weapon = new Weapon(this);
      this.boss = new Boss(this, this.world.arena);
    }

    const level = LEVELS[levelNumber];
    this.pos.set(...level.spawn);
    this.vel.set(0, 0, 0);
    this.facing = Math.PI;
    this.grounded = false;
    this.groundCol = null;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.canFlutter = true;
    this.cutJump = false;
    this.flutterTimer = 0;
    this.idleTimer = 0;
    this.respawnPos = this.pos.clone();
    this.collected = 0;
    this.won = false;
    this.winTime = 0;

    this.yaw = 0;
    this.pitch = 0.22;
    this.dist = 8.5;
    this.camPos.set(this.pos.x, this.pos.y + 4, this.pos.z + 8);

    this.ui.setTotal(this.world.buttons.length);
    this.ui.setCount(0);
  }

  /* ---------------- input ---------------- */

  bindInput(canvas) {
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpBuffer = 0.16;
      if (e.code === 'KeyR') this.respawn();
      if (e.code === 'KeyF' || e.code === 'Enter') this.pressFire();
      this.ui.hideHintOnce();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // One finger drags the camera; two fingers pinch to zoom. Mouse still
    // requests pointer lock so desktop players get frictionless look-around;
    // touch never does, since iPadOS doesn't support it and it isn't needed
    // — the on-screen joystick and jump button live in their own DOM layer
    // above the canvas, so their touches never reach these handlers at all.
    const pointers = new Map();
    let pinchStartDist = null, pinchStartCamDist = null;
    const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    canvas.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // capture can throw in edge cases (already-released pointer, some
      // iOS Safari timing quirks) — never let that skip the state below
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      if (e.pointerType === 'mouse' && this.started && document.pointerLockElement !== canvas) {
        const req = canvas.requestPointerLock?.();
        if (req && req.catch) req.catch(() => {});
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchStartDist = dist2(a, b);
        pinchStartCamDist = this.dist;
      }
    });
    const endPointer = (e) => {
      pointers.delete(e.pointerId);
      try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
      if (pointers.size < 2) pinchStartDist = null;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    addEventListener('pointermove', (e) => {
      const locked = document.pointerLockElement === canvas;
      if (locked) {
        this.lastLook = this.time;
        this.yaw -= e.movementX * 0.0032;
        this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * 0.0026, -0.5, 1.05);
        return;
      }
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const cur = { x: e.clientX, y: e.clientY };

      if (pointers.size === 2) {
        pointers.set(e.pointerId, cur);
        const [a, b] = [...pointers.values()];
        if (pinchStartDist) {
          const d = dist2(a, b);
          this.dist = THREE.MathUtils.clamp(pinchStartCamDist * (pinchStartDist / d), 4.5, 16);
        }
        return;
      }

      pointers.set(e.pointerId, cur);
      this.lastLook = this.time;
      this.yaw -= (cur.x - prev.x) * 0.0032;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (cur.y - prev.y) * 0.0026, -0.5, 1.05);
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.008, 4.5, 16);
    }, { passive: false });
  }

  // driven by the on-screen joystick — x is left/right, z is forward/back
  setMoveAxis(x, z) {
    this.touchAxis.x = Math.abs(x) < 0.08 ? 0 : x;
    this.touchAxis.z = Math.abs(z) < 0.08 ? 0 : z;
  }

  // gamepad right stick: swing the camera like dragging with a finger
  padLook(dx, dy, dt) {
    if (!dx && !dy) return;
    this.lastLook = this.time;
    this.yaw -= dx * dt * 2.8;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * dt * 1.8, -0.5, 1.05);
  }

  pressJump() {
    this.keys.add('Space');
    this.jumpBuffer = 0.16;
    this.ui.hideHintOnce();
  }

  // fire the toy bazooka (F / Enter / the on-screen rocket button)
  pressFire() {
    if (!this.armed || !this.weapon || this.won) return;
    const shot = this.weapon.tryFire();
    if (shot) {
      this.bear.userData.recoil = 1;
      this.aimHold = 0.45;
      this.facing = Math.atan2(shot.dir.x, shot.dir.z);
      this.ui.hideHintOnce();
    }
  }

  equipBazooka(auto = false) {
    if (this.armed) return;
    this.armed = true;
    if (this.bear.userData.bazooka) this.bear.userData.bazooka.visible = true;
    this.ui.setArmed(true);
    this.sound.pickup();
    this.ui.toast(auto
      ? 'Here — take the toy bazooka! Aim with the camera, fire with F or the 🚀 button.'
      : 'You got the TOY BAZOOKA! Aim with the camera, fire with F or the 🚀 button — pop a balloon!');
  }

  aimTargets() {
    const out = [];
    if (this.boss) out.push(...this.boss.aimTargets());
    for (const t of this.world.targets || []) {
      if (!t.popped) out.push({ center: t.group.position, radius: t.r });
    }
    return out;
  }

  popBalloon(t) {
    t.popped = true;
    t.group.visible = false;
    t.respawnAt = this.time + 9;
    this.particles.confetti(t.group.position.clone(), 26);
    this.sound.pop();
  }

  addShake(a) { this.shake = Math.min(1.4, this.shake + a); }

  // a bouncy ball or stomp shockwave connects: lose a heart, get bumped away
  hurtPlayer(src) {
    if (this.invuln > 0 || this.won) return;
    this.hearts -= 1;
    this.invuln = 1.7;
    this.sound.hurt();
    this.addShake(0.5);
    const away = new THREE.Vector3(this.pos.x - src.x, 0, this.pos.z - src.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    away.normalize();
    this.vel.set(away.x * 8, 8, away.z * 8);
    this.grounded = false;
    this.groundCol = null;
    this.particles.puff(this.pos.clone().setY(this.pos.y + 1), 10, 0xff8a8a, 2);
    this.ui.setHearts({ show: true, n: Math.max(0, this.hearts) });
    if (this.hearts <= 0) {
      this.ui.toast('Oh no, you got knocked out! Back to the arena door — try again!');
      this.hearts = MAX_HEARTS;
      this.invuln = 0;
      this.ui.setHearts({ show: true, n: this.hearts });
      this.respawn();
      if (this.boss) this.boss.resetAfterDefeat();
    }
  }

  releaseJump() {
    this.keys.delete('Space');
  }

  start() {
    this.started = true;
    this.sound.enable();
    this.clock.getDelta();
  }

  /* ---------------- collision ---------------- */

  // player is treated as an upright box of half-width PLAYER_R
  overlapsY(col, feet) {
    const top = col.pos.y + this.colHalfY(col);
    const bottom = col.pos.y - this.colHalfY(col);
    return feet < top - 0.001 && feet + PLAYER_H > bottom + 0.001;
  }

  colHalfY(col) {
    return col.type === 'box' ? col.half.y : col.height / 2;
  }

  overlapsXZ(col, x, z) {
    if (col.type === 'box') {
      return Math.abs(x - col.pos.x) < col.half.x + PLAYER_R &&
             Math.abs(z - col.pos.z) < col.half.z + PLAYER_R;
    }
    const dx = x - col.pos.x, dz = z - col.pos.z;
    const rr = col.radius + PLAYER_R;
    return dx * dx + dz * dz < rr * rr;
  }

  // Every platform is one-way: you sail up through it and land on top.
  // Nothing in this world blocks you sideways or bonks you on the head —
  // it keeps the climb forgiving for small hands.
  resolveVertical(prevFeet, wasGrounded) {
    const p = this.pos;
    let landed = null;
    for (const col of this.world.colliders) {
      if (!this.overlapsXZ(col, p.x, p.z)) continue;
      const top = col.pos.y + this.colHalfY(col);
      if (this.vel.y <= 0.001 && prevFeet >= top - 0.06 && p.y <= top + 0.001) {
        if (!landed || top > landed.top) landed = { col, top };
      }
    }

    // stay glued to a platform that is sinking beneath us
    if (!landed && wasGrounded && this.vel.y <= 0.01) {
      for (const col of this.world.colliders) {
        if (!this.overlapsXZ(col, p.x, p.z)) continue;
        const top = col.pos.y + this.colHalfY(col);
        if (p.y - 0.3 < top && p.y >= top - 0.45) {
          if (!landed || top > landed.top) landed = { col, top };
        }
      }
    }

    if (landed) {
      const impact = -this.vel.y;
      p.y = landed.top;
      const col = landed.col;
      if (col.bounce) {
        this.vel.y = col.bounce;
        this.grounded = false;
        this.groundCol = null;
        this.canFlutter = true;
        this.cutJump = false;
        this.flutterTimer = 0;
        this.particles.puff(p.clone(), 22, 0xffd9e6, 3.2);
        this.sound.boing();
        if (col.padCoil) col.padCoil.userData.squish = 1;
        return;
      }
      this.vel.y = 0;
      if (!this.grounded) this.onLand(impact);
      this.grounded = true;
      this.groundCol = col;
      this.coyote = 0.12;
      this.canFlutter = true;
      this.flutterTimer = 0;
    } else {
      this.grounded = false;
      this.groundCol = null;
    }
  }

  onLand(impact) {
    bearLandSquash(this.bear, impact);
    if (impact > 4) {
      this.particles.puff(this.pos.clone(), Math.min(16, 4 + impact), 0xfff3e4, 1.4);
      this.sound.land(impact);
    }
  }

  /* ---------------- per-frame ---------------- */

  update(dt) {
    this.time += dt;
    this.world.updateMovers(this.time);

    // carried along by whatever we are standing on
    if (this.grounded && this.groundCol?.mover) {
      this.pos.add(this.groundCol.mover.delta);
    }

    // conveyor belts drag whoever stands on them
    if (this.grounded && this.groundCol?.conveyor) {
      this.pos.x += this.groundCol.conveyor.x * dt;
      this.pos.z += this.groundCol.conveyor.z * dt;
    }

    this.handleMovement(dt);
    if (this.speedrun) this.updateRun(dt);
    this.handlePickups(dt);
    this.updateCombat(dt);
    this.updateProps(dt);
    this.particles.update(dt);

    const speed = Math.hypot(this.vel.x, this.vel.z);
    // idle emotes kick in once the bear has stood still, untouched, for a
    // couple of seconds — any input at all snaps it straight back to normal
    if (this.grounded && !this.hasMoveInput && this.jumpBuffer <= 0 && speed < 0.2) {
      this.idleTimer += dt;
    } else {
      this.idleTimer = 0;
    }
    this.bear.position.copy(this.pos);
    if (this.aimHold > 0) {
      this.aimHold -= dt;
    } else if (speed > 0.4) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, dt * 12);
    }
    this.bear.rotation.y = this.facing;
    // blink while invulnerable after a hit
    this.bear.visible = this.invuln <= 0 || Math.floor(this.time * 14) % 2 === 0;
    animateBear(this.bear, dt, { speed, grounded: this.grounded, vy: this.vel.y, time: this.time, idleTimer: this.idleTimer, hovering: this.flutterTimer > 0 });

    if (this.rail && this.railFrame) {
      // stand on the surface, whichever way up it is
      const f = this.railFrame;
      const right = new THREE.Vector3().crossVectors(f.n, f.t).normalize();
      const fwd = new THREE.Vector3().crossVectors(right, f.n).normalize();
      this.bear.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, f.n, fwd));
    }
    const fx = this.bear.userData.fx;
    if (fx && fx.trail) this.emitTrail(dt, fx.trail, speed);

    if (this.leaves) {
      const w = this.windNow(this.pos.y + 12);
      const breeze = 2.2 + (w ? w.gust * 7 : 0);
      const dir = this.world.wind ? this.world.wind.dir : [1, 0.2];
      this.leaves.update(dt, this.pos, { x: dir[0] * breeze, z: dir[1] * breeze }, w ? w.gust : 0);
      const here = this.windNow();
      if (here && here.h > 0.15 && !this.windWarned) {
        this.windWarned = true;
        this.ui.toast('Gusty up here — the wind nudges you in mid-air!');
      }
    }

    if (this.pos.y < this.respawnPos.y - 30 || this.pos.y < -20) this.respawn();

    this.updateCamera(dt);

    // keep the shadow frustum around the bear
    this.sun.position.set(this.pos.x + 20, this.pos.y + 34, this.pos.z + 18);
    this.sun.target.position.copy(this.pos);
    this.sun.target.updateMatrixWorld();
  }

  // dash pads, dash rings, the run clock and the speedometer
  updateRun(dt) {
    const w = this.world, p = this.pos;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    for (const b of w.boosts) {
      const rx = p.x - b.x, rz = p.z - b.z;
      const along = rx * b.dx + rz * b.dz, across = -rx * b.dz + rz * b.dx;
      if (Math.abs(along) < b.len / 2 + 0.3 && Math.abs(across) < b.w / 2 && Math.abs(p.y - b.y) < 1.6 && this.time - b.last > 0.35) {
        b.last = this.time;
        this.applyBoost(b.dx, b.dz, b.speed, b.up);
      }
    }
    for (const r of w.rings) {
      const rx = p.x - r.x, rz = p.z - r.z, ry = p.y + 0.8 - r.y;
      const along = rx * r.dx + rz * r.dz;
      const perp2 = rx * rx + rz * rz - along * along + ry * ry;
      if (Math.abs(along) < 1.6 && perp2 < r.r * r.r && this.time - r.last > 0.5) {
        r.last = this.time;
        this.applyBoost(r.dx, r.dz, r.speed, 0);
        this.particles.sparkle(new THREE.Vector3(r.x, r.y, r.z), 24);
      }
    }
    if (!this.rail) {
      for (const r of w.rails) {
        const dx = p.x - r.entry.x, dz = p.z - r.entry.z;
        if (Math.hypot(dx, dz) < 2.6 && Math.abs(p.y - r.entry.y) < 1.8 && this.time - r.last > 1.0 &&
            this.vel.x * r.dir.x + this.vel.z * r.dir.z > 5) {
          this.enterRail(r, Math.max(sp, r.minSpeed));
          break;
        }
      }
    }
    if (!this.won) {
      if (!this.run.started && sp > 2) this.run.started = true;
      if (this.run.started) this.run.t += dt;
    }
    this.fovKick = Math.max(0, this.fovKick - dt * 1.6);
    this.ui.setRun({ show: true, time: this.run.t, speed: sp, best: getBest(this.levelNumber), flow: this.flow });
  }

  // loops and tubes: glue the runner to the surface and slide along it
  enterRail(rail, speed) {
    this.rail = rail;
    this.railS = 0;
    this.railSpeed = Math.min(46, speed);
    this.jumpBuffer = 0;
    this.grounded = true;
    this.groundCol = null;
    this.canFlutter = true;
    this.flutterTimer = 0;
    this.yaw = Math.atan2(-rail.dir.x, -rail.dir.z);
    this.fovKick = 0.8;
    this.sound.boost();
    this.railStep(0);
  }

  railStep(dt) {
    const r = this.rail;
    this.railSpeed = Math.min(46, this.railSpeed + 3 * dt);
    this.railS += this.railSpeed * dt;
    if (this.railS >= r.length) { this.exitRail(); return; }
    const f = r.at(this.railS);
    this.railFrame = f;
    this.pos.copy(f.p);
    this.vel.copy(f.t).multiplyScalar(this.railSpeed);
    this.flow = Math.min(1, this.flow + dt / 1.5);
  }

  exitRail() {
    const r = this.rail;
    this.rail = null;
    this.railFrame = null;
    r.last = this.time;
    this.pos.copy(r.pts[r.pts.length - 1]);
    this.pos.y += 0.02;
    this.vel.set(r.dir.x * this.railSpeed, 0, r.dir.z * this.railSpeed);
    this.grounded = false;
    this.flow = Math.max(this.flow, 0.85);
    this.facing = Math.atan2(r.dir.x, r.dir.z);
    this.bear.rotation.set(0, this.facing, 0);
    this.fovKick = 0.6;
  }

  applyBoost(dx, dz, speed, up) {
    const along = this.vel.x * dx + this.vel.z * dz;
    const s = Math.max(speed, along);
    this.vel.x = dx * s;
    this.vel.z = dz * s;
    if (up) this.vel.y = Math.max(this.vel.y, up);
    this.flow = Math.max(this.flow, 0.75);
    this.fovKick = 1;
    this.addShake(0.35);
    this.sound.boost();
    this.particles.puff(this.pos.clone(), 14, 0xffe066, 2.4);
  }

  updateCombat(dt) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.weapon) this.weapon.update(dt);
    if (this.boss) {
      this.boss.update(dt);
      const fighting = this.boss.state === 'fight';
      if (fighting && !this.heartsShown) {
        this.heartsShown = true;
        this.ui.setHearts({ show: true, n: this.hearts });
      }
    }
    // the toy bazooka waits on the prize counter
    for (const g of this.world.gear || []) {
      if (g.taken) { continue; }
      g.group.rotation.y += dt * 1.4;
      g.group.position.y = g.pos.y + Math.sin(this.time * 2) * 0.2;
      if (g.pos.distanceTo(this.pos.clone().setY(this.pos.y + 1)) < 2.4) {
        g.taken = true;
        g.group.visible = false;
        this.particles.sparkle(g.pos.clone(), 30);
        this.equipBazooka(false);
      }
    }
  }

  // sprint physics: momentum, carving turns and long coasting
  runMovement(dt, wx, wz, mag) {
    const v = this.vel;
    const locked = this.won && this.time - this.winTime < 2.5;
    if (locked) mag = 0;
    const cap = RUN_BASE + RUN_BONUS * this.flow;
    const sp = Math.hypot(v.x, v.z);
    if (mag > 0) {
      const ux = wx / mag, uz = wz / mag;
      const aligned = sp > 0.5 && (v.x * ux + v.z * uz) / sp > 0.3;
      if (sp > cap * 1.02 && aligned) {
        // over the limit (a boost): carve the heading, bleed speed slowly
        const k = Math.min(1, dt * (this.grounded ? RUN_STEER : RUN_STEER * 0.6));
        let nx = v.x / sp + (ux - v.x / sp) * k, nz = v.z / sp + (uz - v.z / sp) * k;
        const nl = Math.hypot(nx, nz) || 1;
        const ns = Math.max(cap, sp - RUN_OVERSPEED_DECAY * dt);
        v.x = (nx / nl) * ns;
        v.z = (nz / nl) * ns;
      } else {
        const tx = ux * cap * Math.min(1, mag), tz = uz * cap * Math.min(1, mag);
        const ax = tx - v.x, az = tz - v.z, dl = Math.hypot(ax, az);
        const step = (this.grounded ? RUN_ACCEL : RUN_ACCEL_AIR) * dt;
        if (dl > step) { v.x += (ax / dl) * step; v.z += (az / dl) * step; } else { v.x = tx; v.z = tz; }
      }
      if (this.grounded && sp > cap * 0.8 && mag > 0.6) this.flow = Math.min(1, this.flow + dt / 1.8);
      else if (sp < cap * 0.4) this.flow = Math.max(0, this.flow - dt * 1.5);
      if (this.grounded && Math.random() < dt * 14 * (sp / cap)) this.particles.puff(this.pos.clone(), 1, 0xfff6ea, 0.8);
    } else if (this.grounded) {
      const damp = Math.max(0, 1 - (locked ? 3 : RUN_FRICTION) * dt);
      v.x *= damp;
      v.z *= damp;
      this.flow = Math.max(0, this.flow - dt * 0.6);
    }
  }

  handleMovement(dt) {
    if (this.rail) { this.railStep(dt); return; }
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
    ix += this.touchAxis.x + this.padAxis.x;
    iz += this.touchAxis.z + this.padAxis.z;
    this.hasMoveInput = Math.abs(ix) > 0.01 || Math.abs(iz) > 0.01;

    // movement is relative to wherever the camera is looking
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = ix * cos - iz * sin;
    let wz = -ix * sin - iz * cos;
    // clamp to a unit vector rather than always normalizing to one, so a
    // half-tilted joystick still moves at half speed
    const mag = Math.hypot(wx, wz);
    if (mag > 1) { wx /= mag; wz /= mag; }

    if (this.speedrun) { this.runMovement(dt, wx, wz, mag); }
    const accel = this.grounded ? ACCEL_GROUND : ACCEL_AIR;
    if (this.speedrun) {
      // handled above
    } else if (mag > 0) {
      this.vel.x += wx * accel * dt;
      this.vel.z += wz * accel * dt;
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > MAX_SPEED) {
        this.vel.x *= MAX_SPEED / sp;
        this.vel.z *= MAX_SPEED / sp;
      }
      if (this.grounded && Math.random() < dt * 6 * (sp / MAX_SPEED)) {
        this.particles.puff(this.pos.clone(), 1, 0xfff6ea, 0.7);
      }
    } else if (this.grounded) {
      const damp = Math.max(0, 1 - FRICTION * dt);
      this.vel.x *= damp;
      this.vel.z *= damp;
    }

    // jumping, with a little coyote time and input buffering
    this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0) {
      if (this.grounded || this.coyote > 0) {
        this.vel.y = JUMP_V;
        this.grounded = false;
        this.groundCol = null;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.cutJump = true;
        this.particles.puff(this.pos.clone(), 8, 0xffffff, 1.1);
        this.sound.jump();
      } else if (this.canFlutter) {
        this.vel.y = FLUTTER_V;
        this.canFlutter = false;
        this.jumpBuffer = 0;
        this.cutJump = true;
        this.flutterTimer = HOVER_TIME * (this.skin.hoverMult || 1);
        this.particles.puff(this.pos.clone(), 14, 0xd9f0ff, 1.8);
        this.sound.flutter();
      }
    }
    // shorter hop if the key is let go early (springs are exempt)
    if (this.cutJump && !this.keys.has('Space') && this.vel.y > 4) this.vel.y -= 16 * dt;

    // the flutter hangs in the air for a moment on gentle gravity before
    // dropping normally — a little breathing room for a tricky landing
    if (this.flutterTimer > 0) {
      this.flutterTimer = Math.max(0, this.flutterTimer - dt);
      this.vel.y -= HOVER_GRAVITY * dt;
    } else {
      this.vel.y -= (this.vel.y > 0 ? GRAVITY : FALL_GRAVITY) * dt;
    }
    this.vel.y = Math.max(this.vel.y, -42);

    // autumn gusts nudge you while you're in the air (level 3, up the tree)
    if (!this.grounded) {
      const w = this.windNow();
      if (w) { this.vel.x += w.x * dt; this.vel.z += w.z * dt; }
    }

    // integrate in small steps so nothing tunnels through a platform
    const move = new THREE.Vector3(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    const steps = Math.min(8, Math.ceil(move.length() / 0.22) || 1);
    const wasGrounded = this.grounded;
    for (let i = 0; i < steps; i++) {
      this.pos.x += move.x / steps;
      this.pos.z += move.z / steps;
      const prevFeet = this.pos.y;
      this.pos.y += move.y / steps;
      this.resolveVertical(prevFeet, wasGrounded && this.vel.y <= 0);
      if (this.vel.y === 0 || this.grounded) move.y = this.vel.y * dt;
    }
  }

  // the breeze at a given height, gusting in slow waves (null if this
  // level has no wind). h scales it up from nothing near the ground.
  windNow(y = this.pos.y) {
    const w = this.world.wind;
    if (!w) return null;
    const h = THREE.MathUtils.clamp((y - w.minY) / (w.maxY - w.minY), 0, 1);
    const gust = Math.pow(Math.max(0, Math.sin(this.time * 0.45)), 2);
    const strength = (w.base + w.gust * gust) * h;
    return { x: w.dir[0] * strength, z: w.dir[1] * strength, gust, h };
  }

  // legendary friends leave a shimmering trail — embers, stars, sparks
  emitTrail(dt, tr, speed) {
    if (tr.jet && !this.grounded) {
      // jetpack exhaust straight down from the pack on her back
      for (let i = 0; i < 2; i++) {
        const p = new THREE.Vector3(this.pos.x + (Math.random() - 0.5) * 0.3, this.pos.y + 0.6, this.pos.z + (Math.random() - 0.5) * 0.3);
        const v = new THREE.Vector3((Math.random() - 0.5) * 0.8, -3.5 - Math.random() * 2, (Math.random() - 0.5) * 0.8);
        this.particles.spawn(p, v, [0xffe066, 0xff9a3c, 0x7df9ff][Math.floor(Math.random() * 3)], 0.35 + Math.random() * 0.25, 0.22, 0, 0);
      }
    }
    const active = speed > 1.0 || !this.grounded;
    this.trailAcc += dt * (active ? tr.rate : tr.idleRate);
    const n = Math.min(6, Math.floor(this.trailAcc));
    this.trailAcc -= Math.floor(this.trailAcc);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = 0.15 + Math.random() * 0.4;
      const p = new THREE.Vector3(
        this.pos.x + Math.cos(a) * rr - this.vel.x * 0.04,
        this.pos.y + 0.2 + Math.random() * 1.4,
        this.pos.z + Math.sin(a) * rr - this.vel.z * 0.04
      );
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 0.9 - this.vel.x * 0.12,
        tr.lift * (0.5 + Math.random() * 0.9),
        (Math.random() - 0.5) * 0.9 - this.vel.z * 0.12
      );
      this.particles.spawn(p, v, tr.colors[Math.floor(Math.random() * tr.colors.length)],
        0.6 + Math.random() * 0.7, (tr.size || 0.22) * (0.7 + Math.random() * 0.7), tr.grav ?? 0, tr.flutter ?? 0);
    }
  }

  handlePickups(dt) {
    for (const b of this.world.buttons) {
      if (b.taken) continue;
      b.group.rotation.y += dt * 1.6;
      b.group.rotation.z = Math.sin(this.time * 2 + b.home.x) * 0.25;
      b.group.position.y = b.home.y + Math.sin(this.time * 2.2 + b.home.z) * 0.18;
      const centre = this.rail && this.railFrame ? this.pos.clone().addScaledVector(this.railFrame.n, 0.8) : this.pos.clone().setY(this.pos.y + 0.8);
      if (b.group.position.distanceTo(centre) < 1.5) {
        b.taken = true;
        b.group.visible = false;
        this.collected++;
        this.ui.setCount(this.collected);
        this.particles.sparkle(b.group.position.clone(), 26);
        this.sound.collect(this.collected);
      }
    }

    for (const cp of this.world.checkpoints) {
      cp.group.rotation.y += dt * (cp.active ? 1.1 : 0.3);
      if (!cp.active && cp.pos.distanceTo(this.pos) < 2.6) {
        cp.active = true;
        cp.ribbon.material = new THREE.MeshStandardMaterial({
          color: 0xffd166, emissive: 0x7a5205, emissiveIntensity: 0.6, roughness: 0.7,
        });
        this.particles.sparkle(cp.pos.clone().setY(cp.pos.y + 1), 20);
        this.sound.checkpoint();
        this.ui.toast(`Checkpoint — ${cp.label}`);
      }
      if (cp.active && cp.pos.distanceTo(this.pos) < 3.4) {
        this.respawnPos.copy(cp.pos).add(new THREE.Vector3(0, 0.4, 1.2));
      }
    }

    const goal = this.world.goal;
    if (!goal) return;
    goal.group.rotation.y += dt * 0.9;
    // the goal group always sits 0.6 below its trigger point (set that way
    // in both levels) — deriving the bob's base from that keeps this
    // level-agnostic instead of assuming level 1's summit height
    goal.group.position.y = (goal.pos.y - 0.6) + Math.sin(this.time * 1.6) * 0.14;
    const hit = goal.test ? goal.test(this.pos) : goal.pos.distanceTo(this.pos) < 2.6;
    if (!goal.reached && hit) {
      goal.reached = true;
      this.finishLevel(goal.pos.clone());
    }
  }

  // shared by the thimble-style goals and the boss defeat
  finishLevel(at, extra = {}) {
    if (this.won) return;
    this.won = true;
    this.winTime = this.time;
    const level = LEVELS[this.levelNumber];
    let earned = level.reward(this.collected);
    if (level.speedrun) {
      const t = this.run.t;
      const medal = t <= level.medals.gold ? 'gold' : t <= level.medals.silver ? 'silver' : t <= level.medals.bronze ? 'bronze' : null;
      const prev = getBest(this.levelNumber);
      const newBest = prev == null || t < prev;
      if (newBest) setBest(this.levelNumber, t);
      earned += { gold: 150, silver: 90, bronze: 40 }[medal] || 0;
      extra = { time: t, medal, newBest, best: newBest ? t : prev, medals: level.medals, ...extra };
      this.ui.setRun({ show: true, time: t, speed: 0, best: newBest ? t : prev });
    }
    const totalCurrency = addCurrency(earned);
    this.particles.confetti(at, 220);
    this.sound.fanfare();
    this.ui.win({
      collected: this.collected,
      total: this.world.buttons.length,
      earned,
      totalCurrency,
      levelNumber: this.levelNumber,
      levelName: level.name,
      hasNextLevel: this.levelNumber < LAST_LEVEL,
      nextLevelNumber: this.levelNumber + 1,
      nextLevelName: LEVELS[this.levelNumber + 1]?.name,
      isFinal: this.levelNumber >= LAST_LEVEL,
      ...extra,
    });
  }

  // called by the boss once its pieces have finished tumbling
  onBossDefeated() {
    this.sound.setMusicTempo(112);
    this.ui.setBoss({ show: false });
    this.ui.setHearts({ show: false, n: this.hearts });
    const firstTime = !getUnlocked().includes('astra');
    unlock('astra');
    this.finishLevel(new THREE.Vector3(this.world.arena.center.x, this.world.arena.floorY + 3, this.world.arena.center.z), {
      boss: BOSS_NAME,
      secret: firstTime ? 'astra' : null,
    });
  }

  // swap the worn character in place — used by the shop, mid-run or not
  setSkin(skinId) {
    const skin = findCharacter(skinId);
    const pos = this.pos.clone();
    const facing = this.facing;
    this.scene.remove(this.bear);
    this.bear.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          m.map?.dispose();
          m.bumpMap?.dispose();
          m.dispose();
        });
      }
    });
    this.skin = skin;
    this.bear = createBear(skin);
    this.bear.position.copy(pos);
    this.bear.rotation.y = facing;
    if (this.bear.userData.bazooka) this.bear.userData.bazooka.visible = this.armed;
    this.scene.add(this.bear);
  }

  updateProps(dt) {
    for (const col of this.world.colliders) {
      if (col.padCoil && col.padCoil.userData.squish > 0) {
        col.padCoil.userData.squish = Math.max(0, col.padCoil.userData.squish - dt * 3);
        const s = col.padCoil.userData.squish;
        col.padCoil.scale.set(1 + s * 0.3, 1 - s * 0.5, 1 + s * 0.3);
      }
    }
    // a shower of scraps for a few seconds after the thimble is found
    if (this.won && this.time - this.winTime < 9 && Math.random() < dt * 3) {
      this.particles.confetti(this.pos.clone().setY(this.pos.y + 6), 14);
    }
  }

  updateCamera(dt) {
    // the camera's own "up" follows the surface while running loops and tubes
    const upT = this.rail && this.railFrame ? this.railFrame.n : new THREE.Vector3(0, 1, 0);
    this.camera.up.lerp(upT, Math.min(1, dt * 5)).normalize();
    if (this.rail && this.railFrame) {
      const f = this.railFrame;
      // sit behind the runner *along the surface* (a straight line back would cut through a loop's wall)
      const back = Math.min(8.5, this.dist * 0.8 + this.camExtra * 0.5);
      const fb = this.rail.at(this.railS - back);
      const lift = this.railS < back ? 3.0 : 3.4;
      const desired = fb.p.clone().addScaledVector(fb.n, lift);
      const look = f.p.clone().addScaledVector(f.n, 1.2).addScaledVector(f.t, 4);
      this.camPos.lerp(desired, 1 - Math.pow(0.0004, dt));
      this.camLook.lerp(look, 1 - Math.pow(0.0004, dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      const fov = 58 + 22 * Math.min(1, this.railSpeed / 40);
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }
    // while the boss is awake the camera gently swings to keep him in view
    // (any drag of the camera by the player pauses it for a moment)
    if (this.boss && this.boss.state === 'fight' && this.time - this.lastLook > 1.6) {
      const bp = this.boss.group.position;
      const want = Math.atan2(this.pos.x - bp.x, this.pos.z - bp.z);
      let d = want - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 1.6);
      this.pitch += (0.44 - this.pitch) * Math.min(1, dt * 1.2);
      if (this.dist < 13) this.dist += (13 - this.dist) * Math.min(1, dt * 1.2);
    }
    let spd = 0;
    if (this.speedrun) {
      spd = Math.hypot(this.vel.x, this.vel.z);
      // the camera swings round to stay behind wherever you are heading,
      // unless you are steering it yourself
      if (spd > 7 && this.time - this.lastLook > 1.0) {
        const want = Math.atan2(-this.vel.x, -this.vel.z);
        let d = want - this.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.yaw += d * Math.min(1, dt * 2.4 * Math.min(1, (spd - 7) / 10));
      }
      const pull = Math.min(1, spd / 34) * 4.5;
      this.camExtra += (pull - this.camExtra) * Math.min(1, dt * 2.5);
      const fov = 58 + 17 * Math.min(1, Math.max(0, (spd - 12) / 24)) + 6 * this.fovKick;
      if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 6); this.camera.updateProjectionMatrix(); }
    }
    const target = this.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
    if (this.speedrun) { target.x += this.vel.x * 0.12; target.z += this.vel.z * 0.12; }
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch) + 0.25,
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(this.dist + this.camExtra);

    let desired = target.clone().add(offset);
    // pull the camera in if a platform is in the way
    const dir = desired.clone().sub(target);
    const len = dir.length();
    dir.normalize();
    for (let t = 0.35; t <= 1; t += 0.1) {
      const sample = target.clone().addScaledVector(dir, len * t);
      let blocked = false;
      for (const col of this.world.colliders) {
        const halfY = this.colHalfY(col) + 0.3;
        if (Math.abs(sample.y - col.pos.y) > halfY) continue;
        if (col.type === 'box') {
          if (Math.abs(sample.x - col.pos.x) < col.half.x + 0.3 &&
              Math.abs(sample.z - col.pos.z) < col.half.z + 0.3) { blocked = true; break; }
        } else {
          const dx = sample.x - col.pos.x, dz = sample.z - col.pos.z;
          if (dx * dx + dz * dz < (col.radius + 0.3) ** 2) { blocked = true; break; }
        }
      }
      if (blocked) {
        desired = target.clone().addScaledVector(dir, Math.max(2.2, len * (t - 0.1)));
        break;
      }
    }

    const lerp = 1 - Math.pow(0.0015, dt);
    this.camPos.lerp(desired, lerp);
    this.camLook.lerp(target, 1 - Math.pow(0.0008, dt));
    this.camera.position.copy(this.camPos);
    if (this.shake > 0.01) {
      const s = this.shake * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLook);
  }

  respawn() {
    this.particles.puff(this.pos.clone(), 10, 0xffffff, 1.2);
    this.pos.copy(this.respawnPos);
    this.rail = null;
    this.railFrame = null;
    this.bear.rotation.set(0, this.facing, 0);
    this.vel.set(0, 0, 0);
    this.flow = 0;
    this.grounded = false;
    this.canFlutter = true;
    this.flutterTimer = 0;
    this.camPos.copy(this.pos).add(new THREE.Vector3(0, 3, 8));
    this.sound.respawn();
  }

  onResize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // dynamic resolution: if frames are slow, draw fewer pixels (then shadows),
  // and creep back up when there is headroom — slow frames feel like input lag
  adaptQuality(dt) {
    const q = this.quality;
    q.ema = q.ema * 0.96 + Math.min(dt, 0.2) * 0.04;
    q.cool -= dt;
    if (q.cool > 0) return;
    if (q.ema > 0.026) {
      if (q.ratio > 0.55) {
        q.ratio = Math.max(0.5, q.ratio * 0.85);
        this.renderer.setPixelRatio(q.ratio);
        this.renderer.setSize(innerWidth, innerHeight, false);
      } else if (this.sun.castShadow) {
        this.sun.castShadow = false;
      }
      q.cool = 2;
    } else if (q.ema < 0.0175 && q.ratio < q.max) {
      q.ratio = Math.min(q.max, q.ratio * 1.1);
      this.renderer.setPixelRatio(q.ratio);
      this.renderer.setSize(innerWidth, innerHeight, false);
      q.cool = 8;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  loop = () => {
    requestAnimationFrame(this.loop);
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 1 / 25);
    if (this.started) { this.update(dt); this.adaptQuality(rawDt); }
    else {
      this.time += dt;
      this.world.updateMovers(this.time);
      // slow orbit over the meadow behind the title card
      const a = this.time * 0.12;
      this.camera.position.set(Math.sin(a) * 18, 7 + Math.sin(a * 0.7) * 2, 6 + Math.cos(a) * 18);
      this.camera.lookAt(0, 2.2, 2);
      this.bear.position.copy(this.pos);
      animateBear(this.bear, dt, { speed: 0, grounded: true, vy: 0, time: this.time });
      this.particles.update(dt);
    }
    this.render();
  };
}
