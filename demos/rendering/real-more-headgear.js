// Hats, helmets and masks of bishops, hunters and cults. As in real-headgear.js, `<name>-extra` holds the parts with another
// tint, and a place on the head is [front, right, up] in shares of the head, from the chin (0) to the top of the skull (1).
((NV) => {
  const { step, bump, add: plus, unit, cross } = NV.realMath, { around, cloud } = NV.realGarments, { iron } = NV.realPlate, { place, downTo, shell, OPEN } = NV.helmetShapes;
  const { way, tube, pair, ball, leather, horned, dark, line, signed, mix, art } = NV.headgearShapes;
  const TAU = 2 * Math.PI, WHITE = [1, 1, 1], INSIDE = { color: [0.03, 0.027, 0.025], shine: 0 };
  const every = (x, n) => { const q = x / n; return (q - Math.round(q)) * n; };
  const cloth = (c, a, z, more = 0) => ({ color: dark(c, 0.08 + 0.26 * step(0.35, 0.8, around(a, z * 4, 2.2, 51)) + 0.05 * Math.sin(a * 150) * Math.sin(z * 190) + more), shine: 0.03 });
  // A round thing: keys are [radius, height, inside?], from its middle outwards. The opening for a head is deeper than it is wide.
  const turned = (add, keys, look, { move = () => 0, sides = 160, per = 14 } = {}) => add((keys.length - 1) * per, sides, (t, angle) => {
    const x = Math.min(keys.length - 1.0001, t * (keys.length - 1)), i = Math.floor(x), a = signed(angle), [r, z] = mix(keys[i].slice(0, 2), keys[i + 1].slice(0, 2), x - i), up = move(a, r, z);
    return { at: [Math.cos(angle) * r * (Math.cos(angle) > 0 ? 1 : 1.06), Math.sin(angle) * r * 0.92, z + up], ...(keys[i + 1][2] ? INSIDE : look(a, r, z, x)) };
  });
  const thread = (add, keys, r, look, rings = 40) => tube(add, keys, () => [r, r], look, { rings, sides: 10 });

  // ---- The skull of a goat ----
  // Old bone with stains, and a few thin cracks.
  const old = (c, a, y, more = 0) => ({ color: dark(c, 0.06 + 0.3 * step(0.4, 0.85, around(a, y * 2.5, 1.5, 31)) + 0.12 * step(0.5, 0.8, cloud(a * 6, y * 9)) + 0.25 * step(0.03, 0.01, Math.abs(cloud(a * 1.6 + 5, y * 2.2) - 0.5)) * step(0.5, 0.7, cloud(a * 2 + 20, y * 2)) + more), shine: 0.14 });
  // Its brain case lies on the head, and its long snout hangs in front of the face.
  function goat(add, c) {
    shell(add, { ...OPEN, high: 0.55, front: 0.5, back: 0.56, wide: 0.46 }, c, 300, { edge: (a) => { const x = Math.abs(a); return 0.6 - 0.24 * bump(x, 1.25, 0.5) - 0.3 * step(1.9, 2.9, x); },
      out: (a, z, left) => 0.03 * bump(z, 0.92, 0.07) * step(1.1, 0.5, Math.abs(a)) - 0.05 * bump(z, 0.72, 0.1) * bump(Math.abs(a), 1.5, 0.3),
      look: (a, z) => ({ gap: 0, own: old(c, a, z, 0.3 * line(a + 0.03 * Math.sin(z * 60), 0, 0.014) + 0.3 * bump(z, 0.72, 0.08) * bump(Math.abs(a), 1.5, 0.25)) }) });
    // The angle is 0 at the right side, and goes over the front of the snout.
    const path = way([[0.16, 0, 0.84], [0.42, 0, 0.8], [0.62, 0, 0.55], [0.76, 0, 0.22], [0.86, 0, -0.12]]), upper = (q) => Math.max(0, Math.sin(q));
    const wide = (t) => 0.43 - 0.15 * step(0.4, 0.62, t) - 0.12 * step(0.6, 1, t) + 0.05 * bump(t, 0.36, 0.09), high = (t) => 0.3 - 0.08 * step(0.4, 0.7, t) - 0.1 * step(0.7, 1, t);
    add(120, 96, (t, q) => {
      const p = path(t), a = path(Math.max(0, t - 0.01)), b = path(Math.min(1, t + 0.01)), T = unit(b.map((v, i) => v - a[i])), up = unit(cross(T, [0, 1, 0])), side = Math.abs(Math.cos(q)), rise = Math.asin(Math.min(1, side)), end = Math.sqrt(Math.max(0.001, Math.min(1, (1 - t) / 0.05)));
      // rise is 0 at the middle of the snout, and a quarter turn at its side.
      const front = Math.sin(q) > -0.2, eye = front ? Math.hypot((t - 0.4) / 0.085, (rise - 1.02) / 0.34) : 9, nose = front ? Math.hypot((t - 0.9) / 0.075, (rise - 0.42) / 0.3) : 9;
      const out = 0.05 * bump(eye, 1.15, 0.3) - 0.11 * step(1, 0.5, eye) - 0.05 * step(1, 0.6, nose) - 0.03 * bump(rise, 0.75, 0.2) * step(0.5, 0.65, t) * step(0.9, 0.8, t), W = (wide(t) + out) * end, H = (high(t) + out) * end;
      const teeth = Math.sin(q) < -0.25 && t > 0.5 && t < 0.85 ? 0.5 * step(0.2, 0.45, Math.abs(((t * 34) % 1) - 0.5)) : 0, deep = Math.max(step(1, 0.72, eye), step(1, 0.75, nose));
      return { at: plus(plus(p, up, Math.sin(q) * H * (0.75 + 0.25 * upper(q))), [0, Math.cos(q), 0], W), ...(deep > 0.5 ? { color: dark(c, 0.92), shine: 0 } : old(c, q, t * 2, teeth + 0.6 * deep + 0.3 * line(Math.cos(q), 0, 0.03) * step(0.1, 0.25, upper(q)) + 0.35 * step(0, -0.6, Math.sin(q)))) };
    });
  }
  const goatHorns = (add, c) => pair([[0.12, 0.17, 1.02], [0.08, 0.25, 1.26], [-0.06, 0.37, 1.52], [-0.33, 0.53, 1.66], [-0.6, 0.71, 1.58], [-0.72, 0.86, 1.36]], (keys) => tube(add, keys, (t) => { const r = (0.115 * (1 - t) ** 0.7 + 0.006) * (1 + 0.06 * Math.sin(t * 22 * TAU)); return [r * 0.85, r]; }, horned(c, 22), { rings: 200, sides: 28 }));

  // ---- The helmet of leather ----
  // The shape of the Open Helmet, sewn from four pieces, with straps that meet under the chin.
  function leatherHelmet(add, c) {
    const CHEEK = 1.08, TIGHT = { ...OPEN, high: 0.48, front: 0.457, back: 0.495, wide: 0.405 }, edge = (a) => { const x = Math.abs(a), low = 0.14 + 0.1 * step(1.35, 1.9, x) - 0.1 * step(2, 2.7, x); return 0.72 + (low + 0.1 * step(CHEEK + 0.3, CHEEK, x) - 0.72) * step(CHEEK - 0.09, CHEEK + 0.03, x); };
    const seam = (a) => Math.min(Math.abs(a), Math.abs(Math.PI - Math.abs(a)), Math.abs(Math.abs(a) - 1.62));
    shell(add, TIGHT, c, 400, { edge, out: (a, z, left) => -0.085 * step(0.62, 0.15, z) * step(2.6, 1.6, Math.abs(a)) - 0.06 * step(0.5, 0.05, z) + 0.016 * step(0.07, 0.05, left) + 0.02 * step(0.1, 0.07, Math.abs(z - 0.8)) + 0.014 * Math.exp(-((seam(a) / 0.05) ** 2)) * step(0.84, 0.9, z) + 0.012 * (cloud(a * 3, z * 5) - 0.5),
      look: (a, z, left) => { const d = seam(a), up = z > 0.88, sewn = up ? Math.max(0.6 * line(d, 0, 0.018), Math.abs(d - 0.075) < 0.014 && Math.abs(every(z, 0.055)) < 0.017 ? 0.65 : 0) : 0, band = Math.max(0.55 * line(Math.abs(z - 0.8), 0.085, 0.012), Math.abs(Math.abs(z - 0.8) - 0.055) < 0.008 && Math.abs(every(a, 0.09)) < 0.028 ? 0.6 : 0), rim = Math.abs(left - 0.055) < 0.008 && z < 0.7 && Math.abs(every(z + a, 0.07)) < 0.022 ? 0.6 : 0; return { gap: 0, own: leather(c, a, z, Math.max(sewn, band, rim, 0.45 * line(left, 0.08, 0.01) * (z < 0.7 ? 1 : 0))) }; } });
    pair([[0.12, 0.375, 0.36], [0.17, 0.335, 0.2], [0.21, 0.28, 0.06], [0.26, 0.16, -0.035], [0.29, 0, -0.06]], (keys) => tube(add, keys, () => [0.035, 0.012], (t, a) => leather(c, a, t * 2, 0.35), { flat: [1, 0, 0], rings: 40, sides: 16 }));
  }

  // ---- The crown and the mitre of a bishop ----
  // A ring of metal with short points, and a small cross above the forehead.
  function crown(add, c) {
    const N = 8, top = (a) => { const q = Math.abs(every(a, TAU / N)) / (Math.PI / N); return 0.92 + 0.12 * (1 - q) ** 1.4; }, LOW = 0.71, BAND = { ...OPEN, front: 0.462, back: 0.5, wide: 0.41 };
    add(56, 192, (t, angle) => {
      const a = signed(angle), outer = t < 0.55, y = outer ? t / 0.55 : 1 - (t - 0.55) / 0.45, z = LOW + (top(a) - LOW) * y, down = downTo(BAND, 0.74), [f, r] = place(BAND, a, down, 0.008 - 0.035 * y + (outer ? 0.024 : 0) * Math.min(1, 12 * (1 - y), 12 * y));
      const q = every(a, TAU / N), gem = Math.hypot(q / 0.085, (z - 0.83) / 0.042), lines = Math.max(line(z, 0.755, 0.011), line(z, 0.905, 0.011), line(top(a) - z, 0.03, 0.01));
      return { at: [f, r, z], ...(outer ? iron(c, around(a, z * 3, 1.3, 410), Math.max(0.75 * lines, 0.7 * line(gem, 1, 0.2), 0.35 * step(0.8, 0.5, gem))) : { color: dark(c, 0.72), shine: 0.2 }) };
    });
    const [f] = place(BAND, 0, downTo(BAND, 0.74), 0.0), look = (t, a) => iron(c, around(a, t * 3, 1, 9), 0.1);
    tube(add, [[f, 0, 0.98], [f + 0.01, 0, 1.13], [f + 0.02, 0, 1.33]], (t) => [0.036 + 0.016 * step(0.8, 1, t), 0.024], look, { rings: 24, sides: 16 }); tube(add, [[f + 0.014, -0.11, 1.22], [f + 0.014, 0, 1.22], [f + 0.014, 0.11, 1.22]], (t) => [0.036 + 0.016 * step(0.3, 0.5, Math.abs(t - 0.5)), 0.024], look, { flat: [0, 0, 1], rings: 24, sides: 16 });
  }
  // Two stiff pointed pieces, one in front and one behind, with worn bands. Two ribbons hang down behind.
  function mitre(add, c) {
    const LOW = 0.7, ground = dark(c, 0.3), light = mix(c, WHITE, 0.25), top = (a) => LOW + 0.3 + 0.78 * Math.abs(Math.cos(a)) ** 1.25;
    add(150, 160, (t, angle) => {
      const a = signed(angle), outer = t < 0.6, y = outer ? t / 0.6 : 1 - (t - 0.6) / 0.4, z = LOW + (top(a) - LOW) * y, h = (z - LOW) / 1.08, C = Math.cos(a), S = Math.sin(a), thin = outer ? 0 : -0.03 * Math.min(1, 10 * (1 - y));
      const f = C * (C > 0 ? 0.5 : 0.55) * (1 - 0.62 * h ** 1.3) + Math.sign(C) * thin, r = S * (0.455 + 0.07 * bump(h, 0.3, 0.3) + thin), x = Math.abs(r), left = (top(a) - z) * (0.45 + 0.55 * Math.abs(S)), ahead = Math.abs(C) > 0.3;
      if (!outer) return { at: [f, r, z], color: dark(c, 0.78), shine: 0 };
      const X = z - 1.18, sign = ahead ? Math.max(line(x, 0.13, 0.014) * step(0.86, 0.88, z) * 0, step(0.034 + 0.12 * Math.abs(X), 0.02 + 0.12 * Math.abs(X), x) * step(0.17, 0.155, Math.abs(X)), step(0.034 + 0.12 * x, 0.02 + 0.12 * x, Math.abs(X)) * step(0.155, 0.14, x)) : 0;
      const band = Math.max(step(0.13, 0.12, z - LOW) - 0.7 * line(Math.abs(every(a, 0.22)), 0.06, 0.018) * step(0.045, 0.03, Math.abs(z - LOW - 0.065)), line(z, LOW + 0.16, 0.01), step(0.055, 0.045, left)), w = Math.max(band, sign) * step(0.12, 0.34, cloud(a * 9 + 3, z * 9)), k = cloth(ground, a, z, 0.25 * step(0.55, 0.9, cloud(a * 2 + 7, z * 3)));
      return { at: [f, r, z], color: mix(k.color, dark(light, 0.1), 0.92 * w), shine: 0.05 };
    });
    for (const s of [1, -1]) tube(add, [[-0.5, 0.13 * s, 0.76], [-0.57, 0.15 * s, 0.5], [-0.58, 0.17 * s, 0.2], [-0.6, 0.18 * s, -0.08]], (t) => [0.055 + 0.012 * t, 0.012], (t, a) => { const w = Math.max(line(Math.abs(Math.cos(a)), 0.85, 0.12), step(0.86, 0.9, t)); return { color: mix(cloth(ground, a, t * 2).color, light, 0.75 * w), shine: 0.03 }; }, { rings: 60, sides: 24 });
  }

  // ---- Hats with a wide brim ----
  // A cone of straw that is woven around ribs, tied under the chin.
  function strawHat(add, c) {
    const N = 34, straw = (a, r, z) => { const rib = line(every(a, TAU / N) * r, 0, 0.014), row = Math.floor(r / 0.05), weave = Math.sin((a * N) / 2 + row * Math.PI + Math.PI / 4) > 0 ? 0.16 : 0; return { color: dark(c, 0.06 + weave + 0.35 * line(every(r, 0.05), 0.025, 0.007) + 0.22 * rib + 0.3 * step(0.45, 0.85, cloud(a * 3 + 5, r * 6)) + 0.3 * step(1.44, 1.49, r)), shine: 0.05 }; };
    turned(add, [[0.004, 1.52], [0.1, 1.45], [0.55, 1.19], [1.0, 0.93], [1.45, 0.68], [1.46, 0.655], [1.41, 0.665, true], [0.7, 1.0, true], [0.1, 1.2, true]], straw, { move: (a, r) => 0.012 * Math.sin(a * 5 + 1) * step(0.9, 1.5, r) + 0.018 * Math.sin(a * 2 + 2) * step(0.9, 1.5, r) });
    pair([[0.02, 0.5, 0.88], [0.1, 0.455, 0.45], [0.18, 0.35, 0.08], [0.26, 0.17, -0.07], [0.29, 0, -0.1]], (keys) => thread(add, keys, 0.016, (t, a) => ({ color: dark(c, 0.45 + 0.25 * Math.sin(t * 90 + a)), shine: 0 }), 70));
    ball(add, [0.29, 0, -0.11], [0.03, 0.035, 0.035], () => ({ color: dark(c, 0.5), shine: 0 }), 12, 14);
  }
  // Heavy felt with a high round crown. The brim hangs a little in front and behind.
  function inquisitor(add, c) {
    const felt = (a, r, z, x) => { const band = z > 0.74 && z < 0.87 && r < 0.6, k = cloth(c, a, z + r, 0.3 * step(0.6, 0.9, cloud(a * 2 + 3, r * 4 + z * 3)) + (x > 4.9 ? 0 : 0)); return band ? { color: dark(c, 0.62 + 0.15 * line(every(z - 0.8, 0.05), 0.02, 0.008)), shine: 0.12 } : { ...k, color: mix(k.color, WHITE, 0.1 * step(0.95, 1.02, r) + 0.06 * step(0.5, 0.8, cloud(a * 4, z * 5))) }; };
    turned(add, [[0.004, 1.2], [0.23, 1.2], [0.385, 1.14], [0.445, 0.98], [0.472, 0.8], [0.49, 0.735], [0.8, 0.715], [1.06, 0.73], [1.075, 0.71], [1.03, 0.69, true], [0.52, 0.69, true], [0.44, 0.75, true], [0.38, 1.0, true]], felt, { per: 12,
      move: (a, r) => step(0.5, 1.05, r) * (0.02 * step(0, 1, Math.cos(a)) - 0.09 * step(0, -1, Math.cos(a)) + 0.07 * Math.sin(a) ** 2 + 0.02 * Math.sin(a * 3 + 1)) - 0.05 * bump(r, 0.1, 0.16) });
    // A plain buckle at the front of the band.
    tube(add, Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [0.49, Math.cos(a) * 0.07 * k, 0.805 + Math.sin(a) * 0.055 * k]; }), () => [0.013, 0.013], (t, a) => iron(mix(c, WHITE, 0.45), 0.3), { flat: [1, 0, 0], rings: 80, sides: 10 });
  }

  // ---- The headscarf ----
  // A cloth that is tied tightly around the head, with a knot and two ends behind.
  function scarf(add, c) {
    const crease = (a, z) => Math.sin(z * 34 + 7 * Math.abs(a) * (0.6 + 0.4 * Math.sin(a * 2)) + 3 * cloud(a * 2, z * 3));
    shell(add, { ...OPEN, high: 0.47, front: 0.462, back: 0.5, wide: 0.415 }, c, 420, { edge: (a) => 0.71 - 0.13 * step(0.7, 1.7, Math.abs(a)) - 0.16 * step(1.9, 2.9, Math.abs(a)), out: (a, z, left) => 0.012 * crease(a, z) * step(1.1, 0.95, z) + 0.016 * step(0.09, 0.05, left),
      look: (a, z, left) => ({ gap: 0, own: cloth(c, a, z, 0.24 * step(0, -0.9, crease(a, z)) * step(1.1, 0.95, z) + 0.5 * line(left, 0.095, 0.012) + 0.2 * step(0.55, 0.85, cloud(a * 2.4, z * 4))) }) });
    ball(add, [-0.55, 0.02, 0.52], [0.075, 0.095, 0.08], (n) => cloth(c, n[1] * 3, n[2], 0.25 * step(0, 0.8, Math.sin(n[1] * 14 + n[2] * 5))));
    for (const [r, low, more] of [[0.12, 0.02, 0], [-0.09, -0.12, 0.12]]) tube(add, [[-0.55, r * 0.3, 0.5], [-0.65, r * 0.9, 0.36], [-0.66, r * 1.5, 0.18], [-0.7, r * 1.9, low]], (t) => [0.04 + 0.055 * Math.sin(Math.PI * Math.min(0.75, t)), 0.014], (t, a) => cloth(c, a, t * 2, more + 0.25 * line(Math.cos(a), 0.2, 0.3) + 0.2 * step(0.9, 1, t)), { rings: 50, sides: 24 });
  }

  // ---- The headdress with antlers ----
  // A strap of raw leather around the head, with cords that hold the antlers.
  const bandAt = (a, z, out) => { const [f, r] = place(OPEN, a, downTo(OPEN, z), out); return [f, r, z]; };
  function strap(add, c) {
    add(180, 28, (t, q) => { const a = signed(((-t * TAU) % TAU) + TAU), z = 0.8 - 0.04 * step(1.2, 2.6, Math.abs(a)), [f, r] = bandAt(a, z, 0.012 + 0.024 * Math.cos(q)); return { at: [f, r, z + 0.06 * Math.sin(q)], ...leather(c, a * 2, z + 0.05 * Math.sin(q), Math.max(0.5 * line(Math.sin(q), 0, 0.12) * (Math.abs(every(a, 0.14)) < 0.045 ? 1 : 0), 0.3 * step(0.8, 1, Math.abs(Math.sin(q))))) }; });
    // The root of each antler lies in a wrapped piece of leather.
    pair([[0.1, 0.36, 0.8], [0.09, 0.43, 0.9], [0.08, 0.49, 1.01]], (keys) => tube(add, keys, (t) => { const r = 0.1 - 0.025 * t + 0.008 * Math.sin(t * 7 * TAU); return [r, r]; }, (t, a) => leather(c, a, t, 0.45 * step(0.2, -0.8, Math.sin(t * 7 * TAU))), { rings: 70, sides: 24 }));
    // Two old feathers and a cord hang behind the right ear.
    for (const [r, low, k] of [[0.5, 0.12, 0], [0.47, 0.02, 0.15]]) tube(add, [[-0.18 - k, r, 0.76], [-0.22 - k, r + 0.06, 0.5], [-0.24 - k, r + 0.05, low]], (t) => [0.045 * Math.sin(Math.PI * step(0.2, 1.08, t)) ** 0.7 + 0.008, 0.007], (t, a) => ({ color: dark(c, 0.15 + 0.5 * line(Math.cos(a), 0, 0.12) + 0.3 * step(0.4, 0.8, cloud(t * 30 + 9 * Math.abs(Math.cos(a)), 2 + k)) + 0.35 * step(0.75, 0.85, t)), shine: 0.05 }), { flat: [1, 0, 0], rings: 50, sides: 20 });
  }
  const antlers = (add, c) => {
    const beam = [[0.09, 0.42, 0.9], [0.03, 0.56, 1.16], [-0.1, 0.8, 1.38], [-0.14, 1.0, 1.68], [-0.02, 1.06, 1.98], [0.12, 0.98, 2.2]], on = way(beam);
    const look = (t, a) => ({ color: dark(mix(c, WHITE, 0.2 * step(0.8, 1, t)), 0.08 + 0.4 * step(0.35, 0.75, around(a, t * 3, 2.5, 77)) + 0.25 * step(0.12, 0, t)), shine: 0.16 });
    pair(beam, (keys, s) => { tube(add, keys, (t) => { const r = 0.066 * (1 - t) ** 0.6 + 0.012 + 0.03 * bump(t, 0.06, 0.02); return [r, r]; }, look, { rings: 120, sides: 20 });
      for (const [t, f, r, u, thick] of [[0.13, 0.36, 0.04, 0.2, 0.05], [0.36, 0.3, 0.1, 0.27, 0.046], [0.58, 0.27, 0.2, 0.24, 0.042], [0.76, -0.2, 0.2, 0.22, 0.036]]) { const [F, R, U] = on(t), at = [F, R * s, U]; tube(add, [at, plus(at, [f * 0.55, r * s * 0.7, u * 0.25]), plus(at, [f, r * s, u])], (x) => { const q = thick * (1 - x) ** 0.7 + 0.008; return [q, q]; }, (x, a) => look(0.4 + 0.6 * x, a), { rings: 40, sides: 16 }); } });
  };

  // ---- Faces ----
  // A patch of leather on the left eye. Its strap goes over the forehead, and around the head to the ear on the side of the patch.
  function patch(add, c) {
    const S = -1, E = 0.36, tilt = (a) => 0.65 + 0.21 * Math.sin(a), SIZE = { ...OPEN, front: 0.445, back: 0.38, wide: 0.35, high: 0.42 };
    add(180, 16, (t, q) => { const a = signed(((-t * TAU) % TAU) + TAU), z = tilt(a), [f, r] = place(SIZE, a, downTo(SIZE, z), 0.012 + 0.01 * Math.cos(q)); return { at: [f, r, z + 0.022 * Math.sin(q)], ...leather(c, a, z, 0.2) }; });
    add(40, 48, (t, q) => { const outer = t < 0.7, k = outer ? t / 0.7 : 1 - (t - 0.7) / 0.3, x = Math.cos(q) * k, y = Math.sin(q) * k, a = S * (E + 0.27 * x), z = 0.555 + 0.12 * y * (y < 0 ? 1.1 : 0.85), [f, r] = place(SIZE, a, downTo(SIZE, Math.min(0.99, z)), outer ? 0.012 + 0.05 * (1 - k ** 3) : 0); return { at: [f, r, z], ...leather(c, x, y, outer ? Math.max(0.5 * line(k, 0.8, 0.05) * (Math.abs(every(q, 0.3)) < 0.1 ? 1 : 0), 0.3 * line(k, 0.97, 0.05)) : 0.8) }; });
  }
  // The face of a demon, cut from hard planes: slanted narrow eyes under heavy brows, blades for cheeks, a pointed chin and a
  // closed mouth with four long teeth. Horns and teeth have a tint of their own.
  const MASK = { ...OPEN, front: 0.485, wide: 0.415, high: 0.47 }, SIDE = 1.25, tent = (d, w) => Math.max(0, 1 - Math.abs(d) / w);
  const eyeOf = (x, z) => Math.hypot((x - 0.37) / 0.2, (z - 0.565 - 0.42 * (x - 0.37)) / (0.036 + 0.02 * Math.max(0, x - 0.3))), lipOf = (x) => 0.215 - 0.42 * x ** 1.7;
  const face = (x, z) => 0.105 * tent(z - 0.665 - 0.42 * (x - 0.2), 0.075) * step(0.02, 0.14, x) * step(1.15, 0.85, x) - 0.05 * step(1.3, 0.8, eyeOf(x, z))
    + 0.13 * tent(x, 0.15) * step(0.7, 0.42, z) * step(0.335, 0.375, z) + 0.04 * tent(x - 0.13, 0.07) * tent(z - 0.385, 0.06) + 0.085 * tent(z - 0.44 - 0.42 * (x - 0.35), 0.085) * step(0.22, 0.4, x) - 0.045 * tent(z - 0.3 - 0.45 * (x - 0.35), 0.08) * step(0.2, 0.35, x)
    + 0.05 * tent(z - lipOf(x) - 0.055, 0.045) * step(0.55, 0.42, x) + 0.045 * tent(z - lipOf(x) + 0.055, 0.045) * step(0.45, 0.35, x) - 0.05 * tent(z - lipOf(x), 0.026) * step(0.5, 0.44, x) + 0.09 * tent(x, 0.26) * step(0.12, 0.0, z)
    + 0.045 * tent(x, 0.1) * step(0.7, 0.78, z) + 0.03 * tent(z - 0.8 - 0.5 * x, 0.035) * step(0.7, 0.4, x);
  const back = (z) => 0.1 * step(0.25, -0.1, z);
  function demon(add, c) {
    add(150, 260, (t, angle) => {
      const k = angle / TAU, outer = k < 0.5, u = outer ? k * 4 - 1 : 3 - k * 4, U = Math.abs(u), z0 = -0.12 + 0.4 * U ** 1.5, z1 = 0.825 - 0.08 * step(0.75, 1, U), z = z1 + (z0 - z1) * t, a = u * SIDE, x = Math.abs(a), end = Math.min(1, 16 * t, 16 * (1 - t), 14 * (1 - U));
      const h = face(x, z) - 0.06 * step(0.7, 0.78, z), [f, r] = place(MASK, a, downTo(MASK, z), outer ? 0.02 * end + h : Math.min(-0.005, h - 0.03)), hole = eyeOf(x, z) < 0.92 || (Math.abs(z - lipOf(x)) < 0.013 && x < 0.46);
      // Brows, lips and the grooves are dark, and the edges of the planes are rubbed.
      const deep = Math.max(0.6 * step(0.35, 0.8, tent(z - 0.665 - 0.42 * (x - 0.2), 0.075)) * step(0.02, 0.14, x) * step(1.15, 0.85, x), 0.5 * step(0.2, 0.7, tent(z - lipOf(x), 0.1)) * step(0.56, 0.46, x), 0.5 * step(0.01, -0.03, h), 0.5 * line(z, 0.76 + 0.5 * x, 0.012) * step(0.75, 0.5, x)), worn = 0.16 * step(0.75, 0.95, tent(z - 0.44 - 0.42 * (x - 0.35), 0.085)) * step(0.25, 0.4, x);
      return { at: [f - back(z), r, z], ...(outer ? hole ? { color: [0.008, 0.008, 0.01], shine: 0 } : { color: mix(dark(c, 0.06 + 0.22 * step(0.45, 0.85, cloud(a * 4 + 9, z * 7)) + deep), WHITE, worn), shine: 0.35 } : INSIDE) };
    });
  }
  function demonHorns(add, c) {
    pair([[0.35, 0.24, 0.77], [0.44, 0.34, 0.92], [0.36, 0.46, 1.17], [0.17, 0.52, 1.36], [-0.08, 0.5, 1.47]], (keys) => tube(add, keys, (t) => { const r = 0.082 * (1 - t) ** 0.75 + 0.004; return [r, r]; }, horned(c, 14), { rings: 120, sides: 24 }));
  }
  function demonTeeth(add, c) {
    // Two fangs point down, and two longer tusks beside them point up.
    for (const s of [1, -1]) for (const [x, z, tall, wide, r0] of [[0.17, 0.225, -0.15, 0, 0.024], [0.33, 0.15, 0.24, 0.05, 0.03]]) { const [f, r] = place(MASK, x * s, downTo(MASK, z), 0.05), F = f - back(z); tube(add, [[F - 0.03, r, z], [F + 0.025, r + s * wide * 0.7, z + tall * 0.4], [F + 0.02, r + s * wide, z + tall]], (t) => { const w = r0 * (1 - t) ** 0.65 + 0.002; return [w, w]; }, (t, a) => ({ color: dark(c, 0.05 + 0.4 * step(0.45, 0, t)), shine: 0.35 }), { rings: 30, sides: 16 }); }
  }

  // ---- The arts ----
  const MORE = {
    "goat-skull-helmet": [goat, false, goatHorns], "leather-helmet": [leatherHelmet, false], "bishop-crown": [crown, true], "bishop-mitre": [mitre, false], "straw-hat": [strawHat, false], "inquisitor-hat": [inquisitor, false],
    headscarf: [scarf, false], "antler-headdress": [strap, false, antlers], "eye-patch": [patch, false], "demon-mask": [demon, false],
  };
  // The horns are apart from the teeth, because a hat or a helmet hides them.
  art("demon-mask-teeth", demonTeeth, false);
  art("demon-mask-horns", demonHorns, false);
  for (const [name, [make, hard, extra]] of Object.entries(MORE)) { art(name, make, hard); if (extra) art(`${name}-extra`, extra, false); }
  NV.HEADGEAR.push(...Object.keys(MORE));
  NV.turnedHats = { turned, cloth, thread };
})((globalThis.NV ??= {}));
