// Draws the fire of the streaks: `npm run flames`. It makes android/app/src/main/assets/flames.bin, which Flames.kt reads, and
// src/flames.ts. Everything is measured from the middle of the bottom, in heights of the smallest flame's body or so.
import { writeFileSync } from 'node:fs';

/** From how many days in a row, and how tall it is by then. */
const STAGES = [
  { days: 1, tall: 0.12 },
  { days: 3, tall: 0.34 },
  { days: 7, tall: 0.58 },
  { days: 14, tall: 0.8 },
  { days: 30, tall: 1 },
];
/** They loop, at 30 a second. */
const FRAMES = 108;
/** The flame inside the flame inside the flame: how large each is, and where in the noise it starts so that no two are alike. */
const LAYERS = [
  { size: 1, from: 0 },
  { size: 0.82, from: 2.3 },
  { size: 0.65, from: 4.1 },
  { size: 0.5, from: 7.7 },
];
const SEED = 1;

const TURN = 2 * Math.PI;
const between = (low, value, high) => Math.min(high, Math.max(low, value));
const mix = (a, b, part) => a + (b - a) * part;
const fract = x => x - Math.floor(x);
const smoothstep = (a, b, x) => {
  const part = between(0, (x - a) / (b - a), 1);
  return part * part * (3 - 2 * part);
};
/** Always the same for the same two numbers, from 0 to 1. */
const random = (x, y) => {
  const [a, b] = [fract(x * 123.34), fract(y * 456.21)];
  const more = a * (a + 45.32) + b * (b + 45.32);
  return fract((a + more) * (b + more));
};
/** Smooth, and the same again after every so many of y. */
const noise = (x, y, every) => {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - column, y - row].map(part => part * part * (3 - 2 * part));
  const wrap = at => ((at % every) + every) % every;
  const at = (i, j) => random(column + i, wrap(row + j));
  return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v);
};
/** Both together, with the corner between them filled in. */
const joined = (a, b, round) => {
  const near = Math.max(round - Math.abs(a - b), 0) / round;
  return Math.min(a, b) - near * near * round * 0.25;
};
/** How far outside a drop: round at the bottom, and narrowing to a tip that far above its middle. */
const drop = (x, y, radius, tip, height) => {
  const slope = (radius - tip) / height;
  const across = Math.sqrt(Math.max(0, 1 - slope * slope));
  const side = Math.abs(x);
  const along = across * y - slope * side;
  if (along < 0) return Math.hypot(side, y) - radius;
  if (along > across * height) return Math.hypot(side, y - height) - tip;
  return side * across + y * slope - radius;
};

/** How far outside a layer a point is, at a time from 0 to 1. */
function flame(x, y, { size, from }, tall, time) {
  // It sways more the higher it is.
  const up = between(0, (y - 0.5) / 2, 1);
  x += (noise(from, y * 1.7 - time * 6, 6) - 0.5) * 0.95 * up + Math.sin(TURN * time * 2 + y * 2.4 + from) * 0.07 * up;
  const radius = 0.76 * size;
  let out = drop(x, y - (0.8 - 0.22 * (1 - size)), radius, 0.035, (0.72 + tall) * size + radius * 0.35);
  // Tongues that rise along both sides.
  for (let i = 0; i < 6; i++) {
    const own = random(i, SEED + from);
    const risen = fract(time * 2 + (i + own * 0.5) / 6);
    const side = (i % 2) * 2 - 1;
    const thick = 0.3 * size * (1 - risen * 0.93) * smoothstep(0, 0.3, risen) * smoothstep(0.2, 0.85, size);
    if (thick <= 0.004) continue;
    const middle = side * mix(0.56, 0.1, risen * risen * 0.7 + risen * 0.3) * size * (0.85 + 0.3 * own);
    const bottom = 0.8 - 0.05 * size + (1.35 * (0.55 + 0.45 * tall) + 0.2) * size * risen;
    const above = y - bottom;
    out = joined(out, drop(x - middle + side * above * 0.22, above, thick, thick * 0.12, thick * 3), 0.26 * size * (1 - risen * 0.75));
  }
  return out;
}

const sparks = (tall, time) =>
  Array.from({ length: 6 }, (_, i) => {
    const risen = fract(time + random(i, 9 + SEED));
    return {
      x: (random(i, 4 + SEED) - 0.5) * 1.5 * (1 - 0.35 * risen) + Math.sin(TURN * (risen * 1.5 + random(i, 2))) * 0.08,
      y: 0.9 + risen * (0.9 + 0.9 * tall),
      radius: 0.05 * Math.sin(Math.PI * Math.min(1, risen * 1.15)) * (0.6 + 0.8 * random(i, 6)),
    };
  }).filter(({ radius }) => radius > 0.006);

const STEP = 0.025;
const [LEFT, WIDE, HIGH] = [-1.35, 108, 124];

/** The edge of a layer as closed lines, found on a grid. */
function edges(far) {
  const at = (i, j) => far[j * (WIDE + 1) + i];
  const cross = (i, j, k, l) => {
    const part = at(i, j) / (at(i, j) - at(k, l));
    return [LEFT + STEP * mix(i, k, part), STEP * mix(j, l, part)];
  };
  // Each piece goes from one side of a square to another, with the inside on its left. Sides have a name, so the next piece
  // starts where one ends.
  const next = new Map();
  for (let j = 0; j < HIGH; j++) {
    for (let i = 0; i < WIDE; i++) {
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const inside = corners.map(([k, l]) => at(k, l) < 0);
      if (inside.every(Boolean) || !inside.some(Boolean)) continue;
      const sides = [`${i},${j},h`, `${i + 1},${j},v`, `${i},${j + 1},h`, `${i},${j},v`];
      const leaves = [0, 1, 2, 3].filter(k => inside[k] && !inside[(k + 1) % 4]);
      for (const k of leaves) {
        // Back to where it was last outside.
        let l = k;
        while (inside[(l + 3) % 4]) l = (l + 3) % 4;
        const enter = (l + 3) % 4;
        next.set(sides[k], { to: sides[enter], point: cross(...corners[k], ...corners[(k + 1) % 4]) });
      }
    }
  }
  const lines = [];
  while (next.size > 0) {
    const [first] = next.keys();
    const line = [];
    for (let side = first; next.has(side); ) {
      const { to, point } = next.get(side);
      next.delete(side);
      line.push(point);
      side = to;
    }
    lines.push(line);
  }
  return lines;
}

const area = line => Math.abs(line.reduce((sum, [x, y], at) => sum + x * line[(at + 1) % line.length][1] - line[(at + 1) % line.length][0] * y, 0)) / 2;

/** Takes off the edges where one shape goes into another. */
function rounder(line) {
  for (let i = 0; i < 6; i++) {
    line = line.map(([x, y], at) => {
      const [[a, b], [c, d]] = [line.at(at - 1), line[(at + 1) % line.length]];
      return [(a + 2 * x + c) / 4, (b + 2 * y + d) / 4];
    });
  }
  return line;
}

/** Leaves out the points that nobody would miss. Some stay on long bows, or those would look straight. */
function fewer(line, allowed) {
  const simplify = part => {
    const [a, b] = [part[0], part.at(-1)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (part.length === 2) return part;
    let [worst, off] = [part.length >> 1, 0];
    for (let i = 1; i < part.length - 1; i++) {
      const [x, y] = part[i];
      const far = long === 0 ? Math.hypot(x - a[0], y - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / long;
      if (far > off) [worst, off] = [i, far];
    }
    return off <= allowed && long < 0.2 ? [a, b] : [...simplify(part.slice(0, worst + 1)).slice(0, -1), ...simplify(part.slice(worst))];
  };
  const half = line.length >> 1;
  return [...simplify(line.slice(0, half + 1)).slice(0, -1), ...simplify([...line.slice(half), line[0]]).slice(0, -1)];
}

const numbers = [];
const write = value => numbers.push(Math.round(value));
/** So many to one of what everything here is measured in. */
const UNIT = 8192;
const point = value => {
  if (Math.abs(value * UNIT) > 32767) throw new Error(`Too far out: ${value}`);
  write(value * UNIT);
};

const heights = STAGES.map(({ tall }) => 2.4 + 0.62 * tall);
write(STAGES.length);
write(FRAMES);
STAGES.forEach(({ tall }, stage) => {
  write(heights[stage] * 1000);
  for (let frame = 0; frame < FRAMES; frame++) {
    const time = frame / FRAMES;
    const flying = sparks(tall, time);
    write(flying.length);
    for (const { x, y, radius } of flying) [x, y, radius].forEach(point);
    let around;
    for (const layer of LAYERS) {
      const far = new Float64Array((WIDE + 1) * (HIGH + 1));
      for (let j = 0; j <= HIGH; j++) for (let i = 0; i <= WIDE; i++) far[j * (WIDE + 1) + i] = flame(LEFT + STEP * i, STEP * j, layer, tall, time) || 1e-9;
      // Never out of the one it's in.
      around?.forEach((value, at) => (far[at] = Math.max(far[at], value)));
      around = far;
      const lines = edges(far).filter(line => area(line) > 0.0008).map(line => fewer(rounder(line), 0.004)).filter(line => line.length > 2);
      write(lines.length);
      for (const line of lines) {
        write(line.length);
        for (const [x, y] of line) [x, y].forEach(point);
      }
    }
  }
});

const root = new URL('..', import.meta.url);
writeFileSync(new URL('android/app/src/main/assets/flames.bin', root), Buffer.from(Int16Array.from(numbers).buffer));
const core = LAYERS.at(-1).size;
const middle = 0.8 - 0.22 * (1 - core);
const rounded = value => Math.round(value * 1000) / 1000;
writeFileSync(
  new URL('src/flames.ts', root),
  `// Made by scripts/flames.mjs: change it there.

/** From how many days in a row a flame is this large. The middle of its core is that far from the bottom, and the core that wide, as parts of its height. */
export const flames = [
${STAGES.map(({ days }, stage) => `  { days: ${days}, middle: ${rounded((middle + 0.02) / heights[stage])}, core: ${rounded((2 * 0.76 * core) / heights[stage])} },`).join('\n')}
];
`,
);
console.log(`${numbers.length * 2} bytes`);
