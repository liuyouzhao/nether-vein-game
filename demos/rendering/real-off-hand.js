// How the Real adapter draws the things that only the off hand can hold. They are only held: light, glow and sparks are effects.
((NV) => {
  const { add, sub, unit, cross, dot, step, bump } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const line = (x, at, half) => step(half, half * 0.5, Math.abs(x - at)), every = (x, n) => (x / n - Math.round(x / n)) * n;
  const hand = (draw, down) => (m, tint, slot) => { const s = slot === "offHand" ? -1 : 1; if (!m.palms[s].way) return; m.fine = true; draw(NV.handTools(m, s, tint, down), tint); m.fine = false; };

  // A turned shape around the thing. rows are [how far along, radius], and look(x, a) gives the colour.
  const turned = (k, rows, look, { rings = 70, sides = 40 } = {}) => {
    const N = rows.length - 1;
    k.m.surface(rings, sides, (t, a) => { const q = Math.min(N - 1e-6, t * N), i = Math.floor(q), [x, r] = mix(rows[i], rows[i + 1], q - i); return { at: k.at(x, Math.cos(a) * r, Math.sin(a) * r), ...look(x, a, r) }; });
  };
  // The last surface is the inner side of something hollow.
  const inwards = (m) => m.surfaces.at(-1).normals.forEach((n) => { for (const i of [0, 1, 2]) n[i] = -n[i]; });
  const hoop = (k, x, r, thick, turn, look = k.metal) => k.wire((t) => { const a = t * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r; return [x + s * Math.cos(turn[0]), c * Math.cos(turn[1]) - s * Math.sin(turn[0]) * Math.sin(turn[1]), c * Math.sin(turn[1]) + s * Math.sin(turn[0]) * Math.cos(turn[1])]; }, () => thick, look, { rings: 56, sides: 8, closed: true });
  // A stone or a crystal with six flat sides. Every side has one tone, so its edges are sharp.
  const STONE = 3; // As a shine, this is a crystal or a gem. See real-painter.js.
  const prism = (at, color, rows, seed = 0) => (t, a) => {
    const N = 6, x = Math.min(rows.length - 1 - 1e-3, t * (rows.length - 1)), i = Math.floor(x), [far, r] = mix(rows[i], rows[i + 1], x - i), n = Math.floor((a / TAU) * N) % N, b = (((a / TAU) * N) % 1 - 0.5) * (TAU / N), R = Math.max(0.01, (r * Math.cos(Math.PI / N)) / Math.cos(b));
    const light = 0.5 + 0.5 * Math.sin(n * 2.4 + i * 1.9 + seed), edge = Math.max(step(0.42, 0.5, Math.abs(b) / (TAU / N)), step(0.94, 1, x - i)), glint = step(0.16, 0.05, Math.abs(b / (TAU / N) + 0.25 - 0.3 * (x - i))) * (n % 2);
    return { at: at(far, Math.cos(a) * R, Math.sin(a) * R), color: color.map((v) => v * (0.75 + 0.85 * light) + 0.9 * edge + 1.1 * glint), shine: STONE };
  };

  // ---- Soul Lantern ----
  // A narrow cage with pointed arches. The hand holds its ring, and it hangs down.
  const TOP = 4.6, LOW = 11.4, WIDE = 2.05, SIX = 6;
  const flatRound = (a, r) => (r * Math.cos(Math.PI / SIX)) / Math.cos(every(a - Math.PI / SIX, TAU / SIX));
  function lantern(m, tint, slot) {
    const at = NV.hangsFromHand(m, slot, 14.4, 2.6), { lathe, cord } = NV.hangingShapes, c = rgb(tint);
    const metal = (x, y, more = 0) => ({ color: mix(mix(c, BLACK, 0.18 + 0.34 * step(0.45, 0.95, cloud(x * 1.3 + 5, y * 1.2))), BLACK, more), shine: 0.9 }), wire = (t, a, p) => metal(p[0] * 2 + 3, p[1] * 2);
    const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    m.fine = true;
    // The ring in the fist, and the bow that carries the roof.
    cord(m, at, arc(32, (t) => [Math.sin(t * TAU) * 1.15, 0.9 - Math.cos(t * TAU) * 1.15, 0]), 0.22, wire);
    cord(m, at, arc(20, (t) => { const a = Math.PI * (t - 0.5); return [Math.sin(a) * 1.5, 3.9 - Math.cos(a) * 1.95, 0]; }), 0.2, wire);
    // A steep roof with six sides, a row of small points and holes below.
    const facet = (rows, look, more) => { const N = rows.length - 1; m.surface(more?.rings ?? 40, 72, (t, a) => { const q = Math.min(N - 1e-6, t * N), i = Math.floor(q), [v, r] = mix(rows[i], rows[i + 1], q - i), R = flatRound(a, r); return { at: at(Math.sin(a) * R, v, Math.cos(a) * R), ...look(a, v) }; }); };
    facet([[2.5, 0.02], [2.6, 0.32], [3.2, 0.42], [3.9, 1.2], [4.5, 2.4], [4.75, 2.45], [4.8, 0.02]], (a, v) => { const edge = Math.abs(every(a, TAU / SIX)) * v < 0.4 ? 0 : 0.18, hole = line(Math.hypot(every(a - Math.PI / SIX, TAU / SIX) * 1.5, v - 3.85), 0, 0.26); return metal(a * 2, v * 1.4, Math.max(edge, 0.9 * hole)); }, { rings: 60 });
    // Six posts with small thorns, and a pointed arch between each two.
    for (let i = 0; i < SIX; i++) {
      const a = (i * TAU) / SIX, b = ((i + 1) * TAU) / SIX, P = (q, v) => { const p = [Math.sin(a) * (1 - q) + Math.sin(b) * q, Math.cos(a) * (1 - q) + Math.cos(b) * q].map((x) => x * WIDE * 1.03); return [p[0], v, p[1]]; };
      cord(m, at, [P(0, TOP), P(0, 8), P(0, LOW)], 0.23, wire);
      for (const side of [0, 1]) cord(m, at, arc(10, (t) => P(side ? 1 - 0.5 * t : 0.5 * t, TOP + 2.1 - 1.75 * Math.sin((t * Math.PI) / 2))), 0.13, wire);
      cord(m, at, [[Math.sin(a) * 2.35, 4.6, Math.cos(a) * 2.35], [Math.sin(a) * 2.85, 4.75, Math.cos(a) * 2.85], [Math.sin(a) * 3.05, 4.1, Math.cos(a) * 3.05]], 0.15, wire);
    }
    facet([[LOW - 0.2, 0.02], [LOW - 0.15, 2.3], [LOW + 0.2, 2.45], [LOW + 0.5, 2.1], [LOW + 1.3, 0.85], [LOW + 1.7, 0.4], [LOW + 2.2, 0.55], [LOW + 3, 0.02]], (a, v) => metal(a * 2, v * 1.6, 0.6 * line(v, LOW + 0.28, 0.09)), { rings: 60 });
    m.fine = false;
  }
  // Old, clouded glass. It does not shine by itself.
  function lanternGlass(m, tint, slot) {
    const at = NV.hangsFromHand(m, slot, 14.4, 2.6), c = rgb(tint);
    m.fine = true;
    m.surface(40, 72, (t, a) => { const v = TOP + (LOW - TOP) * t, R = flatRound(a, WIDE * 0.96) * (t === 0 || t === 1 ? 0.02 : 1), soot = Math.max(0.55 * step(0.4, 0.05, t), 0.45 * step(0.75, 1, t)), mist = cloud(a * 1.6 + Math.sin(v) * 0.6, v * 0.55); return { at: at(Math.sin(a) * R, v, Math.cos(a) * R), color: mix(mix(mix(c, WHITE, 0.3 * step(0.45, 0.85, mist)), BLACK, 0.12 + 0.35 * step(0.55, 0.1, mist)), [0.06, 0.05, 0.04], soot), shine: 0.9 }; });
    m.fine = false;
  }

  // ---- Upright things ----
  const things = {
    // The hand holds the stem, between the foot and the cup.
    chalice: (k) => {
      const inside = (x) => step(6.9, 6.7, x);
      turned(k, [[-3.6, 0.02], [-3.6, 2.3], [-3.3, 2.35], [-3, 1.7], [-2.2, 0.75], [-1, 0.5], [1, 0.5], [1.5, 0.95], [1.9, 0.95], [2.3, 0.55], [2.8, 0.9], [3.4, 1.9], [4.4, 2.45], [6.9, 2.75], [7.05, 2.7], [6.9, 2.5]], (x, a, r) => {
        const band = Math.max(0.7 * line(x, 5.9, 0.09), 0.7 * line(x, 4.5, 0.09), x > 4.55 && x < 5.85 ? 0.65 * line(Math.abs(every(a, TAU / 8)) * 3.2 + 4.6, x, 0.17) : 0, 0.6 * line(x, -3, 0.12), x > 2.6 && x < 4.4 ? 0.4 * step(0.75, 1, Math.abs(Math.cos(a * 6))) : 0);
        return k.metal(x, a * 1.6, { bright: x > 6.85 ? 1 : 0.3, dark: band });
      }, { rings: 120, sides: 64 });
      // The cup is empty and dark inside.
      k.m.surface(16, 40, (t, a) => { const r = 2.52 * (1 - t) + 0.01, x = 6.95 - 2.6 * Math.sqrt(t); return { at: k.at(x, Math.cos(a) * r, -Math.sin(a) * r), color: mix(k.color, BLACK, 0.5 + 0.42 * Math.min(1, t * 2.4)), shine: 0 }; }); inwards(k.m);
    },
    // Rings of brass that lie in each other, around a small ball. Below is a handle of metal.
    astrolabe: (k) => {
      const X = 8.6, mark = (r) => (x, a) => k.metal(x * r, a, { bright: 0.4 });
      hoop(k, X, 4.7, 0.36, [0.12, 0.15], mark(1)); hoop(k, X, 4.05, 0.27, [0.5, 1.1], mark(2)); hoop(k, X, 3.4, 0.24, [-0.6, 2.1], mark(3)); hoop(k, X, 4.35, 0.2, [1.45, 0.4], mark(4));
      // The axis, the ball, and small stars at the rings.
      k.wire((t) => [X + (t - 0.5) * 9.2 * 0.92, (t - 0.5) * 3.4, 0], () => 0.15, k.metal, { rings: 12, sides: 8 }); k.ball(X, 1.15);
      for (const [a, r, z] of [[0.6, 3.4, 0.9], [2.5, 4, -0.8], [4.1, 3.7, 1], [5.4, 4.3, -0.4]]) k.m.surface(10, 12, (t, q) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), R = 0.5; return { at: k.at(X + Math.sin(a) * r - Math.cos(b) * R, Math.cos(a) * r + Math.sin(b) * Math.cos(q) * R, z + Math.sin(b) * Math.sin(q) * R), ...k.metal(a * 3, q, { bright: 0.8 }) }; });
      k.bar(2.2, 4, (x) => 0.75 + 0.35 * bump(x, 3.2, 0.5), k.metal, { rings: 20, sharp: 8 }); k.ball(-3.4, 0.85);
    },
    "astrolabe-handle": (k) => k.bar(-3.1, 2.4, (x) => 0.55 + 0.1 * Math.cos(x * 1.5), k.wrap, { rings: 40 }),
    // Two plates and three posts. The hand holds the narrow middle.
    hourglass: (k) => {
      for (const s of [1, -1]) turned(k, [[4.5, 0.02], [4.5, 2.7], [4.85, 2.85], [5.2, 2.7], [5.35, 1.9], [5.8, 1.6], [5.9, 0.02]].map(([x, r]) => [x * s, r]), (x, a) => k.metal(x, a * 2, { bright: 0.4, dark: 0.6 * line(Math.abs(x), 4.85, 0.08) }), { rings: 42, sides: 48 });
      for (let i = 0; i < 3; i++) { const a = ((i + 0.5) / 3) * TAU; k.wire((t) => { const x = -4.6 + 9.2 * t, r = 2.35 - 0.75 * bump(x, 0, 2); return [x, Math.cos(a) * r, Math.sin(a) * r]; }, (t) => 0.23 + 0.13 * bump(t, 0.22, 0.03) + 0.13 * bump(t, 0.78, 0.03), k.metal, { rings: 50, sides: 10 }); }
    },
    // The sand can be seen in the glass. It does not run: this would be an effect.
    "hourglass-sand": (k) => turned(k, [[-4.5, 0.02], [-4.45, 1.75], [-3.2, 1.95], [-1.6, 1.3], [0, 0.3], [1.6, 1.3], [3.2, 1.95], [4.45, 1.75], [4.5, 0.02]], (x, a) => {
      const top = x > 0 ? 2.6 : -2.5 + 0.35 * Math.cos(a), sand = x > 0 ? step(top + 0.12, top - 0.12, x) : step(top + 0.12, top - 0.12, x), grain = cloud(x * 5, a * 9), glint = line(every(a - 0.7, TAU), 0, 0.14) * step(0.8, 1.6, Math.abs(x));
      return { color: mix(mix(mix(mix(k.color, BLACK, 0.68), WHITE, 0.08), mix(k.color, BLACK, 0.05 + 0.3 * grain), sand), WHITE, 0.4 * glint), shine: 0.9 };
    }, { rings: 90, sides: 48 }),
    // One long, rough crystal in the fist, with smaller ones that grew out of it.
    "prism-crystal": (k) => {
      k.m.surface(100, 96, prism((x, y, z) => k.at(x, y, z), k.color, [[-5.2, 0.02], [-3.7, 0.95], [1.5, 1.15], [8.6, 1.75], [12.4, 0.02]]));
      for (const [from, long, r, a, lean, seed] of [[2.6, 5.6, 0.85, 0.7, 0.45, 2], [3.2, 4, 0.7, 2.9, 0.6, 5], [2.4, 3.4, 0.6, 4.7, 0.7, 8]]) {
        const c = Math.cos(lean), s = Math.sin(lean), C = Math.cos(a), S = Math.sin(a);
        k.m.surface(50, 96, prism((x, y, z) => k.at(from + x * c - y * s, (x * s + y * c + 0.4) * C - z * S, (x * s + y * c + 0.4) * S + z * C), k.color, [[-0.6, r * 0.6], [long * 0.65, r], [long, 0.02]], seed));
      }
    },
  };
  // Its handle is above, and its opening below.
  const bell = {
    handbell: (k) => {
      turned(k, [[2.3, 0.02], [2.35, 0.75], [2.9, 0.8], [3.2, 1.35], [4, 1.75], [6, 2.05], [7.4, 2.6], [8.2, 3.25], [8.55, 3.3], [8.5, 3]], (x, a) => k.metal(x, a * 1.7, { bright: x > 8.1 ? 0.9 : 0.25, dark: Math.max(0.65 * line(x, 7.5, 0.09), 0.65 * line(x, 4.1, 0.09), 0.5 * line(x, 7.15, 0.07), x > 4.8 && x < 6.6 ? 0.6 * line(Math.hypot(every(a, TAU / 5) * 2, (x - 5.7) * 0.9), 0.62, 0.13) : 0) }), { rings: 110, sides: 64 });
      k.m.surface(12, 40, (t, a) => { const r = 3.02 * (1 - t) + 0.01, x = 8.5 - 2.4 * Math.sqrt(t); return { at: k.at(x, Math.cos(a) * r, -Math.sin(a) * r), color: mix(k.color, BLACK, 0.6 + 0.3 * t), shine: 0 }; }); inwards(k.m);
      k.ball(8.7, 0.72); k.ball(-2.9, 0.75);
    },
    "handbell-handle": (k) => k.bar(-2.6, 2.6, (x) => 0.52 + 0.13 * Math.cos(x * 1.25), k.wood, { rings: 30 }),
  };

  // In a hand that hangs down, a thing would lie flat. So it is turned up a little, as far as the fist allows it.
  const UP = [0, 0, 1], MOST = 1.25;
  const upward = ({ way }, { fall = 0, lying = 0 }) => {
    const c = Math.max(-1, Math.min(1, dot(way, UP))), angle = Math.acos(c), turn = Math.min(Math.max(0, angle - 0.3), MOST) * (1 - Math.min(1, Math.max(lying, Math.abs(fall))));
    if (turn < 0.01) return way;
    return unit(add(way.map((v) => v * Math.cos(turn)), unit(add(UP, way, -c)), Math.sin(turn)));
  };
  Object.assign(NV, { upward, sixSides: prism });
  for (const name in things) NV.REAL_ART[name] = hand(things[name], upward);
  // The bell hangs down like the lantern, so it never lies on the arm.
  const hanging = (palm, pose, m) => { const at = NV.hangsFromHand(m, "offHand", 9.2, 3.3); return unit(sub(at(0, 1, 0), at(0, 0, 0))); };
  for (const name in bell) NV.REAL_ART[name] = hand(bell[name], hanging);
  Object.assign(NV.REAL_ART, { "soul-lantern": lantern, "soul-lantern-glass": lanternGlass });
})((globalThis.NV ??= {}));
