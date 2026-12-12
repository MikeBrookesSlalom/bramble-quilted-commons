import * as THREE from 'three';

/* ------------------------------------------------------------------
   Procedural fabric texture workshop.
   Everything in this world is knitted, felted, woven or stitched, so
   every texture is painted here on a 2D canvas and reused as a map.
------------------------------------------------------------------ */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smooth-ish value noise on a grid, used for marled yarn clumps
function noiseField(w, h, seed, scale = 0.35) {
  const rand = mulberry32(seed);
  const gw = Math.max(2, Math.ceil(w * scale));
  const gh = Math.max(2, Math.ceil(h * scale));
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return (x, y) => {
    const fx = (x / w) * (gw - 1);
    const fy = (y / h) * (gh - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[y0 * gw + x0], b = g[y0 * gw + x1];
    const c = g[y1 * gw + x0], d = g[y1 * gw + x1];
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function toTexture(canvas, repeat = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// derive a grey height-ish map from a colour canvas so stitches catch light
function bumpFrom(canvas, repeat = 1) {
  const c = makeCanvas(canvas.width);
  const ctx = c.getContext('2d');
  ctx.filter = 'grayscale(1) contrast(2.2) brightness(1.1)';
  ctx.drawImage(canvas, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return '#' + c.getHexString();
}

/* ---------------- chunky knit (the bear's own yarn) ---------------- */

export function knitCanvas({
  size = 512, cols = 9, rows = 11, seed = 7,
  yarnA = '#ffffff', yarnB = '#5cb8ea', blend = 0.5, fuzz = 0.5, marl = 0.03,
} = {}) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  const noise = noiseField(size, size, seed + 3, marl);

  ctx.fillStyle = shade(yarnA, -0.12);
  ctx.fillRect(0, 0, size, size);

  const cw = size / cols;
  const ch = size / rows;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // each stitch is a fat "V" of yarn, drawn twice for a plump highlight
  for (let r = -1; r <= rows; r++) {
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + (r % 2 ? cw * 0.5 : 0);
      const y = r * ch;
      const n = noise(((x % size) + size) % size, ((y % size) + size) % size);
      const useB = n > blend;
      const base = useB ? yarnB : yarnA;
      const jitter = (rand() - 0.5) * 0.06;

      ctx.strokeStyle = shade(base, -0.13 + jitter);
      ctx.lineWidth = cw * 0.62;
      ctx.beginPath();
      ctx.moveTo(x, y + ch * 1.02);
      ctx.quadraticCurveTo(x + cw * 0.28, y + ch * 0.18, x + cw * 0.5, y + ch * 0.42);
      ctx.quadraticCurveTo(x + cw * 0.72, y + ch * 0.18, x + cw, y + ch * 1.02);
      ctx.stroke();

      ctx.strokeStyle = shade(base, 0.1 + jitter);
      ctx.lineWidth = cw * 0.3;
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.08, y + ch * 0.92);
      ctx.quadraticCurveTo(x + cw * 0.3, y + ch * 0.26, x + cw * 0.5, y + ch * 0.48);
      ctx.quadraticCurveTo(x + cw * 0.7, y + ch * 0.26, x + cw * 0.92, y + ch * 0.92);
      ctx.stroke();
    }
  }

  // halo of loose fibres — chenille yarn is never tidy
  ctx.globalAlpha = 0.16 * fuzz;
  for (let i = 0; i < size * 1.6; i++) {
    const x = rand() * size, y = rand() * size;
    const a = rand() * Math.PI * 2;
    const len = 2 + rand() * 7;
    ctx.strokeStyle = rand() > 0.5 ? '#ffffff' : shade(yarnB, -0.2);
    ctx.lineWidth = 1 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

/* ---------------- felt: matte, speckled, slightly hairy ---------------- */

export function feltCanvas({ size = 256, color = '#e8b7cf', seed = 11, speck = 1 } = {}) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 12 * speck; i++) {
    const x = rand() * size, y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? shade(color, 0.06) : shade(color, -0.07);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x, y, rand() * 1.8 + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < size * 1.2; i++) {
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.5 ? shade(color, 0.16) : shade(color, -0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (3 + rand() * 6), y + Math.sin(a) * (3 + rand() * 6));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

/* ---------------- plain woven linen / canvas ---------------- */

export function weaveCanvas({ size = 256, color = '#dfd0b4', seed = 5, threads = 26 } = {}) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.fillStyle = shade(color, -0.1);
  ctx.fillRect(0, 0, size, size);
  const step = size / threads;
  for (let i = 0; i < threads; i++) {
    ctx.fillStyle = shade(color, 0.05 + (rand() - 0.5) * 0.08);
    ctx.fillRect(0, i * step, size, step * 0.62);
    ctx.fillStyle = shade(color, -0.02 + (rand() - 0.5) * 0.08);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(i * step, 0, step * 0.62, size);
    ctx.globalAlpha = 1;
  }
  return c;
}

/* ---------------- patchwork quilt with running-stitch seams ---------------- */

export function quiltCanvas({ size = 1024, seed = 3, palette } = {}) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  const cols = palette || ['#f6d7b0', '#cbe4c4', '#f3c0c8', '#bcd9ee', '#eadfc0', '#d9c8e8', '#f7e9c9', '#a9d3c2'];
  const n = 4;
  const cell = size / n;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const col = cols[Math.floor(rand() * cols.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x * cell, y * cell, cell, cell);

      const motif = Math.floor(rand() * 4);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * cell, y * cell, cell, cell);
      ctx.clip();
      ctx.strokeStyle = shade(col, -0.14);
      ctx.fillStyle = shade(col, -0.12);
      ctx.lineWidth = cell * 0.045;
      if (motif === 0) {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.moveTo(x * cell + i * cell / 6, y * cell);
          ctx.lineTo(x * cell + i * cell / 6, y * cell + cell);
          ctx.stroke();
        }
      } else if (motif === 1) {
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
          ctx.beginPath();
          ctx.arc(x * cell + (i + 0.5) * cell / 5, y * cell + (j + 0.5) * cell / 5, cell * 0.045, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (motif === 2) {
        for (let i = -6; i < 7; i++) {
          ctx.beginPath();
          ctx.moveTo(x * cell + i * cell / 5, y * cell);
          ctx.lineTo(x * cell + i * cell / 5 + cell, y * cell + cell);
          ctx.stroke();
        }
      } else {
        // little daisy embroidery
        for (let i = 0; i < 3; i++) {
          const cx = x * cell + rand() * cell, cy = y * cell + rand() * cell;
          ctx.fillStyle = '#fff6e6';
          for (let p = 0; p < 6; p++) {
            const a = (p / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(a) * cell * 0.05, cy + Math.sin(a) * cell * 0.05, cell * 0.032, cell * 0.018, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#f0b64b';
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.026, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // running stitch along the seams
      ctx.setLineDash([cell * 0.05, cell * 0.045]);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = cell * 0.022;
      ctx.strokeRect(x * cell + cell * 0.03, y * cell + cell * 0.03, cell * 0.94, cell * 0.94);
      ctx.setLineDash([]);
    }
  }
  return c;
}

/* ---------------- a wound bobbin of thread ---------------- */

export function threadCanvas({ size = 256, color = '#f2a0b5', seed = 9 } = {}) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.fillStyle = shade(color, -0.15);
  ctx.fillRect(0, 0, size, size);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 260; i++) {
    const y = rand() * size;
    ctx.strokeStyle = shade(color, (rand() - 0.4) * 0.25);
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.lineTo(size + 10, y + (rand() - 0.5) * 22);
    ctx.stroke();
  }
  return c;
}

/* ---------------- material helpers ---------------- */

export function fabricMaterial(canvas, { repeat = 1, bump = 0.35, roughness = 0.98, color = 0xffffff, ...rest } = {}) {
  return new THREE.MeshStandardMaterial({
    map: toTexture(canvas, repeat),
    bumpMap: bumpFrom(canvas, repeat),
    bumpScale: bump,
    roughness,
    metalness: 0,
    color,
    ...rest,
  });
}

export function makeTexture(canvas, repeat = 1) {
  return toTexture(canvas, repeat);
}

/* ---------------- soft pastel sky, painted like dyed cloth ---------------- */

export function nightSkyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#161a35');
  g.addColorStop(0.4, '#232a55');
  g.addColorStop(0.72, '#3c4478');
  g.addColorStop(1.0, '#5c5a8c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // a soft moon glow, low in the sky
  const moon = ctx.createRadialGradient(380, 340, 4, 380, 340, 90);
  moon.addColorStop(0, 'rgba(255,250,235,0.9)');
  moon.addColorStop(0.25, 'rgba(255,250,235,0.35)');
  moon.addColorStop(1, 'rgba(255,250,235,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(280, 240, 200, 200);
  ctx.fillStyle = '#fffaeb';
  ctx.beginPath();
  ctx.arc(380, 340, 26, 0, Math.PI * 2);
  ctx.fill();

  const rand = mulberry32(77);
  for (let i = 0; i < 340; i++) {
    const x = rand() * 512, y = rand() * 512 * 0.75;
    const r = rand() * 1.4 + 0.3;
    ctx.globalAlpha = 0.35 + rand() * 0.55;
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function autumnSkyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#f0a878');
  g.addColorStop(0.35, '#f7c994');
  g.addColorStop(0.7, '#fbe0b0');
  g.addColorStop(1.0, '#f8d49a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // a low golden sun with a wide warm halo
  const sun = ctx.createRadialGradient(150, 330, 6, 150, 330, 170);
  sun.addColorStop(0, 'rgba(255,248,214,0.95)');
  sun.addColorStop(0.18, 'rgba(255,226,150,0.6)');
  sun.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 160, 330, 340);

  // a few streaky autumn clouds
  const rand = mulberry32(55);
  for (let i = 0; i < 9; i++) {
    const x = rand() * 512, y = 60 + rand() * 230, w = 70 + rand() * 120;
    const cg = ctx.createLinearGradient(x, y, x + w, y);
    cg.addColorStop(0, 'rgba(255,240,215,0)');
    cg.addColorStop(0.5, 'rgba(255,240,215,0.5)');
    cg.addColorStop(1, 'rgba(255,240,215,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(x, y, w, 7 + rand() * 7);
  }
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#d9955a';
    ctx.fillRect(rand() * 512, rand() * 512, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


/* ---------------- toy world textures ---------------- */

// a bright painted sky with a rainbow, for the toy world
export function toySkyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#6fbaf5');
  g.addColorStop(0.45, '#b8e2ff');
  g.addColorStop(0.75, '#ffeef6');
  g.addColorStop(1.0, '#fff4d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // a rainbow arching over the horizon
  const stripes = ['#ff5d6c', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'];
  ctx.lineWidth = 9;
  ctx.globalAlpha = 0.55;
  stripes.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(330, 400, 190 - i * 9, Math.PI, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // a cheerful sun and a few painted clouds
  const sun = ctx.createRadialGradient(100, 120, 4, 100, 120, 70);
  sun.addColorStop(0, 'rgba(255,248,200,1)');
  sun.addColorStop(0.35, 'rgba(255,230,120,0.8)');
  sun.addColorStop(1, 'rgba(255,230,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 20, 220, 220);
  const rand = mulberry32(88);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i++) {
    const x = rand() * 512, y = 150 + rand() * 170, r = 14 + rand() * 18;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(x + k * r * 0.9, y + (k % 2) * -5, r * (0.8 + (k % 2) * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a lettered toy block face
export function blockCanvas(letter, bg = '#e63946', fg = '#ffffff') {
  const size = 256;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(10, 10, size - 20, 14);
  ctx.fillRect(10, 10, 14, size - 20);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(10, size - 24, size - 20, 14);
  ctx.fillRect(size - 24, 10, 14, size - 20);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.font = 'bold 170px "Chalkboard SE", "Comic Sans MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillText(letter, size / 2 + 6, size / 2 + 12);
  ctx.fillStyle = fg;
  ctx.fillText(letter, size / 2, size / 2 + 6);
  return c;
}

// a big painted playmat: grass, a winding road, a pond and little houses
export function playmatCanvas() {
  const size = 1024;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7fd36b';
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(14);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#74c860' : '#8bde76';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 14 + rand() * 30, 0, Math.PI * 2);
    ctx.fill();
  }
  // the road
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b6f80';
  ctx.lineWidth = 120;
  ctx.beginPath();
  ctx.moveTo(-40, 760); ctx.bezierCurveTo(300, 560, 340, 940, 620, 700); ctx.bezierCurveTo(820, 540, 760, 260, 1060, 300);
  ctx.stroke();
  ctx.strokeStyle = '#fff5b0';
  ctx.lineWidth = 10;
  ctx.setLineDash([34, 30]);
  ctx.beginPath();
  ctx.moveTo(-40, 760); ctx.bezierCurveTo(300, 560, 340, 940, 620, 700); ctx.bezierCurveTo(820, 540, 760, 260, 1060, 300);
  ctx.stroke();
  ctx.setLineDash([]);
  // a pond
  ctx.fillStyle = '#4dabf7';
  ctx.beginPath(); ctx.ellipse(230, 230, 150, 100, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a5d8ff'; ctx.lineWidth = 8; ctx.stroke();
  // little houses and trees
  const houses = [[760, 560, '#ff6b6b'], [870, 700, '#ffd43b'], [480, 340, '#9775fa'], [640, 120, '#ff922b']];
  houses.forEach(([x, y, col]) => {
    ctx.fillStyle = col; ctx.fillRect(x - 44, y - 30, 88, 66);
    ctx.fillStyle = '#c92a2a'; ctx.beginPath(); ctx.moveTo(x - 56, y - 30); ctx.lineTo(x, y - 82); ctx.lineTo(x + 56, y - 30); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 12, y + 2, 24, 34);
  });
  [[120, 600], [300, 800], [520, 900], [940, 120], [980, 520], [380, 120]].forEach(([x, y]) => {
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(x - 7, y, 14, 40);
    ctx.fillStyle = '#2f9e44'; ctx.beginPath(); ctx.arc(x, y - 6, 38, 0, Math.PI * 2); ctx.fill();
  });
  ctx.setLineDash([22, 16]);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 8;
  ctx.strokeRect(22, 22, size - 44, size - 44);
  return c;
}

// chevrons for a conveyor belt (scrolled by animating the texture offset)
export function beltCanvas() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a3d4a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 2; i++) {
    const x = 20 + i * 64;
    ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x + 28, 64); ctx.lineTo(x, 108); ctx.stroke();
  }
  return c;
}

// a deep-space knit: the usual stitches, then nebula clouds and stars
// painted over the top so it glows like a little galaxy
export function galaxyKnitCanvas(opts = {}) {
  const c = knitCanvas({ size: 512, ...opts });
  const ctx = c.getContext('2d');
  const rand = mulberry32((opts.seed || 5) + 400);
  ctx.globalCompositeOperation = 'lighter';
  const hues = opts.nebula || ['rgba(255,90,200,0.22)', 'rgba(90,170,255,0.2)', 'rgba(160,100,255,0.22)'];
  for (let i = 0; i < 9; i++) {
    const x = rand() * 512, y = rand() * 512, r = 70 + rand() * 120;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hues[i % hues.length]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  const stars = opts.stars ?? 70;
  for (let i = 0; i < stars; i++) {
    const x = rand() * 512, y = rand() * 512, r = 0.8 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.7 ? '#ffe9a8' : '#ffffff';
    ctx.globalAlpha = 0.65 + rand() * 0.35;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (r > 2.2) {
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - r * 2.6, y); ctx.lineTo(x + r * 2.6, y); ctx.moveTo(x, y - r * 2.6); ctx.lineTo(x, y + r * 2.6); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return c;
}

export function skyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#bfe4f5');
  g.addColorStop(0.45, '#dff0f7');
  g.addColorStop(0.72, '#fbe8dd');
  g.addColorStop(1.0, '#f7d9c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const rand = mulberry32(21);
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#9fc7dd';
    ctx.fillRect(rand() * 512, rand() * 512, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- level 5: the Zipper Speedway ---------------- */

// a blazing sunset: violet overhead, hot pink and orange at the horizon,
// with a big striped sun sinking behind the track
export function speedSkyTexture() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#2b1b6e');
  g.addColorStop(0.35, '#7a3fb0');
  g.addColorStop(0.62, '#ff6fa3');
  g.addColorStop(0.82, '#ffb067');
  g.addColorStop(1.0, '#ffe2a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // the sun, sliced by thin horizon bars
  const sun = ctx.createRadialGradient(256, 330, 10, 256, 330, 120);
  sun.addColorStop(0, '#fff6c0');
  sun.addColorStop(0.55, '#ffd36b');
  sun.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(256, 330, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,111,163,0.85)';
  for (let i = 0; i < 6; i++) ctx.fillRect(120, 340 + i * 14, 272, 3 + i * 1.2);
  // streaks of cloud and a few early stars
  const rand = mulberry32(512);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 18; i++) {
    const y = 250 + rand() * 230, w = 60 + rand() * 140;
    ctx.fillRect(rand() * 512 - 20, y, w, 3 + rand() * 6);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i++) ctx.fillRect(rand() * 512, rand() * 150, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// charcoal tarmac woven from ribbon: dashed lane stitches in the middle,
// bright edge lines, vertical so a slab can rotate it to run either way
export function roadCanvas() {
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b3550';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(77);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.04})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2 + rand() * 4);
  }
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(246, 0, 10, 256);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) ctx.fillRect(122, i * 64 + 6, 12, 36);
  return c;
}

// a glowing run of chevrons that points "up" the canvas
export function boostCanvas() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1240';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 15;
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 2; i++) {
    const y = 56 + i * 52;
    ctx.beginPath(); ctx.moveTo(20, y + 26); ctx.lineTo(64, y - 22); ctx.lineTo(108, y + 26); ctx.stroke();
  }
  ctx.strokeStyle = '#ff6fa3';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);
  return c;
}

// chequered flag fabric for the finish gate
export function checkerCanvas() {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#1b1b26' : '#ffffff';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  return c;
}

// the inside of a speed tube: dark cloth with glowing hoops and chevrons
// pointing the way (canvas "up" is along the tube)
export function pipeCanvas() {
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a1f55';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(31);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2 + rand() * 5);
  }
  ctx.fillStyle = '#39e6ff';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillStyle = '#ff4f9a';
  ctx.fillRect(0, 128, 256, 5);
  ctx.strokeStyle = 'rgba(255,224,102,0.8)';
  ctx.lineWidth = 9;
  for (const x of [64, 192]) {
    ctx.beginPath(); ctx.moveTo(x - 28, 112); ctx.lineTo(x, 80); ctx.lineTo(x + 28, 112); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 28, 200); ctx.lineTo(x, 168); ctx.lineTo(x + 28, 200); ctx.stroke();
  }
  return c;
}
