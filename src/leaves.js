import * as THREE from 'three';

/* ------------------------------------------------------------------
   Autumn leaves: a field of tumbling felt leaves that follows the
   player around and streams downwind. Gusts make them rush and swirl.
------------------------------------------------------------------ */

// a pointed oval leaf outline, long axis along y
export function leafShape(len = 1, wid = 0.4) {
  const s = new THREE.Shape();
  s.moveTo(0, -len / 2);
  s.bezierCurveTo(wid * 0.95, -len * 0.28, wid * 0.7, len * 0.22, 0, len / 2);
  s.bezierCurveTo(-wid * 0.7, len * 0.22, -wid * 0.95, -len * 0.28, 0, -len / 2);
  return s;
}

const LEAF_COLORS = [0xc8452e, 0xd9582b, 0xe8822f, 0xf0a030, 0xf2c14e, 0xb8392a, 0x9b3a22, 0xd9953a, 0xe9b44c];

export class LeafField {
  constructor(scene, count = 240) {
    this.count = count;
    this.box = { x: 26, y: 14, z: 26 };
    const geo = new THREE.ShapeGeometry(leafShape(0.55, 0.2));
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    scene.add(this.mesh);
    this.scene = scene;

    this.leaves = [];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.leaves.push({
        x: (Math.random() - 0.5) * 2 * this.box.x,
        y: (Math.random() - 0.3) * 2 * this.box.y,
        z: (Math.random() - 0.5) * 2 * this.box.z,
        phase: Math.random() * Math.PI * 2,
        spin: new THREE.Vector3(Math.random() * 3 + 0.5, Math.random() * 3 + 0.5, Math.random() * 3 + 0.5),
        drag: 0.6 + Math.random() * 0.8,
        fall: 0.5 + Math.random() * 0.7,
        size: 0.8 + Math.random() * 0.9,
      });
      c.setHex(LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)]);
      this.mesh.setColorAt(i, c);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.dummy = new THREE.Object3D();
    this.t = 0;
  }

  // center: the player's position; wind: {x, z} drift speed; gust: 0..1
  update(dt, center, wind, gust) {
    this.t += dt;
    const { dummy, box } = this;
    for (let i = 0; i < this.count; i++) {
      const l = this.leaves[i];
      const swirl = Math.sin(this.t * 1.3 + l.phase);
      l.x += (wind.x * l.drag + swirl * (0.8 + gust * 2.2)) * dt;
      l.z += (wind.z * l.drag + Math.cos(this.t * 1.1 + l.phase) * (0.8 + gust * 2.2)) * dt;
      l.y += (-l.fall * (1 - gust * 0.7) + Math.sin(this.t * 0.9 + l.phase * 2) * gust * 2.6) * dt;

      // keep the swirl wrapped around the player
      const rx = l.x - center.x, ry = l.y - (center.y + 2), rz = l.z - center.z;
      if (rx > box.x) l.x -= box.x * 2; else if (rx < -box.x) l.x += box.x * 2;
      if (ry > box.y) l.y -= box.y * 2; else if (ry < -box.y) l.y += box.y * 2;
      if (rz > box.z) l.z -= box.z * 2; else if (rz < -box.z) l.z += box.z * 2;

      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(this.t * l.spin.x + l.phase, this.t * l.spin.y, this.t * l.spin.z);
      dummy.scale.setScalar(l.size);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
