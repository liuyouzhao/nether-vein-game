// How the Real adapter draws the large weapons of hunters, executioners and inquisitors, and the staffs of the church.
((NV) => {
  const { step, bump, unit } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const { grip, bone, through, longShaft, ends, pow, crooked, BELOW } = NV.armShapes, { mix, share, line, every, chance, ivory, bloody, orb, cone, skullAt, script, BLOOD, STRAP, RUST, IRON, held } = NV.fellArms;

  // A blade with an outline of its own. path(t) is its middle [x, y], front and back how wide it is, and thick its half.
  const slab = (k, path, front, back, thick, look, rings = 160, sides = 48) => k.m.surface(rings, sides, (t, a) => {
    const p = path(t), q = path(Math.min(1, t + 0.004)), o = path(Math.max(0, t - 0.004)), l = Math.hypot(q[0] - o[0], q[1] - o[1]), n = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l], C = pow(Math.cos(a), 0.8), y = C * (C > 0 ? front(t) : back(t)), got = look(p[0], y, C, t);
    return { at: k.at(p[0] + n[0] * y, p[1] + n[1] * y, pow(Math.sin(a), 0.85) * thick(t, C) * (t === 0 || t === 1 ? 0.05 : 1)), ...got };
  });
  // Strips that are wound around something at x. r is how thick it is there: [to the knuckles, out of the palm].
  const wound = (k, from, to, r, look, { size = 0.34, lean = 0.5, mid = () => 0 } = {}) => { const n = Math.max(2, Math.round((to - from) / (size * 1.7))); for (let i = 0; i < n; i++) { const x = from + ((to - from) * (i + 0.5)) / n; k.wire((t) => { const q = t * TAU, [y, z] = r(x); return [x + lean * Math.sin(q + i * 0.9) * 0.5, mid(x) + Math.cos(q) * y, Math.sin(q) * z]; }, () => size, look, { rings: 36, sides: 8, closed: true }); } };
  const strap = (k, much = 0) => (x, a) => bloody({ color: share(k.color, STRAP).map((v) => v * (0.8 + 0.8 * cloud(x * 2, a * 2))), shine: 0.12 }, k.color, x, a, much);
  const rusty = (k, much = 0.6) => (x, a, o = {}) => { const l = k.metal(x, a, o), r = step(0.42, 0.7, cloud(x * 0.9 + 3, a * 1.2)); return { color: mix(l.color, share(k.color, RUST), much * r), shine: 1 - 0.7 * r }; };
  // Teeth in a row along a path of [x, y]: each one with a size and a direction of its own.
  const teeth = (k, path, N, out, look, { long = 3, r = 0.75, from = 0.05, to = 0.95, seed = 0 } = {}) => { for (let i = 0; i < N; i++) { const t = from + ((to - from) * (i + 0.5)) / N, [x, y] = path(t), l = long * (0.55 + 0.75 * chance(i, seed)), [dx, dy] = out(t), lean = 0.5 * (chance(i, seed + 3) - 0.3); k.wire(through([[x - dx * 0.5, y - dy * 0.5, 0], [x + dx * l * 0.55 + lean * 0.3, y + dy * l * 0.55, 0.12], [x + dx * l + lean, y + dy * l, 0]]), (q) => r * (0.75 + 0.5 * chance(i, seed + 5)) * (1 - q) ** 0.62 + 0.03, look, { rings: 18, sides: 12 }); } };

  Object.assign(NV.fellArms, { slab, wound, strap });

  const ARMS = {
    // One edge. Its back has deep, square teeth like the saw of a woodcutter.
    swordbreaker: { handle: grip(-8.4, 2.8, "wrap", 0.52), metal: (k) => {
      const saw = (t) => { const x = t * 13.5, q = x - Math.floor(x); return t > 0.05 && t < 0.86 ? 1.45 * step(0.02, 0.07, q) * step(0.56, 0.51, q) : 0; }, worn = rusty(k, 0.4);
      slab(k, (t) => [3 + 36 * t, 0.7 * Math.sin(Math.PI * t) - 0.8 * step(0.8, 1, t)], (t) => (1.7 + 1.25 * step(0.1, 0.75, t) - 0.12 * step(0.75, 0.95, cloud(t * 40, 2))) * Math.max(0, 1 - Math.max(0, (t - 0.82) / 0.18) ** 2.2) + 0.004, (t) => (1.35 + saw(t)) * (1 - 0.97 * step(0.9, 1, t)), (t, C) => 0.62 * (C > 0 ? 1 - 0.9 * C ** 1.6 : 1 - 0.25 * step(-0.75, -0.95, C)), (x, y, C) => worn(x, y, { bright: step(0.72, 0.86, C), dark: Math.max(0.6 * line(C, 0.62, 0.05), 0.55 * line(C, -0.42, 0.05)) }), 420, 44);
      k.bar(2.1, 3.3, () => [2.1, 1.1], k.metal, { rings: 6, sharp: 8, power: 0.6 }); k.across(2.6, -3.9, 3.9, () => [0.62, 0.7], k.metal, { rings: 20, power: 0.55 }); k.bar(-9.8, -8.2, () => [1, 0.9], k.metal, { rings: 8, sharp: 6, power: 0.6 });
    } },
    // The lower jaw of a large beast, with all of its teeth.
    "jawbone-greatsword": { handle: (k) => { grip(-8.6, 3, "wrap", 0.56)(k); }, metal: (k) => {
      const look = ivory(k.color), path = through([[3, -0.3, 0], [10, -1.3, 0], [22, -1.9, 0], [34, -0.4, 0], [43, 3.4, 0]]), way = (t) => path(t).slice(0, 2), wide = (t) => (2.15 + 0.5 * Math.sin(t * 9 + 1) * (1 - t) - 0.7 * t) * Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2) + 0.004;
      slab(k, way, wide, (t) => wide(t) * (0.95 + 0.12 * Math.sin(t * 21)), (t, C) => (1.15 - 0.55 * t) * (1 - 0.45 * Math.abs(C) ** 2), (x, y, C, t) => look(x * 0.8, y, Math.max(0.35 * line(C, 0.52, 0.08), 0.6 * step(0.3, 0.2, Math.hypot((x - 9) * 0.45, y + 0.3)), 0.25 * step(0.4, 1, -C))), 130, 40);
      const edge = (t) => { const [x, y] = way(t); return [x, y + wide(t) * 0.86]; }; teeth(k, edge, 15, (t) => unit([0.55, 1, 0]), (x, a) => look(x * 1.3, a, 0.04), { long: 3.1, r: 0.95, from: 0.1, to: 0.94 });
      teeth(k, (t) => { const [x, y] = way(t); return [x, y - wide(t) * 0.85]; }, 4, () => unit([0.8, -1, 0]), (x, a) => look(x, a, 0.15), { long: 1.7, r: 0.7, from: 0.55, to: 0.95, seed: 4 });
      // The joint of the jaw is its guard.
      orb(k, [4, -2.7, 0], [1.9, 1.5, 1.15], look); orb(k, [3.6, 1.9, 0], [1.5, 1.3, 1.05], look); k.wire(through([[4.2, -3, 0], [2.6, -4.8, 0], [3.4, -6.4, 0]]), (t) => 0.95 * (1 - t) ** 0.6 + 0.05, look, { rings: 20, sides: 12 });
      wound(k, 2.1, 5.6, () => [2, 1.3], strap(k, 0.2), { size: 0.36, mid: (x) => -0.4 }); bone(k, [-10.6, 0, 0], [-8.2, 0, 0], 0.62, 1.7);
    } },
    // A very large half-moon. Its top is flat, and a lump of iron is its counterweight.
    "executioners-crescent-axe": { handle: longShaft(-11, 29.6), metal: (k) => {
      const X = 23.5, worn = rusty(k, 0.35);
      k.m.surface(80, 120, (t, a) => { const c = pow(Math.cos(a), 0.72), half = 1.9 + 9.6 * t ** 2.6, y = 0.3 + (12.6 - 5.6 * c * c * t ** 1.4 - 0.3) * t, x = c * half; return { at: k.at(X + x, y, pow(Math.sin(a), 0.7) * 1.1 * (1 - 0.94 * t ** 0.9) * (t === 1 ? 0.2 : 1)), ...worn(x, y, { bright: step(0.86, 0.92, t), dark: Math.max(0.6 * line(t, 0.84, 0.014), 0.7 * line(t, 0.6, 0.012), t < 0.56 ? 0.75 * line(Math.abs(x) + (y - 4) * 0.4, 1.1, 0.16) : 0) }) }; });
      k.bar(X - 3.4, X + 3.4, () => [1.45, 1.25], worn, { rings: 10, power: 0.5, sharp: 14 }); k.across(X, -6.4, -0.8, (y) => [2.3 + 0.3 * step(-4, -4.3, y), 1.65 + 0.25 * step(-4, -4.3, y)], (y, a) => worn(y, a * 2, { dark: 0.6 * line(y, -4.1, 0.14) }), { rings: 30, sides: 28, power: 0.3, sharp: 14 });
      for (const x of [-1.2, 1.2]) for (const z of [1.65, -1.65]) orb(k, [X + x, -2.6, z], [0.42, 0.42, 0.3], k.metal, 8, 10); k.bar(28.2, 30.2, () => 1, worn, { rings: 6, sharp: 14, power: 0.6 });
    } },
    // Two bows of steel. Both ends of each are welded to the shaft, so that together they are a ring.
    "closed-hook-axe": { handle: longShaft(-11, 34), metal: (k) => {
      const worn = rusty(k, 0.35), M = 23.6;
      for (const s of [1, -1]) {
        const path = (t) => [M - 10.4 * Math.cos(Math.PI * t), s * 7.8 * Math.sin(Math.PI * t) ** 0.8], out = (t) => 0.5 + 3.5 * Math.sin(Math.PI * t) ** 1.5, inn = (t) => 0.6 + 0.85 * Math.sin(Math.PI * t);
        slab(k, path, s > 0 ? out : inn, s > 0 ? inn : out, (t, C) => 0.75 * (C * s > 0 ? 1 - 0.92 * Math.abs(C) ** 1.3 : 1), (x, y, C) => worn(x, y, { bright: step(0.72, 0.85, C * s), dark: Math.max(0.6 * line(C * s, 0.62, 0.05), 0.4 * line(C * s, -0.4, 0.06)) }), 130, 40);
        // A hook at the inner side, at both ends.
        for (const e of [1, -1]) k.wire(through([[M + e * 9.4, s * 3.6, 0], [M + e * 7.4, s * 4.4, 0], [M + e * 5.6, s * 3.4, 0]]), (t) => 0.62 * (1 - t) ** 0.7 + 0.04, k.metal, { rings: 18, sides: 10 });
      }
      for (const x of [M - 10.4, M + 10.4]) { k.bar(x - 1.5, x + 1.5, (v) => 1.1 + 0.25 * Math.sin(v * 5), worn, { rings: 16, sharp: 8 }); } k.bar(M + 11.4, M + 12.8, (x) => 0.9 * (1 - (x - M - 11.4) / 1.6) + 0.05, k.metal, { rings: 8 });
    } },
    // Two jaws at both sides of the shaft, tied to it with raw hide.
    "jawbone-double-axe": { handle: longShaft(-11, 31), metal: (k) => {
      const look = ivory(k.color), M = 23.5;
      for (const s of [1, -1]) {
        const path = through([[M - 6.6, 0.9 * s, 0], [M - 8.2, 4.4 * s, 0], [M - 4.6, 8 * s, 0], [M + 1.6, 8.7 * s, 0], [M + 7, 6.6 * s, 0], [M + 8.6, 3 * s, 0]]), way = (t) => path(t).slice(0, 2), w = (t) => 2.15 + 0.35 * Math.sin(t * 13 + s) - 1.3 * step(0.7, 1, t);
        slab(k, way, w, w, (t, C) => 1.2 * (1 - 0.45 * C * C), (x, y, C) => look(x, y + s * 5, 0.3 * line(C, 0.1, 0.08)), 100, 32);
        // Its branches, which lie on the shaft.
        for (const [a, b] of [[[M - 5, 5.6], [M - 2.6, 0.2]], [[M + 4, 6.8], [M + 2.4, 0.2]]]) k.wire(through([[a[0], a[1] * s, 0], [(a[0] + b[0]) / 2 + 0.4, 3.2 * s, 0.2], [b[0], b[1] * s, 0]]), (t) => 1.5 - 0.3 * Math.sin(Math.PI * t), (x, a1) => look(x, a1, 0.1), { rings: 26, sides: 14 });
        const D = (t) => { const [x, y] = way(t), [x1, y1] = way(Math.min(1, t + 0.01)), [x0, y0] = way(Math.max(0, t - 0.01)), l = Math.hypot(x1 - x0, y1 - y0); return [(-(y1 - y0) / l) * s, ((x1 - x0) / l) * s]; };
        teeth(k, (t) => { const [x, y] = way(t), [dx, dy] = D(t); return [x + dx * 1.7, y + dy * 1.7]; }, 9, (t) => D(t), (x, a) => bloody(look(x * 1.2, a, 0.04), k.color, x, a, 0.42), { long: 2.7, r: 0.85, from: 0.12, to: 0.88, seed: s + 2 });
      }
      wound(k, M - 4.6, M - 0.8, () => [1.75, 1.55], strap(k, 0.75), { size: 0.4, lean: 1 }); wound(k, M + 0.9, M + 4.2, () => [1.75, 1.55], strap(k, 0.75), { size: 0.4, lean: -1 });
      for (const [y, l] of [[1.2, 4], [-0.8, 3]]) k.wire(through([[M - 4.4, y, 1.2], [M - 5.6, y * 1.5, 1.7], [M - 4.4 - l, y * 1.2, 1.4]]), () => 0.24, strap(k, 0.75), { rings: 18, sides: 8 });
    } },
    // Cast iron. On both faces and on its sides are signs that stand out, to brand with.
    "branding-hammer": { handle: longShaft(-11, 26.5), metal: (k) => {
      const X = 24, burnt = (x, y, o = {}) => { const l = k.metal(x, y, o); return { color: mix(l.color, BLACK, 0.35 * cloud(x * 1.4, y * 1.3)), shine: 0.5 }; };
      k.across(X, -6.6, 6.6, (y) => { const n = step(4.4, 4.7, Math.abs(y)); return [3.2 + 0.55 * n, 2.9 + 0.55 * n]; }, (y, a) => burnt(y, a * 3, { dark: 0.8 * line(Math.abs(y), 4.5, 0.16) }), { rings: 46, sides: 40, power: 0.24, sharp: 26 });
      // The sign: a ring, a cross that stands on its head, and two horns.
      const sign = (at, r) => { const bar = (a, b, w = 0.34) => k.wire((t) => at(...mix(a, b, Math.min(1, Math.max(0, t)))), () => w, (x, a1) => burnt(x, a1, { bright: 0.9 }), { rings: 12, sides: 8 }); k.wire((t) => at(Math.cos(t * TAU) * r, Math.sin(t * TAU) * r), () => 0.34, (x, a) => burnt(x, a, { bright: 0.9 }), { rings: 44, sides: 8, closed: true }); bar([-r, 0], [r, 0]); bar([-r * 0.45, -r * 0.62], [-r * 0.45, r * 0.62]); for (const s of [1, -1]) bar([r * 0.1, 0], [r * 0.72, s * r * 0.62]); };
      for (const s of [1, -1]) { sign((a, b) => [X + a, 6.75 * s, b], 2.5); sign((a, b) => [X + a, b, 2.98 * s], 2.2); }
      k.bar(X - 4.6, X - 2.9, () => [1.35, 1.2], burnt, { rings: 8, sharp: 8, power: 0.6 }); k.bar(X + 3, X + 4.4, () => [1.35, 1.2], burnt, { rings: 8, sharp: 8, power: 0.6 }); k.bar(-11.8, -10.4, () => 1, burnt, { rings: 6, sharp: 6 });
    } },
    // Larger than the Scythe. Bones hold the blade on the shaft.
    "reapers-bone-scythe": { handle: (k) => { k.bar(-14, 31, (x) => 0.66 + 0.07 * Math.sin(x * 0.9) + 0.16 * bump(x, -14, 1.4) + 0.15 * bump(x, -8, 0.6) + 0.15 * bump(x, 12, 0.6), k.wood, { rings: 100, sides: 14, mid: (x) => [0.5 * Math.sin((x - 4) * 0.13) * step(4, 12, Math.abs(x - 0)), 0] }); }, metal: (k) => {
      const look = ivory(k.color), steel = { ...k, color: share(k.color, [0.42, 0.42, 0.46]) }, X = 31.5, path = (t) => [X + 1 + 6.4 * Math.sin(Math.PI * Math.min(1, t * 1.05) * 0.6) - 17.5 * t ** 2.1, 1.4 + 27.5 * t - 2.5 * t ** 3];
      slab(k, path, (t) => 0.95 * (1 - 0.9 * step(0.5, 1, t)) + 0.35 * step(0.16, 0.1, Math.abs(t - 0.2)), (t) => (3 - 0.9 * t) * (1 - t ** 3.4) + 0.004, (t, C) => 0.55 * (C < 0 ? 1 - 0.93 * Math.abs(C) ** 1.2 : 1), (x, y, C, t) => { const l = k.metal(x, y, { bright: step(0.7, 0.85, -C), dark: 0.6 * line(-C, 0.6, 0.05) }); return { color: share(l.color, C < -0.7 ? [0.72, 0.72, 0.76] : [0.42, 0.42, 0.45]), shine: 1 }; }, 140, 40);
      // Ribs reach around the root of the blade. A skull sits where the shaft ends.
      for (let i = 0; i < 5; i++) for (const z of [1, -1]) { const x = X - 4.4 + 1.75 * i; k.wire(through([[x, -1.1, 0], [x + 0.5, 0.2, 1.5 * z], [x + 1.2, 2.6, 1.35 * z], [x + 1.5, 4.7 - 0.3 * i, 0.55 * z]]), (t) => 0.5 * (1 - 0.6 * t), look, { rings: 24, sides: 10 }); }
      for (let i = 0; i < 6; i++) { const x = X - 5 + 1.6 * i; orb(k, [x, -1.25, 0], [0.78, 0.72, 0.85], look, 10, 14); cone(k, [x, -1.6, 0], [x - 0.5, -3, 0], 0.42, look, 8); }
      skullAt(k, [X + 4.4, -0.9, 0], [-0.1, -0.75, 0.65], [1, -0.1, 0], 0.86); bone(k, [X - 7.6, 0.75, 0.6], [X - 3, 0.9, 0.7], 0.45, 1.6); bone(k, [X - 7.6, 0.75, -0.6], [X - 3, 0.9, -0.7], 0.45, 1.6); wound(k, X - 7, X - 5.4, () => [1.35, 1.2], strap(k), { size: 0.32 });
    } },
    // Two large bones that are ground to edges, and tied to each other where the blade bends. Dry blood is on its outer side.
    "recurved-bone-blade": { handle: (k) => { k.bar(-8.6, 3, (x) => [0.62 + 0.09 * Math.sin(x * 5.2) , 0.52 + 0.08 * Math.sin(x * 5.2)], (x, a) => ({ color: mix(k.color, BLACK, 0.12 + 0.5 * (0.5 + 0.5 * Math.sin(x * 5.2 + a)) + 0.2 * cloud(x, a * 2)), shine: 0.06 }), { rings: 80, sides: 14, mid: (x) => [-0.03 * (x + 3) ** 2 * 0.35, 0] });
      // The end of the strip hangs down.
      k.wire(through([[-7.6, 0.5, 0.4], [-9.4, 1.4, 0.7], [-12, 1.1, 0.6], [-14.2, 1.9, 0.4]]), (t) => 0.42 * (1 - 0.4 * t), (x, a) => ({ color: mix(k.color, BLACK, 0.2 + 0.4 * cloud(x, a)), shine: 0 }), { rings: 26, sides: 8 }); }, metal: (k) => {
      const look = ivory(k.color), chip = (t, s) => 0.38 * step(0.62, 0.8, cloud(t * 46, s)), cut = (C, x) => 0.18 * step(0.55, 0.7, cloud(x * 0.55, C * 2 + 3));
      // Along both bones: x and y of the middle. It bends to the edge, with a corner.
      const low = (t) => [3 + 21 * t, -0.4 - 3.6 * t ** 1.3], high = (t) => { const a = t; return [21.6 + 19.5 * a - 4.6 * a * a, -4.4 + 1.6 * a + 14.5 * a ** 1.9]; };
      const red = (x, y, C, much) => { const l = look(x * 0.8, y, 0.3 * line(C, 0.45, 0.07) + cut(C, x)), wet = step(0.5, 0.62, much * (0.45 + 0.75 * cloud(x * 0.55, y * 0.5 + 4)) + 0.22 * (cloud(x * 2.2, y * 2) - 0.5)); return { ...l, color: mix(l.color, share(k.color, BLOOD).map((v) => v * (0.7 + 0.5 * cloud(x * 1.6, y * 2))), 0.9 * wet) }; };
      slab(k, low, (t) => 1.9 + 1.5 * t - chip(t, 1), (t) => 1.6 + 0.8 * t - chip(t, 5), (t, C) => 0.95 * (1 - 0.72 * Math.max(0, C) ** 1.3) * (1 - 0.3 * Math.abs(C)), (x, y, C, t) => red(x, y, C, 0.75 * step(0.1, -0.7, C) * step(0.2, 1, t)), 130, 40);
      slab(k, high, (t) => (3.5 - 1.7 * t - chip(t + 2, 2)) * (1 - t ** 5) + 0.004, (t) => (2.9 - 1.6 * t + 1.6 * bump(t, 0.1, 0.08)) * (1 - t ** 5) + 0.004, (t, C) => 0.9 * (1 - 0.5 * t) * (1 - 0.72 * Math.max(0, C) ** 1.3) * (1 - 0.3 * Math.abs(C)), (x, y, C, t) => red(x + 7, y, C, 0.95 * Math.max(step(0.15, -0.6, C), step(0.5, 0.95, t))), 130, 40);
      wound(k, 20.4, 25, (x) => [4, 1.45], strap(k, 0.1), { size: 0.42, lean: 2.2, mid: (x) => -3.55 }); k.wire(through([[20.8, -0.8, 1.1], [18.8, 0.2, 1.4], [16.6, 0, 1.3]]), () => 0.3, strap(k), { rings: 18, sides: 8 });
      // Pieces of bone that lie on each other protect the fingers.
      for (let i = 0; i < 3; i++) for (const s of [1, -1]) k.wire(through([[3.2 + 0.35 * i, 0.4 * s, 0.3 - 0.3 * i], [3.1 + 0.4 * i, (2.2 - 0.3 * i) * s, 0.4 - 0.35 * i], [1.6 + 0.6 * i, (3.9 - 0.7 * i) * s, 0.2 - 0.2 * i], [0.1 + 0.9 * i, (4.3 - 0.9 * i) * s, 0]]), (t) => 0.78 * (1 - t) ** 0.55 + 0.05, (x, a) => bloody(look(x * 1.5 + i, a, 0.08), k.color, x + i, a, 0.6), { rings: 26, sides: 12 });
      bone(k, [-10.6, -0.55, 0], [-8.2, -0.4, 0], 0.5, 1.7);
    } },

    // ---- Staffs of the church ----
    // Rough wood with knots, scratches, and dark places where the hands were. Thin hoops keep its ends from splitting.
    "penitents-quarterstaff": { handle: (k) => k.bar(-BELOW, 29, (x) => 0.62 + 0.05 * Math.sin(x * 0.5) + [-24, -15.5, -9, 8.5, 14, 22].reduce((n, q, i) => n + (0.16 + 0.05 * (i % 2)) * bump(x, q, 0.7), 0), (x, a) => { const l = k.wood(x, a), sweat = 0.42 * Math.max(bump(x, 0, 4.2), 0.7 * bump(x, -13, 3)), scratch = 0.5 * step(0.1, 0.05, Math.abs(every(x + 0.7 * Math.sin(a * 2 + x), 3.7))) * step(0.5, 0.62, cloud(x * 0.6, a * 2)); return { color: mix(mix(l.color, WHITE, 0.25 * scratch), BLACK, sweat + 0.25 * line(cloud(x * 0.25, a * 3), 0.5, 0.05)), shine: 0.05 + 0.3 * sweat }; }, { rings: 160, sides: 16, mid: crooked(0.45) }), metal: (k) => {
      const worn = rusty(k, 0.9); for (const [a, b] of [[-BELOW + 0.7, -BELOW + 1.7], [-BELOW + 2.6, -BELOW + 3.5], [25.2, 26.1], [27.2, 28.2]]) k.bar(a, b, () => 0.86, (x, c) => worn(x, c * 1.5), { rings: 6, sides: 18, sharp: 10, mid: crooked(0.45) });
    } },
    // Forged iron with lines and prayers, and a head like a prism at both ends. Leather is around its middle.
    "clerical-iron-staff": { handle: (k) => { k.bar(-8.5, 6.5, (x) => 0.78 + 0.05 * Math.sin(x * 6), (x, a) => k.wrap(x, a), { rings: 80, sides: 14 }); }, metal: (k) => {
      k.bar(-BELOW + 3, 25, () => 0.56, (x, a) => k.metal(x, a, { dark: Math.abs(x) > 8 ? Math.max(0.8 * line(every(x, 5.4), 0, 0.12), 0.8 * line(every(x, 5.4), 0.5, 0.1), 0.75 * step(0.35, 0.28, Math.abs(every(a, TAU / 3))) * script(x * 1.1 + 40, a, 1.1, 0.7) * step(1, 1.2, Math.abs(every(x, 5.4)))) : 0 }), { rings: 260, sides: 24 });
      for (const [from, to] of [[23.6, 31], [-BELOW - 0.6, -BELOW + 6]]) { k.m.surface(50, 72, (t, a) => { const x = from + (to - from) * t, u = Math.abs(t * 2 - 1), q = every(a, TAU / 6), r = ((1.62 - 0.55 * step(0.62, 1, u)) * Math.cos(Math.PI / 6)) / Math.cos(q) * ends(t, 60), cross = Math.max(line(q, 0, 0.09) * step(0.62, 0.56, u), line(x - (from + to) / 2 - 0.7, 0, 0.14) * step(0.3, 0.24, Math.abs(q))); return { at: k.at(x, Math.cos(a) * r, Math.sin(a) * r), ...k.metal(x, Math.floor((a / TAU) * 6 + 0.5) * 3 + q, { bright: 0.7 * step(0.43, 0.5, Math.abs(q)), dark: Math.max(0.9 * cross, 0.6 * line(u, 0.66, 0.03)) }) }; }); }
      for (const x of [-9, 7]) k.bar(x - 0.5, x + 0.5, () => 0.98, k.metal, { rings: 6, sharp: 7 });
    } },
    // Ebony in old silver. At its top is a cross, and a snake that winds around it.
    "bishops-serpent-cross-staff": { handle: (k) => k.bar(-BELOW + 3, 19.6, (x) => 0.6, (x, a) => ({ color: mix(k.color, BLACK, 0.1 + 0.35 * cloud(x * 0.3, a * 3)), shine: 0.7 }), { rings: 80, sides: 14 }), metal: (k) => {
      const silver = (x, a, o = {}) => { const l = k.metal(x, a, o); return { color: mix(l.color, BLACK, 0.25 * step(0.4, 0.8, cloud(x * 1.5, a))), shine: 1.2 }; };
      // Vines and thorns wind around the shaft between bands.
      for (const [a, b] of [[-BELOW + 5, -7.5], [6, 18.5]]) for (const o of [0, Math.PI]) { k.wire((t) => { const x = a + (b - a) * t, q = x * 0.75 + o; return [x, Math.cos(q) * 0.78, Math.sin(q) * 0.78]; }, () => 0.2, silver, { rings: 170, sides: 8 }); for (let i = 0; i < (b - a) / 2.2; i++) { const x = a + 1 + 2.2 * i, q = x * 0.75 + o, c = Math.cos(q), s = Math.sin(q); cone(k, [x, c * 0.8, s * 0.8], [x + 0.9, c * 1.55 - s * 0.3, s * 1.55 + c * 0.3], 0.24, silver, 7); } }
      for (const x of [-BELOW + 4.4, -7, 5.4, 19]) { k.bar(x - 0.75, x + 0.75, (v) => 0.95 + 0.3 * bump(v, x, 0.32), silver, { rings: 14, sides: 18, sharp: 8 }); } k.bar(-7, -6, () => 0.8, silver, { rings: 4 });
      k.bar(-BELOW - 1.6, -BELOW + 4, (x) => 0.85 * Math.min(1, (x + BELOW + 1.7) / 4.6) + 0.04, silver, { rings: 26, sides: 12, power: 0.8 });
      // The knob below the cross.
      k.m.surface(30, 48, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), rib = 0.5 + 0.5 * Math.cos(a * 8), r = Math.sin(b) * (1.75 + 0.22 * rib); return { at: k.at(21.4 - Math.cos(b) * 1.5, Math.cos(a) * r, Math.sin(a) * r), ...silver(t * 5, a * 2, { dark: 0.65 * (1 - rib) ** 2 }) }; });
      // The cross: arms that grow broad, three buds at each end, and leaves in its corners.
      const M = 32, flare = (d) => 0.62 + 0.75 * step(0.35, 1, d) ** 1.4, groove = (d, v) => 0.55 * line(Math.abs(every(v, TAU / 2)), 0, 0.14) * step(1, 0.9, d);
      k.bar(22.4, 38, (x) => [flare(Math.abs(x - M) / (x > M ? 6 : 9.6)), 0.62], (x, v) => silver(x, v * 2, { bright: 0.35, dark: Math.max(groove(Math.abs(x - M) / 6, v - TAU / 4), 0.6 * line(x, 37, 0.14)) }), { rings: 70, sides: 24, power: 0.4, sharp: 40 });
      k.across(M, -5.8, 5.8, (y) => [flare(Math.abs(y) / 5.8), 0.62], (y, v) => silver(y, v * 2, { bright: 0.35, dark: Math.max(groove(Math.abs(y) / 5.8, v - TAU / 4), 0.6 * line(Math.abs(y), 4.9, 0.14)) }), { rings: 60, sides: 24, power: 0.4, sharp: 40 });
      for (const [x, y, c, d] of [[38, 0, 1, 0], [M, 5.8, 0, 1], [M, -5.8, 0, -1]]) { orb(k, [x + c * 0.9, y + d * 0.9, 0], [0.8, 0.8, 0.62], silver, 12, 16); for (const q of [1, -1]) orb(k, [x + d * q * 1.15, y + c * q * 1.15, 0], [0.7, 0.7, 0.56], silver, 12, 16); cone(k, [x + c * 1.5, y + d * 1.5, 0], [x + c * 2.7, y + d * 2.7, 0], 0.36, silver, 8); }
      for (const c of [1, -1]) for (const d of [1, -1]) k.wire(through([[M + c * 0.7, d * 0.7, 0], [M + c * 1.9, d * 1.7, 0], [M + c * 3.1, d * 2.1, 0], [M + c * 3.2, d * 3.1, 0], [M + c * 2.4, d * 3, 0]]), (t) => 0.32 * (1 - 0.6 * t), silver, { rings: 30, sides: 8 });
      // A snake climbs up the cross. It passes in front of the arms, and its head with the horns of a ram looks ahead above them.
      const turnAt = (x) => TAU / 4 + (M - x) * 0.92, coil = (x) => { const r = 1.5 - 0.25 * step(27, 23, x), q = turnAt(x); return [x, Math.cos(q) * r, Math.sin(q) * r * 0.95]; }, END = [36.1, 4.5, 0.35];
      const way = through([...Array.from({ length: 34 }, (_, n) => coil(22.8 + (n * 10.6) / 33)), [34.6, 1.9, 0.9], [35.7, 2.5, 0.6], [36.3, 3.5, 0.4], END]);
      const scales = (x, v) => { const l = silver(x * 1.3, v * 2, { dark: 0.4 * step(0.35, 0.9, Math.sin(x * 9 + v * 2) * Math.sin(v * 4)) }); return { color: mix(l.color, BLACK, 0.32), shine: 1.2 }; };
      k.wire(way, (t) => 0.12 + 0.58 * step(0, 0.3, t) - 0.16 * step(0.8, 0.97, t), scales, { rings: 260, sides: 14 });
      orb(k, [END[0] - 0.1, END[1] + 0.5, END[2]], [0.62, 1.15, 0.78], scales, 16, 20); orb(k, [END[0] - 0.55, END[1] + 0.9, END[2]], [0.26, 0.85, 0.5], scales, 10, 14);
      for (const z of [1, -1]) { orb(k, [END[0] + 0.3, END[1] + 0.75, END[2] + z * 0.55], [0.2, 0.22, 0.16], (x, v) => ({ color: share(k.color, [0.12, 0.1, 0.1]), shine: 1.4 }), 8, 10); k.wire((t) => { const v = 0.5 + t * TAU * 0.85, r = 0.95 * (1 - 0.5 * t); return [END[0] + 0.1 + r * Math.sin(v), END[1] - 0.5 - r * Math.cos(v) * 0.9 + 0.4, END[2] + z * (0.5 + 0.55 * t)]; }, (t) => 0.27 * (1 - t) ** 0.6 + 0.04, silver, { rings: 32, sides: 8 }); }
    } },
    // Gold and silver. Thorns and saints are around the shaft, and at its top is a cross in the rays of the sun, with a stone as
    // red as blood.
    "archbishops-crown-staff": { handle: (k) => {
      const silver = (x, a, o = {}) => ({ ...k.metal(x, a, o), shine: 1.2 }); k.bar(-BELOW + 1, 22, () => 0.62, silver, { rings: 90, sides: 14 });
      // Small saints stand in a ring below the head.
      for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.785, c = Math.cos(a) * 1.05, s = Math.sin(a) * 1.05; k.bar(13.4, 17, (x) => 0.55 - 0.07 * (x - 13.4), (x, b) => silver(x, b + i, { dark: 0.4 * step(0.3, 1, Math.sin(b * 5)) }), { rings: 16, sides: 12, mid: () => [c, s] }); orb(k, [17.4, c, s], [0.48, 0.42, 0.42], silver, 10, 12); }
      const M = 30; for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU, L = i % 2 ? 6.6 : 5.6; cone(k, [M + Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0], [M + Math.cos(a) * L, Math.sin(a) * L, 0], 0.5, (x, b) => silver(x, b, { bright: 0.4 }), 8); }
      k.wire((t) => [M + Math.cos(t * TAU) * 3.5, Math.sin(t * TAU) * 3.5, 0], () => 0.42, silver, { rings: 60, sides: 10, closed: true });
    }, metal: (k) => {
      const gold = (x, a, o = {}) => ({ ...k.metal(x, a, o), shine: 1.3 }), M = 30;
      for (const o of [0, Math.PI]) { k.wire((t) => { const x = -BELOW + 3 + (BELOW + 9) * t, near = bump(x, 0, 4.5), q = x * 0.62 + o; return [x, Math.cos(q) * (0.84 - 0.1 * near), Math.sin(q) * (0.84 - 0.1 * near)]; }, () => 0.24, gold, { rings: 220, sides: 8 }); for (let i = 0; i < 17; i++) { const x = -BELOW + 4 + 2.4 * i; if (Math.abs(x) < 4.5 || x > 11.5) continue; const q = x * 0.62 + o, c = Math.cos(q), s = Math.sin(q); cone(k, [x, c * 0.85, s * 0.85], [x + 1, c * 1.75 - s * 0.35, s * 1.75 + c * 0.35], 0.28, gold, 7); } }
      for (const x of [-BELOW + 1.6, -5.4, 5.4, 12.6, 18.4]) k.bar(x - 0.7, x + 0.7, (v) => 1.05 + 0.45 * bump(v, x, 0.35) + (x > 12 ? 0.5 : 0), gold, { rings: 14, sides: 20, sharp: 8 }); k.bar(-BELOW - 1, -BELOW + 1.6, (x) => 0.95 * Math.min(1, (x + BELOW + 1.1) / 2) + 0.04, gold, { rings: 14 });
      k.bar(18.6, 24.4, (x) => 0.85 + 0.9 * bump(x, 21, 1) + 0.5 * bump(x, 23.6, 0.5), gold, { rings: 40, sides: 24, sharp: 14 });
      // The cross with broad ends, and long rays between its arms.
      const flare = (d) => 0.7 + 0.95 * step(0.45, 1, d) ** 1.3; k.bar(M - 6.6, M + 7.6, (x) => [flare(Math.abs(x - M) / 7.4), 0.72], (x, a) => gold(x, a * 2, { dark: 0.5 * line(Math.abs(x - M), 6, 0.14) }), { rings: 60, sides: 24, power: 0.35, sharp: 40 }); k.across(M, -7.2, 7.2, (y) => [flare(Math.abs(y) / 7.2), 0.72], (y, a) => gold(y, a * 2, { dark: 0.5 * line(Math.abs(y), 5.9, 0.14) }), { rings: 60, sides: 24, power: 0.35, sharp: 40 });
      for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + TAU / 8, c = Math.cos(a), s = Math.sin(a); k.wire((t) => { const d = 2.2 + 5.6 * t, w = 0.32 * Math.sin(t * TAU * 1.5); return [M + c * d - s * w, s * d + c * w, 0]; }, (t) => 0.62 * (1 - t) ** 0.7 + 0.05, gold, { rings: 36, sides: 10 }); }
      for (const [x, y] of [[M + 7.9, 0], [M, 7.5], [M, -7.5]]) orb(k, [x, y, 0], [0.72, 0.72, 0.65], gold, 10, 14);
      k.wire((t) => [M + Math.cos(t * TAU) * 1.95, Math.sin(t * TAU) * 1.95, 0], () => 0.55, gold, { rings: 44, sides: 10, closed: true });
      const red = share(k.color, [0.72, 0.06, 0.1]); for (const z of [1, -1]) k.m.surface(20, 40, (t, a) => { const r = 1.7 * (1 - t) + 0.01, f = Math.floor((a / TAU) * 8), light = 0.5 + 0.5 * Math.sin(f * 2.3 + (t > 0.45 ? 2 : 0)), h = t > 0.45 ? 1.35 : 0.75 + (0.6 * t) / 0.45, edge = Math.max(line(Math.abs(every(a, TAU / 8)), TAU / 16, 0.05), line(t, 0.45, 0.04)); return { at: k.at(M + Math.cos(a) * r, Math.sin(a) * r, z * h), color: red.map((v) => v * (0.9 + 0.7 * light) + 0.3 * edge + 3 * step(0.34, 0.2, Math.hypot(Math.cos(a) * r - 0.6, Math.sin(a) * r + 0.6))), shine: 3 }; }); // A shine of 3 is a gem.
    } },
  };
  for (const name in ARMS) { NV.REAL_ART[name] = held(ARMS[name].metal, false); NV.REAL_ART[`${name}-handle`] = held(ARMS[name].handle, false); }
})((globalThis.NV ??= {}));
