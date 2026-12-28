// Records reference results from the HTML demos for the C++ tests.
// Run from the project root: node tests/golden/generate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const demos = path.join(here, '../../demos');
const read = (f) => fs.readFileSync(path.join(demos, f), 'utf8');
const slice = (s, a, b) => {
  const i = s.indexOf(a), j = s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('marker not found: ' + a);
  return s.slice(i, j);
};
const firstModule = (f, edit = (code) => code) => {
  const html = read(f), code = edit(html.split('<script>')[1].split('</script>')[0]);
  const module = { exports: {} };
  new Function('module', code)(module);
  return module.exports;
};
let state = 12345;
const rnd = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
const write = (f, rows) => fs.writeFileSync(path.join(here, f), rows.map((r) => r.join(' ')).join('\n') + '\n');
const vault = read('dusk-vault.html');

// Dungeon graph.
const generateDungeon = new Function(slice(vault, 'const patterns', 'class SpatialHash') + 'return generateDungeon')();
const types = ['normal', 'room', 'start', 'boss', 'treasure', 'portal'];
const shapes = ['rect', 'oct', 'cross', 'cave', 'mixed'];
let rows = [];
for (let k = 0; k < 120; k++) {
  const c = {
    seed: Math.floor(rnd() * 4294967296), size: [4, 5, 7, 9, 12][k % 5], density: Math.floor(rnd() * 21) * 5,
    roomSize: [3, 5, 7, 9][Math.floor(rnd() * 4)], corridorWidth: 1 + Math.floor(rnd() * 5), shape: shapes[k % 5 ? 4 : Math.floor(rnd() * 5)],
  };
  const d = generateDungeon(c), s = d.special;
  rows.push([c.seed, c.size, c.density, c.roomSize, c.corridorWidth, shapes.indexOf(c.shape), s.boss, s.treasure, s.portal,
    s.exit.x, s.exit.y, d.bossDistance, d.roomCount, d.edges.length, ...d.edges.flatMap((e) => [e.from, e.to]),
    ...d.nodes.flatMap((n) => [types.indexOf(n.type), n.w, n.h, shapes.indexOf(n.shape)])]);
}
write('dungeon.txt', rows);

// Rasterised level of the integrated demo.
const build = new Function(
  'let dungeon,grid,links,exit,box,seed; const N=46,T=40;' + slice(vault, 'const patterns', 'class SpatialHash') +
  slice(vault, 'function buildLevel()', '// Additive equipment') + 'return (s)=>{seed=s;buildLevel();return grid}')();
write('level.txt', [1, 777, 12345, 58219, 99999].map((s) => [s, build(s).map((r) => r.join('')).join('')]));

// Line of sight.
const traceLOS = new Function(slice(vault, 'function traceLOS', 'const PROBES') + 'return traceLOS')();
const grid = Array.from({ length: 20 }, () => Array.from({ length: 30 }, () => (rnd() < 0.12 ? 1 : 0)));
rows = [[grid.map((r) => r.join('')).join('')]];
for (let i = 0; i < 3000; i++) {
  // Every third line uses grid vertices, to cover corner and boundary cases.
  const p = () => (i % 3 ? [rnd() * 860 - 10, rnd() * 580 - 10] : [Math.floor(rnd() * 61) * 14, Math.floor(rnd() * 41) * 14]);
  const [ax, ay] = p(), [bx, by] = p(), r = traceLOS(grid, 28, ax, ay, bx, by);
  rows.push([ax, ay, bx, by, +r.clear, r.t, r.blocker?.x ?? 0, r.blocker?.y ?? 0, r.visited.length]);
}
write('line-of-sight.txt', rows);

// Reactive steering v4.
const steer = firstModule('reactive-steering-demo.html');
rows = [];
for (const [name, scene] of Object.entries(steer.scenes))
  for (const radius of [6, 11, 18, 24, 33])
    for (const [speed, hz] of [[150, 30], [80, 60], [280, 20]]) {
      const start = name === 'largecorner'
        ? { x: 420 - radius / Math.SQRT2 - 0.001, y: 142 - radius / Math.SQRT2 - 0.001 } : scene.start;
      if (!steer.canMove(start.x, start.y, start.x, start.y, radius, scene.obstacles)) continue;
      const a = new steer.SteeringAgent({ ...scene, start });
      a.radius = radius; a.speed = speed;
      const track = [];
      for (let i = 1; i <= 500; i++) {
        a.tick(1 / hz);
        if (i % 25 === 0) track.push(a.x, a.y);
      }
      rows.push([start.x, start.y, scene.target.x, scene.target.y, radius, speed, hz,
        ['ready', 'moving', 'blocked', 'stopped', 'arrived'].indexOf(a.state), a.checks, a.moves,
        scene.obstacles.length, ...scene.obstacles.flatMap((o) => [o.x, o.y, o.w, o.h]), ...track]);
    }
write('steering.txt', rows);

// Formation slots and their valid targets.
// Mirrored slots are tied, and the demo leaves their order to rounding errors.
// The C++ version puts the smaller angle first, so the recording does the same.
const form = firstModule('follower-formation-demo.html', (code) => {
  const fixed = code.replace(/\.sort\(\(a,\s*b\)\s*=>\s*Math\.abs\(a\s*-\s*Math\.PI\s*\/\s*2\)[^;]*;/,
    '.sort((a,b)=>{const x=Math.abs(a-Math.PI/2),y=Math.abs(b-Math.PI/2);return Math.abs(x-y)>1e-9?x-y:a-b});');
  if (fixed === code) throw new Error('slot sort not found');
  return fixed;
});
rows = [];
for (const name of ['pillars', 'maze', 'u', 'wall'])
  for (let k = 0; k < 15; k++) {
    const count = 1 + Math.floor(rnd() * 40), radius = 50 + Math.floor(rnd() * 11) * 5, spacing = 30 + Math.floor(rnd() * 26);
    const gap = 55 + Math.floor(rnd() * 15) * 5, axis = rnd() * 6.28, leader = { x: 60 + rnd() * 840, y: 60 + rnd() * 480 };
    const enemies = Array.from({ length: k % 5 }, () => ({ x: rnd() * 960, y: rnd() * 600, radius: 14 }));
    const f = form.ringSlots(count, radius, spacing, gap), obs = form.scenes[name].obstacles;
    const t = form.resolveTargets(leader, axis, f, spacing, obs, enemies);
    rows.push([count, radius, spacing, gap, axis, leader.x, leader.y, obs.length, ...obs.flatMap((o) => [o.x, o.y, o.w, o.h]),
      enemies.length, ...enemies.flatMap((e) => [e.x, e.y]), f.ringCount, f.gap, f.clearWidth,
      ...t.flatMap((r) => [r.base.x, r.base.y, r.target ? 1 : 0, r.target?.x ?? 0, r.target?.y ?? 0])]);
  }
write('formation.txt', rows);

// Projectiles, beams and area masks.
const magic = firstModule('magic-particle-system.html');
rows = [[magic.WALLS.length, ...magic.WALLS.flatMap((o) => [o.x, o.y, o.w, o.h]), magic.UNITS.length,
  ...magic.UNITS.flatMap((u) => [u.x, u.y, u.r, u.faction === 'enemy' ? 1 : 0])]];
for (let i = 0; i < 1500; i++) {
  const [ax, ay, bx, by] = [rnd() * 840, rnd() * 560, rnd() * 840, rnd() * 560];
  const h = magic.projectileHit(ax, ay, bx, by, 5), b = magic.beamHits(ax, ay, bx, by);
  const r = 45 + rnd() * 185, m = magic.areaMask(ax, ay, r, false), l = magic.areaMask(ax, ay, r, true);
  rows.push([ax, ay, bx, by, h ? (h.type === 'wall' ? 1 : 2) : 0, h?.t ?? 1, h?.type === 'enemy' ? magic.UNITS.indexOf(h.object) : -1,
    b.x, b.y, +b.wall, b.targets.length, r, m.length, l.length]);
}
write('projectile.txt', rows);

// Derived attributes.
const derive = new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rules={capDex:180};' +
  slice(vault, 'function derive(u)', 'const sword') + 'return derive')();
rows = [];
for (let i = 0; i < 300; i++) {
  const n = (k) => Math.floor(rnd() * k), mod = () => ({ hp: n(60) - 10, mp: n(60) - 10, sp: n(60) - 10, pd: n(30) - 10, md: n(30) - 10, mr: rnd() * 0.8 - 0.2, am: n(40), enc: n(50), dr: rnd() * 0.4 - 0.2, hr: rnd() - 0.3, cr: rnd() * 0.4 - 0.1 });
  const u = { str: 1 + n(180), dex: 1 + n(200), int: 1 + n(180), weight: n(900), w: { s: rnd(), d: rnd(), i: rnd(), lo: n(30), hi: 30 + n(30), delay: 0.5 + rnd(), ss: rnd(), sd: rnd(), si: rnd() }, e: mod(), b: mod() };
  const a = derive(u);
  rows.push([u.str, u.dex, u.int, u.weight, ...Object.values(u.w), ...Object.values(u.e), ...Object.values(u.b),
    a.hp, a.mp, a.sp, a.md, a.am, a.mr, a.enc, a.lo, a.hi, a.dr, a.hr, a.cr, a.speed, a.interval]);
}
write('attributes.txt', rows);

// Facings, with the margin that stops a moving unit from flickering.
const turn = new Function('u', 'x', 'y', slice(vault, 'const norm =', 'function ringSlots') +
  slice(vault, 'const octant', '// Units stand still') +
  slice(vault, 'const a = Math.atan2(u.y - y, u.x - x)', '} else if (manual)') + 'return [octant(a), u.dir]');
rows = [];
for (let i = 0; i < 2000; i++) {
  const angle = rnd() * 2 * Math.PI - Math.PI, dir = Math.floor(rnd() * 8);
  rows.push([angle, dir, ...turn({ x: Math.cos(angle), y: Math.sin(angle), dir }, 0, 0)]);
}
write('facing.txt', rows);

// The hand used in melee.
const refresh = new Function('derive', slice(vault, 'function refresh(u)', 'function spawn(') + 'return refresh')(derive);
rows = [];
for (let i = 0; i < 300; i++) {
  const n = (k) => Math.floor(rnd() * k), hand = () => ({ s: rnd(), d: rnd(), i: rnd(), lo: n(30), hi: 30 + n(30), delay: 1, ss: 0, sd: 0, si: 0 });
  const u = { str: 1 + n(180), dex: 1 + n(180), int: 1 + n(180), weight: 0, w: hand(), off: hand(), e: {}, b: {} };
  refresh(u);
  rows.push([u.str, u.dex, u.int, ...Object.values(u.w).slice(0, 5), ...Object.values(u.off).slice(0, 5), u.melee.side]);
}
write('melee-hand.txt', rows);

// Paper Doll: visible Layers in drawing order, and the poses of the Greybox figure.
for (const f of ['paper-doll/animations', 'paper-doll/equipment', 'paper-doll/paper-doll', 'paper-doll/test-characters', 'rendering/greybox-poses'])
  new Function(read(f + '.js'))();
const { TEST_CHARACTERS, ANIMATIONS, compose, greyboxPose } = globalThis.NV;
const animations = Object.keys(ANIMATIONS);
rows = [];
const poses = [];
Object.values(TEST_CHARACTERS).forEach(({ create }, character) => {
  const doll = create();
  animations.forEach((animation, a) => {
    for (let facing = 0; facing < 8; facing++)
      for (const frame of [0, 7, 8, 15]) {
        const { layers } = compose(doll, { facing, animation, frame });
        rows.push([character, a, facing, frame, layers.length, ...layers.flatMap((l) => [l.art, l.place ?? '-', l.tint ?? '-'])]);
      }
    const held = { 1: doll.worn.mainHand.held.id, '-1': doll.worn.offHand.held.id };
    for (const side of [1, -1])
      for (let frame = 0; frame < 16; frame++) {
        const p = greyboxPose(animation, frame, held, side);
        poses.push([held[1], held[-1], a, side, frame, p.lean, p.nod, p.drop, p.lift, p.fall, p.sway, p.glow,
          ...[1, -1].flatMap((s) => [...p.feet[s], ...p.hands[s], p.tilt[s]])]);
      }
  });
});
write('paper-doll.txt', rows);
write('greybox-pose.txt', poses);
