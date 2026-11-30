import * as THREE from 'three';
import { knitCanvas, fabricMaterial, galaxyKnitCanvas } from './textures.js';

/* ------------------------------------------------------------------
   Every knitted friend shares one rig (a bob, a head, two arms, two
   legs) so the same walk/jump/idle animation works for all of them,
   but each species gets its own proportions, ears, muzzle and
   accessories — a bear, a bunny in a dress, a fox with a tail, and
   a flippered seal, not four recolours of the same toy.
------------------------------------------------------------------ */

// push vertices in and out along their normals so the surface reads as
// fat chenille loops rather than smooth plastic
function lumpify(geo, amount = 0.045, freq = 9) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    const bump =
      Math.sin(v.x * freq) * Math.cos(v.y * freq * 0.85) +
      Math.sin(v.y * freq * 1.15 + 1.7) * Math.cos(v.z * freq) +
      Math.sin(v.z * freq * 0.9 + 3.1) * Math.cos(v.x * freq * 1.1);
    v.addScaledVector(n, bump * amount * 0.34);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function knitMat(opts) {
  return fabricMaterial(knitCanvas(opts), { repeat: opts.repeat || 1, bump: 0.5, roughness: 1 });
}

const DEFAULT_SKIN = {
  species: 'bear',
  headHex: '#ffffff', headAccent: '#e8f1f7',
  bodyHex: '#4faee6', bodyAccent: '#46a5df', limbHex: '#4aa9e2',
  collarHex: '#f7a9bd',
};

// body proportions and features per species — the skeleton's
// attachment points (head/torso/limb positions) stay fixed so nothing
// clips, only shapes, sizes and accessories change
const SPECIES = {
  bear: {
    torso: [1.0, 1.1, 0.78], torsoR: 0.36,
    head: [1.25, 0.92, 0.78], headR: 0.35,
    muzzle: [1.15, 0.78, 0.6], muzzleR: 0.145, muzzleZ: 0.2,
    arm: [1, 2.3, 0.95], armR: 0.135,
    leg: [1, 2.6, 0.98], legR: 0.115,
    ear: 'round',
  },
  bunny: {
    torso: [0.92, 1.0, 0.76], torsoR: 0.34,
    head: [1.02, 1.0, 0.84], headR: 0.33,
    muzzle: [1.0, 0.72, 0.6], muzzleR: 0.125, muzzleZ: 0.185,
    arm: [1, 2.1, 0.95], armR: 0.115,
    leg: [1, 2.45, 0.98], legR: 0.105,
    ear: 'long', dress: true, bow: true,
  },
  fox: {
    torso: [1.0, 1.05, 0.8], torsoR: 0.35,
    head: [1.1, 0.85, 0.7], headR: 0.32,
    muzzle: [1.7, 0.6, 0.52], muzzleR: 0.13, muzzleZ: 0.3,
    arm: [1, 2.15, 0.95], armR: 0.12,
    leg: [1, 2.45, 0.98], legR: 0.105,
    ear: 'pointed', tail: true, belly: true,
  },
  // ---- legendary tier: bigger, bolder, and covered in extras ----
  dragon: {
    torso: [1.1, 1.15, 0.95], torsoR: 0.38,
    head: [1.1, 0.95, 0.92], headR: 0.34,
    muzzle: [1.5, 0.75, 0.85], muzzleR: 0.14, muzzleZ: 0.26,
    arm: [1, 2.1, 0.95], armR: 0.13,
    leg: [1, 2.2, 1.0], legR: 0.125,
    ear: 'horn', tail: 'dragon', belly: true, spikes: true, wings: 'bat', halo: true, scale: 1.18,
  },
  unicorn: {
    torso: [0.98, 1.1, 0.8], torsoR: 0.35,
    head: [1.0, 0.92, 0.82], headR: 0.33,
    muzzle: [1.45, 0.7, 0.62], muzzleR: 0.125, muzzleZ: 0.26,
    arm: [1, 2.3, 0.95], armR: 0.125,
    leg: [1, 2.55, 0.98], legR: 0.112,
    ear: 'pointed', horn: true, mane: true, tail: 'rainbow', halo: true, scale: 1.18,
  },
  phoenix: {
    torso: [0.95, 1.2, 0.8], torsoR: 0.34,
    head: [0.95, 0.95, 0.85], headR: 0.31,
    muzzle: [0.7, 0.6, 0.9], muzzleR: 0.09, muzzleZ: 0.27,
    arm: [1, 2.1, 0.9], armR: 0.11,
    leg: [1, 2.5, 0.95], legR: 0.1,
    ear: 'crest', beak: true, tail: 'fan', wings: 'feather', halo: true, scale: 1.2,
  },
  // ---- secret tier: a cosmic space-cat ----
  cosmic: {
    torso: [1.0, 1.12, 0.82], torsoR: 0.36,
    head: [1.1, 0.95, 0.84], headR: 0.34,
    muzzle: [1.0, 0.7, 0.6], muzzleR: 0.12, muzzleZ: 0.2,
    arm: [1, 2.2, 0.95], armR: 0.125,
    leg: [1, 2.5, 0.98], legR: 0.11,
    ear: 'pointed', cosmic: true, halo: true, scale: 1.25,
  },
  seal: {
    torso: [1.2, 1.35, 1.0], torsoR: 0.4,
    head: [1.05, 0.85, 0.88], headR: 0.29,
    muzzle: [1.0, 0.68, 0.68], muzzleR: 0.105, muzzleZ: 0.15,
    arm: [2.4, 1.0, 0.7], armR: 0.13,
    leg: [2.5, 0.95, 0.68], legR: 0.135,
    ear: 'tiny',
  },
};

// ears are the single biggest silhouette difference between species
function buildEars(head, earShape, skin, marledYarn2, seedOffset) {
  const ears = [];
  const stitchMat = new THREE.MeshStandardMaterial({ color: skin.collarHex, roughness: 0.95 });

  if (earShape === 'long') {
    // tall floppy bunny ears, upright with a gentle forward droop
    const earGeo = lumpify(new THREE.SphereGeometry(0.1, 16, 14), 0.035, 16 + seedOffset);
    earGeo.scale(1, 3.1, 0.55);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, marledYarn2);
      ear.position.set(0.16 * side, 0.52, 0.02);
      ear.rotation.z = 0.1 * side;
      ear.rotation.x = 0.22;
      ear.userData.baseZ = 0.1 * side;
      ear.castShadow = true;
      head.add(ear);
      ears.push(ear);

      const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 14), stitchMat);
      stitch.position.set(0.16 * side, 0.24, 0.06);
      stitch.rotation.x = 1.2;
      head.add(stitch);
    }
  } else if (earShape === 'pointed') {
    // pert little fox points, high on the corners
    const earGeo = lumpify(new THREE.ConeGeometry(0.16, 0.26, 14), 0.03, 16 + seedOffset);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, marledYarn2);
      ear.position.set(0.29 * side, 0.32, -0.01);
      ear.rotation.z = -0.12 * side;
      ear.userData.baseZ = -0.12 * side;
      ear.castShadow = true;
      head.add(ear);
      ears.push(ear);

      const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 14), stitchMat);
      stitch.position.set(0.29 * side, 0.18, 0.05);
      stitch.rotation.x = 1.2;
      head.add(stitch);
    }
  } else if (earShape === 'horn') {
    // swept-back dragon horns in gold
    const hornMat = new THREE.MeshStandardMaterial({ color: skin.spikeHex || '#ffc83d', roughness: 0.5, metalness: 0.2 });
    const earGeo = lumpify(new THREE.ConeGeometry(0.075, 0.38, 10), 0.02, 14 + seedOffset);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, hornMat);
      ear.position.set(0.19 * side, 0.34, -0.08);
      ear.rotation.x = -0.75;
      ear.rotation.z = -0.28 * side;
      ear.userData.baseZ = -0.28 * side;
      ear.castShadow = true;
      head.add(ear);
      ears.push(ear);
    }
  } else if (earShape === 'crest') {
    // a crown of flame feathers fanning back from the top of the head
    const cols = ['#ff4d2b', '#ff8a1e', '#ffd34d', '#ff8a1e', '#ff4d2b'];
    cols.forEach((c, i) => {
      const f = new THREE.Mesh(
        lumpify(new THREE.ConeGeometry(0.075, 0.42 - Math.abs(i - 2) * 0.07, 10), 0.015, 14 + i),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: c, emissiveIntensity: 0.25 })
      );
      const a = (i - 2) * 0.32;
      f.position.set(a * 0.28, 0.33, -0.06);
      f.rotation.z = -a * 0.9;
      f.rotation.x = -0.55;
      f.userData.baseZ = -a * 0.9;
      head.add(f);
      ears.push(f);
    });
  } else if (earShape === 'tiny') {
    // barely-there seal ears, small round nubs close to the head
    const earGeo = lumpify(new THREE.SphereGeometry(0.06, 12, 10), 0.02, 14 + seedOffset);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, marledYarn2);
      ear.position.set(0.24 * side, 0.2, -0.08);
      ear.castShadow = true;
      head.add(ear);
      ears.push(ear);

      const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), stitchMat);
      stitch.position.set(0.24 * side, 0.13, -0.02);
      stitch.rotation.x = 1.2;
      head.add(stitch);
    }
  } else {
    // round bear ears, high on the corners of the head
    const earGeo = lumpify(new THREE.SphereGeometry(0.145, 18, 14), 0.055, 15 + seedOffset);
    earGeo.scale(1, 1, 0.6);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, marledYarn2);
      ear.position.set(0.3 * side, 0.27, -0.01);
      ear.castShadow = true;
      head.add(ear);
      ears.push(ear);

      const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 6, 14), stitchMat);
      stitch.position.set(0.3 * side, 0.15, 0.06);
      stitch.rotation.x = 1.2;
      head.add(stitch);
    }
  }
  return ears;
}

// a fluffy fox tail, stacked lumps tapering to a cream tip
function buildTail(bob, marledYarn2, whiteYarn) {
  const tailGroup = new THREE.Group();
  const segs = [
    { r: 0.155, y: 0, z: 0, mat: marledYarn2 },
    { r: 0.135, y: 0.12, z: -0.13, mat: marledYarn2 },
    { r: 0.1, y: 0.25, z: -0.24, mat: whiteYarn },
  ];
  segs.forEach((seg) => {
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(seg.r, 14, 12), 0.03, 14), seg.mat);
    m.position.set(0, seg.y, seg.z);
    m.castShadow = true;
    tailGroup.add(m);
  });
  tailGroup.position.set(0, 0.78, -0.3);
  tailGroup.rotation.x = -0.35;
  bob.add(tailGroup);
}

// a pale belly patch on the front of the torso
function buildBellyPatch(bob, whiteYarn) {
  const belly = new THREE.Mesh(lumpify(new THREE.SphereGeometry(0.22, 16, 12), 0.02, 16), whiteYarn);
  belly.scale.set(0.8, 1.0, 0.45);
  belly.position.set(0, 0.75, 0.26);
  bob.add(belly);
}

// a flared crochet dress with a hem trim, plus a hair bow between the
// ears — the pieces that make a character read as dressed up, not
// just recoloured
function buildDress(bob, skin) {
  const dressMat = new THREE.MeshStandardMaterial({ color: skin.dressHex || skin.collarHex, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: skin.collarHex, roughness: 0.9 });
  const dressGeo = lumpify(new THREE.ConeGeometry(0.4, 0.5, 20, 1, true), 0.03, 12);
  const dress = new THREE.Mesh(dressGeo, dressMat);
  dress.position.set(0, 0.6, 0);
  dress.castShadow = true;
  bob.add(dress);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 8, 26), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.set(0, 0.35, 0);
  bob.add(hem);
  const waist = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 22), trimMat);
  waist.rotation.x = Math.PI / 2;
  waist.position.set(0, 0.85, 0);
  bob.add(waist);
}

function buildBow(head, skin) {
  const bowMat = new THREE.MeshStandardMaterial({ color: skin.bowHex || skin.collarHex, roughness: 0.75 });
  const bowGroup = new THREE.Group();
  const loopGeo = lumpify(new THREE.SphereGeometry(0.09, 14, 10), 0.02, 14);
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, bowMat);
    loop.position.set(0.085 * side, 0, 0);
    loop.scale.set(1.3, 0.8, 0.5);
    loop.rotation.z = 0.55 * side;
    loop.castShadow = true;
    bowGroup.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bowMat);
  bowGroup.add(knot);
  bowGroup.position.set(0.02, 0.4, -0.06);
  bowGroup.rotation.y = 0.3;
  head.add(bowGroup);
}

// wings share one pivot per side so they can flap about the shoulder;
// the left wing is built mirrored so both flap "up" with the same angle
function buildWings(bob, kind, skin, mats) {
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0.14 * side, 1.08, -0.24);
    pivot.userData.side = side;
    const wingMat = new THREE.MeshStandardMaterial({
      color: skin.wingHex || '#c92f1d', roughness: 0.8, side: THREE.DoubleSide,
      emissive: kind === 'feather' ? (skin.wingHex || '#ff6a1e') : 0x000000, emissiveIntensity: 0.22,
    });
    if (kind === 'bat') {
      // a scalloped bat-wing membrane held out on golden finger-bones
      const sh = new THREE.Shape();
      sh.moveTo(0, 0.05);
      sh.lineTo(0.3, 0.46);
      sh.lineTo(1.05, 0.66);
      sh.quadraticCurveTo(0.95, 0.3, 0.9, 0.12);
      sh.quadraticCurveTo(0.78, 0.2, 0.7, -0.06);
      sh.quadraticCurveTo(0.56, 0.08, 0.46, -0.24);
      sh.quadraticCurveTo(0.3, -0.06, 0.0, -0.22);
      sh.closePath();
      const geo = new THREE.ShapeGeometry(sh, 8);
      geo.scale(side, 1, 1);
      const membrane = new THREE.Mesh(geo, wingMat);
      membrane.castShadow = true;
      pivot.add(membrane);
      const boneMat = new THREE.MeshStandardMaterial({ color: skin.spikeHex || '#ffc83d', roughness: 0.5 });
      for (const [tx, ty] of [[1.05, 0.66], [0.9, 0.12], [0.62, -0.1]]) {
        const len = Math.hypot(tx, ty);
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, len, 6), boneMat);
        bone.position.set(side * tx / 2, ty / 2, 0.01);
        bone.rotation.z = Math.atan2(ty, tx) - Math.PI / 2;
        if (side < 0) bone.rotation.z = -(Math.atan2(ty, tx) - Math.PI / 2) ;
        pivot.add(bone);
      }
    } else {
      // feathers fanning out from the shoulder, gold to flame
      const cols = ['#ffd34d', '#ffb21e', '#ff8a1e', '#ff6a1e', '#ff4d2b'];
      cols.forEach((c, i) => {
        const feather = new THREE.Mesh(
          new THREE.SphereGeometry(0.5, 12, 8),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: c, emissiveIntensity: 0.28 })
        );
        feather.scale.set(1.0 - Math.abs(i - 2) * 0.1, 0.09, 0.05);
        const ang = -0.32 + i * 0.26;   // from drooping out to sweeping up
        feather.position.set(side * Math.cos(ang) * 0.46, Math.sin(ang) * 0.46, 0.0);
        feather.rotation.z = side * ang;
        feather.castShadow = true;
        pivot.add(feather);
      });
    }
    bob.add(pivot);
    wings.push(pivot);
  }
  return wings;
}

function buildDragonExtras(bob, skin, marledYarn2) {
  const goldMat = new THREE.MeshStandardMaterial({ color: skin.spikeHex || '#ffc83d', roughness: 0.5, metalness: 0.15 });
  // a ridge of spikes down the back
  [[1.12, 0.12], [0.98, 0.14], [0.84, 0.15], [0.7, 0.13], [0.57, 0.1]].forEach(([y, h], i) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, h * 1.4, 8), goldMat);
    sp.position.set(0, y, -0.31 + i * 0.01);
    sp.rotation.x = -1.2;
    sp.castShadow = true;
    bob.add(sp);
  });
  // a long tail of lumps, ending in a golden spade
  const tail = new THREE.Group();
  [[0.15, 0, 0], [0.13, -0.02, -0.17], [0.11, -0.06, -0.33], [0.09, -0.12, -0.48]].forEach(([r, y, z]) => {
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(r, 12, 10), 0.025, 14), marledYarn2);
    m.position.set(0, y, z);
    m.castShadow = true;
    tail.add(m);
  });
  const spade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), goldMat);
  spade.rotation.x = -Math.PI / 2;
  spade.position.set(0, -0.17, -0.67);
  tail.add(spade);
  tail.position.set(0, 0.62, -0.28);
  tail.rotation.x = 0.35;
  bob.add(tail);
}

function buildUnicornExtras(bob, head, skin) {
  // a glowing, spiralled golden horn
  const hornMat = new THREE.MeshStandardMaterial({
    color: skin.hornHex || '#ffd84d', roughness: 0.35, metalness: 0.3, emissive: skin.hornHex || '#ffd84d', emissiveIntensity: 0.45,
  });
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.46, 12), hornMat);
  horn.position.set(0, 0.5, 0.15);
  horn.rotation.x = 0.3;
  horn.castShadow = true;
  head.add(horn);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052 - i * 0.011, 0.012, 6, 14), hornMat);
    ring.rotation.x = Math.PI / 2 + 0.3;
    ring.position.set(0, 0.34 + i * 0.09, 0.15 + (0.34 + i * 0.09 - 0.5) * -0.3 * 0 + i * 0.012);
    head.add(ring);
  }
  // a rainbow mane streaming over the head and down the back
  const cols = skin.maneColors || ['#ff6b9d', '#ffb86b', '#ffe66b', '#7be0a0', '#6bc9ff', '#b28cff'];
  cols.forEach((c, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const t = i / (cols.length - 1);
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(0.11 - t * 0.02, 12, 10), 0.03, 14), mat);
    m.scale.set(0.85, 1, 1.2);
    // starts above the horn base, flows down the back of the head and neck
    m.position.set(0, 0.3 - t * 0.55, -0.12 - t * 0.2);
    m.castShadow = true;
    head.add(m);
  });
  cols.forEach((c, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(0.095, 12, 10), 0.03, 14), mat);
    m.scale.set(0.8, 1, 1.1);
    m.position.set(0, 1.16 - i * 0.14, -0.3 - (i % 2) * 0.01);
    m.castShadow = true;
    bob.add(m);
  });
  // a rainbow tail
  cols.forEach((c, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(0.1, 12, 10), 0.03, 14), mat);
    m.scale.set(0.75, 1.15, 0.9);
    m.position.set(Math.sin(i * 0.8) * 0.06, 0.74 - i * 0.07, -0.3 - i * 0.07);
    m.castShadow = true;
    bob.add(m);
  });
}

function buildPhoenixExtras(bob, head, skin) {
  // a golden beak
  const beakMat = new THREE.MeshStandardMaterial({ color: skin.beakHex || '#ff7a1a', roughness: 0.55 });
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 10), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.08, 0.34);
  beak.castShadow = true;
  head.add(beak);
  // a great fan of tail feathers rising behind her
  const cols = ['#ff4d2b', '#ff7a1a', '#ffb21e', '#ffd34d', '#ffb21e', '#ff7a1a', '#ff4d2b'];
  cols.forEach((c, i) => {
    const f = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 8),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: c, emissiveIntensity: 0.3 })
    );
    f.scale.set(0.09, 0.56 - Math.abs(i - 3) * 0.06, 0.04);
    const a = (i - 3) * 0.3;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.66, -0.27);
    pivot.rotation.z = -a;
    pivot.rotation.x = -0.95;
    f.position.y = 0.32;
    pivot.add(f);
    bob.add(pivot);
  });
}

// a soft additive glow bubble round the whole character
function buildHalo(skin) {
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 14),
    new THREE.MeshBasicMaterial({
      color: skin.glow || 0xffffff, transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  halo.position.y = 0.95;
  return halo;
}

// the toy bazooka: a fat red-and-yellow foam launcher, hidden until the
// player has picked it up. The muzzle marker is where rockets leave from.
function buildBazooka() {
  const g = new THREE.Group();
  const std = (c, r = 0.45) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  const red = std(0xe63946), yellow = std(0xffd43b), dark = std(0x3a3d4a, 0.6), white = std(0xffffff, 0.4);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 18), red);
  tube.rotation.x = Math.PI / 2;
  g.add(tube);
  for (const z of [-0.28, 0.0, 0.28]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.022, 8, 18), yellow);
    band.position.z = z;
    g.add(band);
  }
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.12, 0.22, 18), yellow);
  flare.rotation.x = Math.PI / 2;
  flare.position.z = 0.58;
  g.add(flare);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.03, 8, 20), white);
  rim.position.z = 0.69;
  g.add(rim);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.16, 18), dark);
  cup.rotation.x = Math.PI / 2;
  cup.position.z = -0.52;
  g.add(cup);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.1), dark);
  grip.position.set(0, -0.19, -0.08);
  grip.rotation.x = 0.25;
  g.add(grip);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.04), white);
  sight.position.set(0, 0.15, 0.3);
  g.add(sight);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const muzzle = new THREE.Object3D();
  muzzle.position.z = 0.72;
  g.add(muzzle);
  g.position.set(0.3, 1.02, 0.2);
  g.rotation.x = -0.06;
  g.visible = false;
  return { group: g, muzzle };
}

// helmet, jetpack, orbiting moons and a star-tipped tail
function buildCosmicExtras(root, bob, head, skin) {
  // glass bubble helmet
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xaee8ff, transparent: true, opacity: 0.17, roughness: 0.04, metalness: 0.1, depthWrite: false,
  });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.56, 26, 18), helmetMat);
  helmet.position.y = 0.07;
  head.add(helmet);
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shine.scale.set(1.6, 0.7, 0.5);
  shine.position.set(-0.22, 0.34, 0.33);
  shine.rotation.z = 0.6;
  head.add(shine);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd9e0ee, roughness: 0.3, metalness: 0.7 });
  const seal = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 24), metal);
  seal.rotation.x = Math.PI / 2;
  seal.position.y = -0.42;
  head.add(seal);

  // jetpack with two nozzles and a flickering flame under each
  const pack = new THREE.Group();
  const flames = [];
  const cyan = new THREE.MeshStandardMaterial({ color: 0x7df9ff, emissive: 0x7df9ff, emissiveIntensity: 0.9, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), metal);
    tank.position.set(0.14 * side, 0, 0);
    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.14, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide })
    );
    nozzle.rotation.x = Math.PI;
    nozzle.position.set(0.14 * side, -0.31, 0);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.015, 6, 14), cyan);
    band.rotation.x = Math.PI / 2;
    band.position.set(0.14 * side, 0.12, 0);
    const outer = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.4, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9a3d, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    outer.rotation.x = Math.PI;
    outer.position.set(0.14 * side, -0.5, 0);
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: 0xbdf4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    inner.rotation.x = Math.PI;
    inner.position.set(0.14 * side, -0.45, 0);
    pack.add(tank, nozzle, band, outer, inner);
    flames.push({ outer, inner, baseY: -0.5, innerY: -0.45 });
  }
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), metal);
  strap.position.y = 0.05;
  pack.add(strap);
  pack.position.set(0, 0.93, -0.36);
  pack.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  bob.add(pack);

  // a curling cat tail tipped with a glowing star
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7a4bf0, roughness: 0.9 });
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const m = new THREE.Mesh(lumpify(new THREE.SphereGeometry(0.095 - t * 0.02, 10, 8), 0.02, 14), tailMat);
    m.position.set(Math.sin(t * 3.4) * 0.09, 0.62 + t * 0.62 - t * t * 0.12, -0.32 - Math.sin(t * 2.4) * 0.34);
    m.castShadow = true;
    bob.add(m);
  }
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13),
    new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd23f, emissiveIntensity: 1.0, roughness: 0.3 })
  );
  star.position.set(0.0, 1.2, -0.62);
  star.scale.set(1, 1.3, 0.6);
  bob.add(star);

  // three little worlds orbiting at different heights and speeds
  const orbiters = [];
  const mk = (geo, mat, radius, speed, phase, y) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    root.add(m);
    orbiters.push({ m, radius, speed, phase, y });
    return m;
  };
  mk(new THREE.OctahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd23f, emissiveIntensity: 1.0 }), 0.95, 1.6, 0, 1.0);
  mk(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x4db8ff, emissiveIntensity: 0.8 }), 0.78, -2.1, 2.1, 0.7);
  const planet = mk(new THREE.SphereGeometry(0.085, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff7ad9, emissive: 0xff4db8, emissiveIntensity: 0.6 }), 1.1, 1.1, 4.2, 1.25);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffd1f5 }));
  ring.rotation.x = 1.15;
  planet.add(ring);
  return { flames, orbiters };
}

export function createBear(skin = DEFAULT_SKIN) {
  skin = { ...DEFAULT_SKIN, ...skin };
  const sp = SPECIES[skin.species] || SPECIES.bear;
  const root = new THREE.Group();
  // a little seed variety per character so two skins never look woven identically
  const seedOffset = Math.abs(skin.headHex.charCodeAt(1) || 0) % 20;

  let whiteYarn, marledYarn, marledYarn2, limbYarn;
  if (skin.galaxy) {
    // galaxy knit: glowing stars and nebulae on deep-space yarn
    const gal = (opts, glow = 0.45) => {
      const m = fabricMaterial(galaxyKnitCanvas(opts), { repeat: opts.repeat || 1, bump: 0.45, roughness: 1 });
      m.emissive = new THREE.Color(0xffffff);
      m.emissiveMap = m.map;
      m.emissiveIntensity = glow;
      return m;
    };
    whiteYarn = gal({ yarnA: '#f4efff', yarnB: skin.headAccent, blend: 0.5, cols: 7, rows: 9, seed: 4, repeat: 2.4, stars: 26 }, 0.28);
    marledYarn = gal({ yarnA: '#17124a', yarnB: skin.bodyHex, blend: 0.5, cols: 7, rows: 9, seed: 12, repeat: 2.6, stars: 90 });
    marledYarn2 = gal({ yarnA: '#1d1458', yarnB: skin.bodyAccent, blend: 0.45, cols: 6, rows: 8, seed: 31, repeat: 2.2, stars: 60 });
    limbYarn = gal({ yarnA: '#14123f', yarnB: skin.limbHex, blend: 0.5, cols: 8, rows: 10, seed: 47, repeat: 1.8, stars: 70 });
  } else {
    whiteYarn = knitMat({ yarnA: skin.headHex, yarnB: skin.headAccent, blend: 0.5, cols: 7, rows: 9, seed: 4 + seedOffset, repeat: 2.4 });
    marledYarn = knitMat({ yarnA: skin.headHex, yarnB: skin.bodyHex, blend: 0.44, cols: 7, rows: 9, seed: 12 + seedOffset, repeat: 2.6 });
    marledYarn2 = knitMat({ yarnA: skin.headHex, yarnB: skin.bodyAccent, blend: 0.4, cols: 6, rows: 8, seed: 31 + seedOffset, repeat: 2.2 });
    limbYarn = knitMat({ yarnA: skin.headHex, yarnB: skin.limbHex, blend: 0.44, cols: 8, rows: 10, seed: 47 + seedOffset, repeat: 1.8, marl: 0.05 });
  }

  const bob = new THREE.Group();          // whole-body squash & bounce
  root.add(bob);

  // ---- body: a short, softly rounded torso -------------------------
  const torsoGeo = lumpify(new THREE.SphereGeometry(sp.torsoR, 26, 20), 0.075, 11);
  torsoGeo.scale(...sp.torso);
  const torso = new THREE.Mesh(torsoGeo, marledYarn);
  torso.position.y = 0.85;
  torso.castShadow = true;
  bob.add(torso);

  if (sp.belly) buildBellyPatch(bob, whiteYarn);
  if (sp.tail === true) buildTail(bob, marledYarn2, whiteYarn);
  if (sp.dress) buildDress(bob, skin);

  // ---- head: wide, flat and white, the way it was knitted ----------
  const head = new THREE.Group();
  head.position.y = 1.42;
  bob.add(head);

  const skullGeo = lumpify(new THREE.SphereGeometry(sp.headR, 30, 22), 0.085, 12);
  skullGeo.scale(...sp.head);
  const skull = new THREE.Mesh(skullGeo, whiteYarn);
  skull.castShadow = true;
  head.add(skull);

  const ears = buildEars(head, sp.ear, skin, marledYarn2, seedOffset);
  if (sp.bow) buildBow(head, skin);
  if (sp.tail === 'dragon') buildDragonExtras(bob, skin, marledYarn2);
  if (sp.horn) buildUnicornExtras(bob, head, skin);
  if (sp.beak) buildPhoenixExtras(bob, head, skin);
  const wings = sp.wings ? buildWings(bob, sp.wings, skin) : null;
  const cosmic = sp.cosmic ? buildCosmicExtras(root, bob, head, skin) : null;

  // ---- face ---------------------------------------------------------
  // No eyes or nose: the toy's face is a plain lump of chenille,
  // and every character keeps that same clean, faceless charm.
  const muzzleGeo = lumpify(new THREE.SphereGeometry(sp.muzzleR, 18, 14), 0.035, 18);
  muzzleGeo.scale(...sp.muzzle);
  const muzzle = new THREE.Mesh(muzzleGeo, whiteYarn);
  muzzle.position.set(0, -0.13, sp.muzzleZ);
  head.add(muzzle);

  // ---- thread tied round the neck ----------------------------------
  const collarThread = new THREE.MeshStandardMaterial({ color: skin.collarHex, roughness: 0.95 });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.028, 8, 26), collarThread);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.14;
  collar.scale.set(1, 1, 0.82);
  bob.add(collar);
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.14, 4, 8), collarThread);
    tail.position.set(0.07 * side, 1.07, 0.2);
    tail.rotation.z = 0.55 * side;
    bob.add(tail);
  }

  // ---- limbs: dangly for most, wide flat flippers for the seal -----
  const armGeo = lumpify(new THREE.SphereGeometry(sp.armR, 20, 16), 0.05, 14);
  armGeo.scale(...sp.arm);
  const legGeo = lumpify(new THREE.SphereGeometry(sp.legR, 20, 16), 0.05, 15);
  legGeo.scale(...sp.leg);

  function limb(geo, radius, scaleY, x, y, mat) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = -radius * scaleY;
    mesh.castShadow = true;
    pivot.add(mesh);
    bob.add(pivot);
    return pivot;
  }

  const armL = limb(armGeo, sp.armR, sp.arm[1], -0.3, 1.02, limbYarn);
  const armR = limb(armGeo, sp.armR, sp.arm[1], 0.3, 1.02, limbYarn);
  const legL = limb(legGeo, sp.legR, sp.leg[1], -0.17, 0.6, limbYarn);
  const legR = limb(legGeo, sp.legR, sp.leg[1], 0.17, 0.6, limbYarn);
  // arms held out and down, long enough to swing clear of the body
  armL.rotation.z = -0.85;
  armR.rotation.z = 0.85;

  const bazooka = buildBazooka();
  bob.add(bazooka.group);

  let halo = null;
  if (sp.halo) { halo = buildHalo(skin); root.add(halo); }
  if (sp.scale) root.scale.setScalar(sp.scale);

  root.userData = {
    bob, head, ears, torso, armL, armR, legL, legR,
    wings, halo,
    bazooka: bazooka.group, muzzle: bazooka.muzzle, recoil: 0,
    flames: cosmic ? cosmic.flames : null,
    orbiters: cosmic ? cosmic.orbiters : null,
    fx: skin.trail ? { trail: skin.trail } : null,
    walkPhase: 0,
  };
  return root;
}

/* ------------------------------------------------------------------
   Animation: swinging limbs on the ground, a starfish shape in the
   air, ears that wobble a beat behind the head.
------------------------------------------------------------------ */
const IDLE_DELAY = 2.0;   // seconds of stillness before a gesture starts
const EMOTE_CYCLE = 3.4;  // seconds per gesture, then on to the next

export function animateBear(bear, dt, state) {
  const d = bear.userData;
  const { speed, grounded, vy, time, hovering } = state;
  const idleTimer = state.idleTimer || 0;

  d.walkPhase += dt * (2.5 + speed * 2.6);
  const swing = Math.sin(d.walkPhase * 2.4) * Math.min(1, speed / 3);
  const idle = Math.sin(time * 1.8) * 0.05;

  if (grounded) {
    d.legL.rotation.x = swing * 0.85;
    d.legR.rotation.x = -swing * 0.85;
    d.armL.rotation.x = -swing * 0.7;
    d.armR.rotation.x = swing * 0.7;
    d.armL.rotation.z = -0.85 - Math.abs(swing) * 0.16;
    d.armR.rotation.z = 0.85 + Math.abs(swing) * 0.16;
    // little bounce with each step, plus a breathing idle
    const bounce = Math.abs(Math.sin(d.walkPhase * 2.4)) * Math.min(1, speed / 3) * 0.06;
    d.bob.position.y = bounce + idle * 0.4;
    d.bob.scale.set(1 + bounce * 0.25, 1 - bounce * 0.3, 1 + bounce * 0.25);
  } else if (hovering) {
    // the flutter hangs in the air: arms spread wide, ears working hard
    d.legL.rotation.x = -0.3;
    d.legR.rotation.x = -0.3;
    d.armL.rotation.x = -0.15;
    d.armR.rotation.x = -0.15;
    d.armL.rotation.z = -1.35 + Math.sin(time * 7) * 0.09;
    d.armR.rotation.z = 1.35 - Math.sin(time * 7) * 0.09;
    d.bob.position.y = Math.sin(time * 9) * 0.025;
    d.bob.scale.set(1, 1, 1);
  } else {
    const rise = THREE.MathUtils.clamp(vy * 0.14, -0.7, 0.7);
    d.legL.rotation.x = -0.5 + rise * 0.5;
    d.legR.rotation.x = -0.5 - rise * 0.4;
    d.armL.rotation.x = -1.1 - rise;
    d.armR.rotation.x = -1.1 - rise;
    d.armL.rotation.z = -1.05;
    d.armR.rotation.z = 1.05;
    d.bob.position.y = 0;
    // stretch going up, squash coming down
    const s = THREE.MathUtils.clamp(vy * 0.035, -0.16, 0.16);
    d.bob.scale.set(1 - s * 0.6, 1 + s, 1 - s * 0.6);
  }

  d.head.rotation.z = Math.sin(time * 1.3) * 0.05 + swing * 0.06;
  d.head.rotation.x = idle * 0.6 - THREE.MathUtils.clamp(vy * 0.02, -0.2, 0.2);
  d.head.rotation.y = 0;
  d.bob.rotation.y = 0;
  d.ears.forEach((ear, i) => {
    const flutterBoost = hovering ? 9 : 5;
    const base = ear.userData.baseZ || 0;
    ear.rotation.z = base + Math.sin(time * flutterBoost + i * 2.1) * (hovering ? 0.22 : 0.12) * (grounded ? 0.4 + speed * 0.1 : 1);
  });

  // legendary extras: wings flap (fast in the air, a lazy fan on the ground),
  // and the halo breathes
  if (d.wings) {
    const flapSpeed = hovering ? 17 : !grounded ? 12 : 2.6;
    const amp = hovering ? 0.8 : !grounded ? 0.6 : 0.09;
    d.wings.forEach((w) => {
      const side = w.userData.side;
      w.rotation.z = side * (0.5 + Math.sin(time * flapSpeed) * amp);
      w.rotation.y = side * (0.35 + Math.cos(time * flapSpeed) * amp * 0.25);
    });
  }
  if (d.orbiters) {
    d.orbiters.forEach((o) => {
      const a = time * o.speed + o.phase;
      o.m.position.set(Math.cos(a) * o.radius, o.y + Math.sin(a * 1.7) * 0.14, Math.sin(a) * o.radius);
      o.m.rotation.y = a * 2;
    });
  }
  if (d.flames) {
    // the jet roars while airborne, ticks over on the ground
    const power = hovering ? 1.5 : !grounded ? 1.0 : 0.22;
    d.flames.forEach((f, i) => {
      const flick = 0.85 + Math.sin(time * 40 + i * 2) * 0.15 + Math.sin(time * 23 + i) * 0.1;
      f.outer.scale.set(1, power * flick, 1);
      f.outer.position.y = f.baseY - (power * flick - 1) * 0.2;
      f.inner.scale.set(1, power * flick * 0.95, 1);
      f.inner.position.y = f.innerY - (power * flick - 1) * 0.14;
    });
  }
  if (d.bazooka && d.bazooka.visible) {
    d.recoil = Math.max(0, d.recoil - dt * 5);
    d.bazooka.position.z = 0.2 - d.recoil * 0.14;
    d.bazooka.rotation.x = -0.06 - d.recoil * 0.28;
  }
  if (d.halo) {
    const pulse = 1 + Math.sin(time * 2.4) * 0.05;
    d.halo.scale.setScalar(pulse);
    d.halo.material.opacity = 0.085 + Math.sin(time * 2.4) * 0.025;
  }

  // idle gestures: only once truly still, pre-empted instantly by any input
  // (game.js zeroes idleTimer the moment the player moves or jumps)
  const idleT = idleTimer - IDLE_DELAY;
  if (grounded && idleT > 0) {
    const local = idleT % EMOTE_CYCLE;
    const emote = Math.floor(idleT / EMOTE_CYCLE) % 3;
    if (emote === 0) {
      // a curious look side to side
      d.head.rotation.y = Math.sin(local * 1.5) * 0.42;
    } else if (emote === 1) {
      // a big stretch, arms up and held
      const lift = Math.min(1, local / 0.5);
      const eased = lift * lift * (3 - 2 * lift);
      d.armL.rotation.x = -0.85 - eased * 1.55;
      d.armR.rotation.x = -0.85 - eased * 1.55;
      d.armL.rotation.z = -0.85 + eased * 0.35;
      d.armR.rotation.z = 0.85 - eased * 0.35;
      d.bob.position.y += eased * 0.06;
    } else {
      // a happy little wiggle
      d.bob.rotation.y = Math.sin(local * 6) * 0.13;
      d.bob.position.y += Math.abs(Math.sin(local * 6)) * 0.045;
    }
  }
}

export function bearLandSquash(bear, force) {
  const d = bear.userData;
  const s = THREE.MathUtils.clamp(force * 0.02, 0.05, 0.3);
  d.bob.scale.set(1 + s, 1 - s, 1 + s);
}
