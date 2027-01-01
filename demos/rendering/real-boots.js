// How boots and shoes are drawn. A boot is a foot, a sole and a shaft around the leg, outside of
// trousers and leggings.
((NV) => {
  const { curve, bump, step } = NV.realMath, { legShape } = NV.realShapes, { around } = NV.realGarments, { forged, iron } = NV.realPlate;
  const TAU = 2 * Math.PI, SIDES = [1, -1], DARK = [0.045, 0.036, 0.03], LEATHER = 0.2;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Worn leather: dark in the creases, pale where it is rubbed. seam is 1 on a seam.
  const hide = (color, a, y, seed, crease = 0, seam = 0, rubbed = 0) => {
    const worn = around(a, y * 0.5, 2.2, seed), spots = around(a, y * 1.6, 5, seed + 7);
    return mix(mix(mix(color, [1, 1, 1], 0.1 * step(0.6, 0.9, worn) + 0.12 * rubbed), [0, 0, 0], 0.1 + 0.18 * step(0.5, 0.2, worn) + 0.1 * spots + 0.4 * crease), DARK, 0.75 * seam);
  };

  // A place on the foot from its place in front of the ankle, to the outside, and above the ground,
  // all as shares of the height. The toes bend at the ball, as those of a bare foot.
  function onFoot(m, s) {
    const [f, r, z] = m.legs[s].ankle, h = m.size.height, k = m.female ? 0.9 : 1, slim = m.female ? 0.88 : 1, { out, down, bend = 0 } = m.pose.toes[s], BALL = 0.068;
    return (front, side, up) => {
      let x = front * k, y = side * slim, high = up;
      if (x > BALL && bend) {
        const more = x - BALL;
        [x, high] = [BALL + more * Math.cos(bend) - high * Math.sin(bend), high * Math.cos(bend) + more * Math.sin(bend)];
      }
      high -= m.size.ankle / h;
      const a = (x * Math.cos(down) + high * Math.sin(down)) * h, b = (high * Math.cos(down) - x * Math.sin(down)) * h;
      return [f + a * Math.cos(out) - y * h * s * Math.sin(out), r + (y * h * Math.cos(out) + a * Math.sin(out)) * s, z + b];
    };
  }
  const HEEL = -0.045;
  // The upper part of a shoe from the heel to the toe. wide and top are for a share of the length, rise is how
  // much the toe goes up, and look(t, angle) gives the colour and out: how far it stands out.
  function upper(m, s, { long, wide, top, rise = () => 0, look, rings = 60 }) {
    const at = onFoot(m, s);
    m.surface(rings, 40, (t, angle) => {
      const side = Math.sin(angle), up = Math.cos(angle), end = Math.min(1, t / 0.12, (1 - t) / 0.1), full = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2)), { out = 0, ...rest } = look(t, angle);
      const T = curve(top, t), W = curve(wide, t) + out, middle = 0.42 * T, high = up > 0 ? middle + (0.58 * T + out) * up : middle * (1 - (-up) ** 0.55);
      return { at: at(HEEL + (long - HEEL) * t, side * W * full * (up > 0 ? 1 - 0.22 * up * (1 - t) : 1) + 0.004 * bump(t, 0.6, 0.35), middle + (high - middle) * full + rise(t)), ...rest };
    });
  }
  // The sole stands out a little. Its heel is higher.
  function sole(m, s, { long, wide, rise = () => 0, color, heel = 0.006 }) {
    const at = onFoot(m, s);
    m.surface(44, 24, (t, angle) => {
      const end = Math.min(1, t / 0.1, (1 - t) / 0.09), full = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2)), up = Math.cos(angle), flat = Math.sign(up) * Math.abs(up) ** 0.35;
      // Thick enough that the foot stays inside, also where the toes bend.
      const under = -0.0068 - heel * 0.4 * step(0.3, 0.27, t), arch = 0.003 * bump(t, 0.42, 0.09);
      return { at: at(HEEL - 0.003 + (long + 0.006 - HEEL) * t, Math.sin(angle) * (curve(wide, t) + 0.0038) * full + 0.004 * bump(t, 0.6, 0.35), (flat > 0 ? 0.0075 : under + arch) + rise(t)), color: mix(color, DARK, 0.75), shine: 0.05 };
    });
  }
  // The shaft from a height on the leg down to the foot. 1 is the knee, and 2 the ankle. thick(t, angle) is how far it is
  // from the skin. An edge goes in, so that it has a thickness.
  function shaft(m, s, from, thick, look, { rings = 70, to = 1.99 } = {}) {
    const leg = legShape(m, s), span = to - from;
    m.limb(leg.joints, [1, 0, 0], (t, a) => leg.radius(t, a).map((r) => r + (t < from + 1e-6 ? -0.15 : thick(t, a))), look, leg.moved, 56, rings, [from, from + span]);
  }
  const FOOT = { wide: [[0, 0.0175], [0.25, 0.0195], [0.45, 0.022], [0.62, 0.0285], [0.8, 0.0325], [1, 0.0285]], top: [[0, 0.044], [0.12, 0.052], [0.27, 0.057], [0.42, 0.05], [0.62, 0.036], [0.82, 0.026], [1, 0.018]] };

  // ---- Shoes ----
  // Plain, and they end below the ankle.
  function shoes(m, tint) {
    const color = rgb(tint);
    for (const s of SIDES) {
      const shape = { long: 0.126, wide: FOOT.wide, top: [[0, 0.042], [0.12, 0.048], [0.24, 0.05], [0.4, 0.046], [0.62, 0.036], [0.82, 0.026], [1, 0.018]] };
      upper(m, s, { ...shape, look: (t, a) => {
        const over = Math.cos(a), seam = bump(t, 0.6, 0.012) * step(0.1, 0.4, over), crease = 0.5 * bump(t, 0.68, 0.015) * step(0.3, 0.8, over);
        return { color: hide(color, a, t * 9, 201, crease, seam, 0.4 * step(0.86, 1, t)), shine: 0.1 };
      } });
      sole(m, s, { ...shape, color, heel: 0.002 });
      shaft(m, s, 1.88, (t) => 0.26 + 0.08 * step(1.91, 1.89, t), (t, a) => ({ color: hide(color, a, t * 9, 203, 0.3 * step(1.92, 1.9, t)), shine: 0.1 }), { rings: 14 });
    }
  }

  // ---- Ranger boots ----
  // Soft leather up to the calf, with a turned down edge, a seam at the side, and laces that can hardly be seen.
  function ranger(m, tint) {
    const color = rgb(tint), TOP = 1.2;
    for (const s of SIDES) {
      const shape = { long: 0.13, ...FOOT };
      upper(m, s, { ...shape, look: (t, a) => {
        const over = Math.cos(a), cap = bump(t, 0.7, 0.012) * step(-0.2, 0.1, over), crease = (bump(t, 0.5, 0.02) + bump(t, 0.58, 0.018)) * step(0.1, 0.7, over);
        return { out: 0.0008 * step(0.71, 0.73, t), color: hide(color, a, t * 9, 211, 0.55 * crease, 0.8 * cap, 0.5 * step(0.85, 1, t)), shine: LEATHER };
      } });
      sole(m, s, { ...shape, color });
      const cuff = (t) => step(TOP + 0.135, TOP + 0.12, t), ankle = (t, a) => bump(t, 1.84, 0.035) + 0.8 * bump(t, 1.74 + 0.02 * Math.cos(a), 0.03);
      shaft(m, s, TOP, (t, a) => 0.29 + 0.24 * cuff(t) + 0.08 * ankle(t, a), (t, a) => {
        const x = a > Math.PI ? a - TAU : a, low = t > TOP + 0.15, row = ((t - TOP) * 11) % 1, lace = low && t < 1.9 ? Math.max(step(0.05, 0.02, Math.abs(Math.abs(x) - 0.3)) * 0.4, step(0.33, 0.29, Math.abs(x)) * step(0.13, 0.07, Math.abs(Math.abs(row - 0.5) - (Math.abs(x) / 0.3) * 0.42))) : 0;
        const seam = Math.max(0.7 * step(0.05, 0.025, Math.abs(Math.abs(x) - 1.75)), bump(t, TOP + 0.137, 0.008));
        return { color: hide(color, a, t * 14, 213, 0.45 * ankle(t, a), Math.max(0.65 * lace, low ? seam : 0.9 * bump(t, TOP + 0.137, 0.01)), 0.6 * cuff(t)), shine: LEATHER };
      }, { rings: 110 });
    }
  }

  // ---- Short boots ----
  // Soft, worn leather over two fifths of the shin, laced in front.
  function short(m, tint) {
    const color = rgb(tint), TOP = 1.6;
    for (const s of SIDES) {
      const shape = { long: 0.128, ...FOOT };
      upper(m, s, { ...shape, look: (t, a) => {
        const over = Math.cos(a), crease = (bump(t, 0.52, 0.02) + bump(t, 0.6, 0.018)) * step(0.1, 0.7, over), seam = 0.8 * bump(t, 0.24 + 0.05 * over, 0.012) * step(0.9, 0.6, over);
        return { color: hide(color, a, t * 9, 241, 0.55 * crease, seam, 0.5 * step(0.85, 1, t)), shine: LEATHER };
      } });
      sole(m, s, { ...shape, color });
      // The upper edge is uneven, and the shaft has sunk down a little at the ankle.
      const edge = (a) => TOP + 0.035 + 0.012 * Math.sin(2 * a + s) - 0.02 * Math.cos(a), ankle = (t, a) => bump(t, 1.85, 0.035) + 0.8 * bump(t, 1.77 + 0.02 * Math.cos(a), 0.028);
      shaft(m, s, TOP, (t, a) => 0.29 + 0.13 * step(edge(a), edge(a) - 0.015, t) + 0.1 * ankle(t, a), (t, a) => {
        const x = a > Math.PI ? a - TAU : a, low = t > edge(a) + 0.02, row = ((t - TOP) * 15) % 1;
        const lace = !low || t > 1.93 ? 0 : Math.max(step(0.05, 0.02, Math.abs(Math.abs(x) - 0.3)) * 0.4, step(0.33, 0.29, Math.abs(x)) * step(0.15, 0.08, Math.abs(Math.abs(row - 0.5) - (Math.abs(x) / 0.3) * 0.42)));
        const seam = 0.7 * step(0.05, 0.025, Math.abs(Math.abs(x) - 1.75));
        return { color: hide(color, a, t * 14, 243, 0.45 * ankle(t, a), Math.max(0.65 * lace, low ? seam : 0, 0.8 * bump(t, edge(a), 0.007)), 0.4 * step(edge(a), edge(a) - 0.02, t)), shine: LEATHER };
      }, { rings: 90 });
    }
  }

  // ---- Hide boots ----
  // Rough hide up to the calf with the fur inside, so that it comes out at the upper edge. Cords hold it on the leg.
  function hideBoots(m, tint) {
    const color = rgb(tint), TOP = 1.3, chance = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (const s of SIDES) {
      const shape = { long: 0.13, wide: FOOT.wide.map(([t, w]) => [t, w * 1.04]), top: FOOT.top }, { at } = onLeg(m, s);
      upper(m, s, { ...shape, look: (t, a) => {
        const over = Math.cos(a), sewn = bump(t, 0.62 + 0.03 * Math.cos(a * 2), 0.014) * step(0, 0.3, over), stitch = sewn * (0.5 + 0.5 * Math.sin(a * 26));
        return { out: 0.0012 * step(0.6, 0.66, t), color: hide(color, a, t * 9, 251, 0.4 * bump(t, 0.5, 0.025) * step(0.1, 0.7, over), Math.max(0.5 * sewn, stitch), 0.5 * step(0.85, 1, t)), shine: 0.08 };
      } });
      sole(m, s, { ...shape, color, heel: 0.002 });
      const uneven = (t, a) => 0.1 * around(a, t * 6, 2, 253), CORDS = [1.44, 1.6, 1.76], cut = (t) => Math.max(...CORDS.map((c) => bump(t, c, 0.03)));
      shaft(m, s, TOP, (t, a) => 0.42 + uneven(t, a) - 0.13 * cut(t), (t, a) => { const x = a > Math.PI ? a - TAU : a; return { color: hide(color, a, t * 14, 255, 0.4 * cut(t), 0.7 * step(0.06, 0.03, Math.abs(x - 0.5 * s + 0.1 * Math.sin(t * 20))), 0.2), shine: 0.08 }; }, { rings: 90 });
      for (const c of CORDS) strip(m, 48, (x, y, z) => at(c + 0.012 * y + 0.03 * Math.sin(x * TAU + c * 9), x * TAU, 0.42 + 0.12 * z), (t, q) => ({ color: mix(mix(color, DARK, 0.6), [0, 0, 0], 0.25 + 0.25 * Math.sin(t * 90 + q)), shine: 0.05 }));
      // Locks of the fur: they stand up a little, and then fall over the edge.
      for (let row = 0; row < 3; row++) for (let k = 0; k < 34; k++) {
        const id = k + row * 50 + (s > 0 ? 200 : 0), a = ((k + 0.5 * (row % 2) + 0.5 * chance(id, 1)) / 34) * TAU, long = 0.1 + 0.07 * chance(id, 2), start = TOP + 0.012 * row - 0.015, turn = 0.35 * (chance(id, 3) - 0.5), shade = 0.35 * chance(id, 4);
        m.surface(6, 6, (t, q) => { const w = 0.125 * (0.7 + 0.6 * t) * (1 - t) ** 0.6 + 0.004; return { at: at(start + long * (t - 0.32 * Math.sin(Math.PI * Math.min(1, t * 1.6)) * (row ? 0.4 : 1)), a + turn * t + w * Math.cos(q), 0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.6 * t)) - 0.08 * row + 0.1 * Math.sin(q)), color: mix(mix(mix(color, [1, 0.96, 0.9], 0.5), [0, 0, 0], 0.38 * (1 - t) ** 1.4), DARK, shade), shine: 0.05 }; });
      }
    }
  }

  // ---- Wizard boots ----
  // A long pointed toe that goes up a little, and a soft, wide shaft with folds.
  function wizard(m, tint) {
    const color = rgb(tint), TOP = 1.36, rise = (t) => 0.03 * step(0.68, 1, t) ** 1.6;
    for (const s of SIDES) {
      const shape = { long: 0.172, rise, wide: [[0, 0.0175], [0.2, 0.0195], [0.35, 0.0215], [0.48, 0.0285], [0.62, 0.032], [0.72, 0.0265], [0.82, 0.0155], [0.92, 0.0075], [1, 0.004]], top: [[0, 0.044], [0.1, 0.052], [0.22, 0.057], [0.35, 0.05], [0.52, 0.036], [0.7, 0.025], [0.88, 0.016], [1, 0.009]] };
      upper(m, s, { ...shape, rings: 76, look: (t, a) => {
        const crease = (bump(t, 0.42, 0.018) + 0.8 * bump(t, 0.5, 0.016)) * step(0.1, 0.7, Math.cos(a));
        return { color: hide(color, a, t * 10, 221, 0.5 * crease, 0, 0.4 * step(0.8, 1, t)), shine: 0.14 };
      } });
      sole(m, s, { ...shape, color, heel: 0.007 });
      // Uneven rings, as in a soft stocking that has slid down.
      const fold = (t, a) => 0.5 + 0.5 * Math.sin((t - TOP) * 44 + 1.3 * Math.sin(a + s) + 0.7 * Math.sin(2 * a + 1)), loose = (t) => step(TOP, TOP + 0.12, t);
      shaft(m, s, TOP, (t, a) => 0.24 + 0.16 * step(TOP + 0.07, TOP + 0.05, t) + 0.24 * fold(t, a) * loose(t) * step(2.02, 1.9, t), (t, a) => ({ color: hide(color, a, t * 14, 223, 0.75 * (1 - fold(t, a)) * loose(t), bump(t, TOP + 0.06, 0.007)), shine: 0.14 }), { rings: 110 });
    }
  }

  // ---- Knight boots ----
  // Like the lower end of a suit of plate: narrow plates that lie on each other on the foot, a plate around the
  // ankle, and one for the shin with a raised edge.
  function knight(m, tint) {
    const color = rgb(tint), TOP = 1.14;
    forged(m, () => {
      for (const s of SIDES) {
        const shape = { long: 0.138, wide: [[0, 0.019], [0.25, 0.021], [0.45, 0.023], [0.6, 0.0295], [0.76, 0.033], [0.9, 0.0275], [1, 0.018]], top: [[0, 0.045], [0.12, 0.054], [0.27, 0.059], [0.42, 0.052], [0.62, 0.038], [0.82, 0.027], [1, 0.018]] };
        const row = (t) => (t > 0.3 && t < 0.8 ? ((t - 0.3) / 0.1) % 1 : 0.5), over = (a) => step(-0.5, -0.1, Math.cos(a));
        upper(m, s, { ...shape, rings: 120, look: (t, a) => ({ out: 0.0022 * row(t) * over(a) * step(0.3, 0.32, t) + 0.002 * Math.exp(-((Math.sin(a) / 0.2) ** 2)) * Math.max(0, Math.cos(a)), ...iron(color, around(a, t * 6, 1.6, 231), (t > 0.29 && t < 0.81 ? step(0.16, 0.02, row(t)) : 0) * over(a)) }) });
        sole(m, s, { ...shape, color: [0.2, 0.15, 0.11], heel: 0.004 });
        const ridge = (a) => Math.exp(-((Math.sin(a) / 0.16) ** 2)) * Math.max(0, Math.cos(a)), joints = [1.78, 1.86, 1.94];
        shaft(m, s, TOP, (t, a) => 0.31 + 0.16 * step(TOP + 0.045, TOP + 0.03, t) + 0.16 * ridge(a) * step(1.8, 1.7, t) + 0.16 * joints.reduce((sum, j) => sum + (t > j - 0.08 && t < j ? (t - j + 0.08) / 0.08 : 0), 0), (t, a) => {
          const x = a > Math.PI ? a - TAU : a, gap = Math.max(...joints.map((j) => bump(t, j, 0.008)), 0.8 * bump(t, TOP + 0.055, 0.008), t < 1.7 ? step(0.05, 0.02, Math.abs(Math.abs(x) - 1.72)) : 0);
          return iron(color, around(a, t * 9, 1.6, 233), gap);
        }, { rings: 150 });
      }
    });
  }

  // ---- Things on a leg ----
  // A place on a leg: t is 1 at the knee and 2 at the ankle, angle 0 is the front, and out is the distance from the skin.
  // With round, it is a polar radius of its own instead.
  const onLeg = (m, s, build) => {
    const leg = legShape(m, s, build);
    return { leg, at: (t, angle, out) => m.limbAt(leg.joints, [1, 0, 0], (x, a) => leg.radius(x, a).map((r) => r + out), leg.moved)(t, angle).at, polar: (t, angle, r) => m.limbAt(leg.joints, [1, 0, 0], () => [r, r])(t, angle).at };
  };
  // A flat band from one place to another one: at(x, y, z) with x along it from 0 to 1, y across from -1 to 1, and z out of it.
  const strip = (m, rings, at, look) => m.surface(rings, 16, (t, q) => {
    const c = Math.cos(q), n = Math.sin(q), end = t === 0 || t === 1 ? 0.04 : 1;
    return { at: at(t, Math.sign(c) * Math.abs(c) ** 0.5 * end, Math.sign(n) * Math.abs(n) ** 0.7 * end), ...look(t, q) };
  });

  // ---- Knee guards ----
  // A small round plate, hardly larger than the knee, with a strap behind it. All Builds of a body type have their knees at the
  // same places, so it is made once for the slimmest knee.
  function kneeGuards(m, tint) {
    const color = rgb(tint), slim = m.female ? NV.BUILDS.female.standard : m.size.build;
    forged(m, () => {
      for (const s of SIDES) {
        const { at } = onLeg(m, s, slim);
        // From its middle to the edge, and back again on the inner side.
        m.surface(44, 40, (t, q) => {
          const inside = t > 0.6, k = Math.max(0.01, inside ? (1 - t) / 0.4 : t / 0.6), dome = 0.75 * Math.sqrt(Math.max(0, 1 - (k * 0.98) ** 2)), rim = 0.13 * bump(k, 0.9, 0.06) - 0.08 * bump(k, 0.76, 0.05), ridge = 0.1 * Math.exp(-(((Math.cos(q) * k) / 0.12) ** 2)) * step(0.75, 0.55, k);
          return { at: at(1 + 0.145 * k * Math.sin(q), 1.12 * k * Math.cos(q), inside ? 0.06 : 0.22 + dome + rim + ridge), ...iron(color, around(q, k * 2, 1.4, 301 + s), 0.75 * bump(k, 0.77, 0.035)) };
        });
        strip(m, 40, (x, y, z) => at(1.0 + 0.02 * y, 0.95 + (TAU - 1.9) * x, 0.14 + 0.1 * z), (t) => ({ color: mix(color, DARK, 0.45 + 0.1 * Math.sin(t * 40)), shine: 0.3 }));
      }
    });
  }

  // ---- Greaves ----
  // A plate in front of the shin with a sharp edge down its middle, held by two rings of the same metal around the calf. On
  // the foot there is a shoe of narrow plates.
  function greaves(m, tint) {
    const color = rgb(tint), FROM = 1.19, TO = 1.93, SIDE = 1.12;
    forged(m, () => {
      for (const s of SIDES) {
        const { leg, at, polar } = onLeg(m, s);
        // Two flat faces, from the edge in the middle to the edges at the sides.
        const face = (t, a) => { const front = leg.radius(t, 0)[0], [d, w] = leg.radius(t, SIDE), r = 1 / Math.hypot(Math.cos(SIDE) / d, Math.sin(SIDE) / w), keel = Math.max(front * 1.28, front + 0.45), edge = r + 0.3, x = edge * Math.cos(SIDE), y = edge * Math.sin(SIDE), b = Math.abs(a); return (keel * y) / (y * Math.cos(b) + (keel - x) * Math.sin(b)); };
        m.surface(80, 64, (k, q) => {
          const outer = q < Math.PI, u = outer ? (q / Math.PI) * 2 - 1 : 1 - ((q - Math.PI) / Math.PI) * 2, a = u * SIDE, end = k === 0 || k === 1;
          // The upper edge goes up in the middle, and the lower one is cut out for the foot.
          const top = FROM + 0.05 * Math.abs(u) ** 1.6, low = TO - 0.05 * (1 - Math.abs(u)) , t = top + (low - top) * k, lip = 0.16 * step(0.045, 0.02, k) + 0.12 * step(0.965, 0.985, k) + 0.1 * step(0.9, 0.96, Math.abs(u));
          return { at: polar(t, a, face(t, a) + (outer && !end ? lip : -0.16)), ...iron(color, around(a + 2, t * 9, 1.6, 311 + s), outer ? Math.max(0.7 * bump(k, 0.06, 0.01), 0.55 * bump(Math.abs(u), 0.87, 0.02)) : 0.5) };
        });
        for (const t0 of [1.36, 1.72]) strip(m, 48, (x, y, z) => at(t0 + 0.021 * y, SIDE - 0.12 + (TAU - 2 * SIDE + 0.24) * x, 0.22 + 0.13 * z), (t) => iron(color, around(t * 5, t0 * 4, 1.6, 317), 0));
        // The shoe.
        const shape = { long: 0.134, wide: [[0, 0.019], [0.25, 0.021], [0.45, 0.023], [0.6, 0.0295], [0.76, 0.033], [0.9, 0.0275], [1, 0.018]], top: [[0, 0.045], [0.12, 0.052], [0.27, 0.056], [0.42, 0.05], [0.62, 0.038], [0.82, 0.027], [1, 0.018]] };
        const row = (t) => (t > 0.3 && t < 0.8 ? ((t - 0.3) / 0.125) % 1 : 0.5), over = (a) => step(-0.5, -0.1, Math.cos(a));
        upper(m, s, { ...shape, rings: 120, look: (t, a) => ({ out: 0.0022 * row(t) * over(a) * step(0.3, 0.32, t) + 0.0022 * Math.exp(-((Math.sin(a) / 0.2) ** 2)) * Math.max(0, Math.cos(a)), ...iron(color, around(a, t * 6, 1.6, 319), (t > 0.29 && t < 0.81 ? step(0.16, 0.02, row(t)) : 0) * over(a)) }) });
        sole(m, s, { ...shape, color: [0.2, 0.15, 0.11], heel: 0.003 });
        shaft(m, s, 1.87, (t) => 0.27 + 0.1 * step(1.9, 1.885, t), (t, a) => iron(color, around(a, t * 9, 1.6, 321), 0.7 * bump(t, 1.905, 0.006)), { rings: 20 });
      }
    });
  }

  // ---- Sandals ----
  // Three straps over a flat sole: behind the toes, on the instep, and around the ankle.
  // A strap over a bare foot at front, with half its width, the size of the foot there, and how much it leans to the back.
  function over(m, s, { front, half, wide, high, middle = 0.002, lean = 0, thick = 0.0014 }, look) {
    const at = onFoot(m, s);
    strip(m, 40, (x, y, z) => { const a = (x * 2 - 1) * 1.95, r = 1 + (thick * (z + 1.2)) / wide; return at(front + half * y - lean * Math.max(0, Math.cos(a)), middle + Math.sin(a) * wide * r, Math.max(0.001, high * 0.42 + Math.cos(a) * high * 0.62 * r)); }, look);
  }
  function sandals(m, tint) {
    const color = rgb(tint), leather = (seed) => (t, q) => ({ color: hide(color, q, t * 6, seed, 0, 0.6 * step(0.35, 0.2, Math.abs(Math.abs(Math.cos(q)) - 0.75)) * step(-0.1, 0.3, Math.sin(t * 110)) * step(0, 0.4, Math.sin(q)), 0.2), shine: 0.12 });
    for (const s of SIDES) {
      const at = onFoot(m, s), { at: around2 } = onLeg(m, s), wide = [[0, 0.018], [0.25, 0.02], [0.45, 0.0215], [0.65, 0.029], [0.82, 0.031], [1, 0.024]];
      m.surface(44, 28, (t, angle) => {
        const end = Math.min(1, t / 0.12, (1 - t) / 0.12), full = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2)), up = Math.cos(angle), flat = Math.sign(up) * Math.abs(up) ** 0.35;
        return { at: at(-0.044 + 0.17 * t, Math.sin(angle) * curve(wide, t) * full + 0.004 * bump(t, 0.6, 0.35), -0.004 + 0.005 * flat), color: hide(mix(color, DARK, 0.35), angle, t * 9, 331, 0, 0, up > 0 ? 0.2 : 0), shine: 0.06 };
      });
      over(m, s, { front: 0.08, half: 0.0075, wide: 0.0275, high: 0.0185, lean: 0.004 }, leather(333));
      over(m, s, { front: 0.042, half: 0.0075, wide: 0.0195, high: 0.0355, middle: 0.0025, lean: 0.004 }, leather(335));
      strip(m, 60, (x, y, z) => around2(1.86 + 0.026 * y, x * TAU, 0.13 + 0.09 * z), leather(337));
      // The strap of the ankle is held at both sides of the sole.
      for (const k of [1, -1]) strip(m, 14, (x, y, z) => at(-0.008 + 0.0055 * y + 0.004 * x, k * (0.0205 - 0.004 * x + 0.0014 * z), 0.001 + 0.058 * x), leather(339));
    }
  }

  // ---- Wooden clogs ----
  // A wooden board on two high blocks. The straps are a picture of their own.
  // The board does not bend with the toes.
  function onBoard(m, s) { const toes = m.pose.toes, flat = { ...toes, [s]: { ...toes[s], bend: 0 } }, pose = m.pose; m.pose = { ...pose, toes: flat }; const at = onFoot(m, s); m.pose = pose; return at; }
  const box = (m, at, [x0, x1], [y0, y1], [z0, z1], look) => m.surface(16, 40, (t, q) => {
    // From the middle of the lower side, up, and to the middle of the upper one.
    const k = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1, z = t < 0.2 ? 0 : t > 0.8 ? 1 : (t - 0.2) / 0.6, c = Math.cos(q), n = Math.sin(q), r = Math.max(0.01, k) / (Math.abs(c) ** 9 + Math.abs(n) ** 9) ** (1 / 9), x = (1 + c * r) / 2, y = (1 + n * r) / 2;
    return { at: at(x0 + (x1 - x0) * x, y0 + (y1 - y0) * y, z0 + (z1 - z0) * z), ...look(x, y, z) };
  });
  const HIGH = 0.0286;
  function clogs(m, tint) {
    const color = rgb(tint), wood = (seed, dark = 0) => (x, y, z) => { const grain = Math.sin(y * 34 + 2.2 * Math.sin(x * 5 + seed) + seed); return { color: mix(mix(color, DARK, dark + 0.16 + 0.14 * grain + 0.12 * step(0.55, 0.9, around(x * 5, y * 3, 1.4, 341 + seed))), [1, 1, 1], 0.06 * step(0.9, 1, z)), shine: 0.12 }; };
    m.fine = true;
    for (const s of SIDES) {
      const at = onBoard(m, s);
      box(m, at, [-0.048, 0.13], [-0.0285, 0.0325], [-0.0095, 0.0005], wood(1));
      for (const [from, to, n] of [[-0.014, 0.004, 2], [0.066, 0.084, 3]]) box(m, at, [from, to], [-0.027, 0.031], [-0.0095 - HIGH + 0.0095, -0.0085], wood(n, 0.18));
    }
    m.fine = false;
  }
  // Two thick straps go from between the first two toes to both sides.
  function clogStraps(m, tint) {
    const color = rgb(tint);
    for (const s of SIDES) {
      const at = onFoot(m, s);
      for (const k of [1, -1]) m.surface(40, 14, (t, q) => {
        const place = (x) => { const a = k * 1.75 * x ** 0.8, W = 0.026 - 0.004 * x, H = 0.018 + 0.028 * x ** 1.2; return [0.093 - 0.066 * x, -0.006 * (1 - x) + Math.sin(a) * W * 1.06, Math.max(0.002, 0.4 * H + Math.cos(a) * 0.68 * H)]; };
        const r = 0.0036 * (0.75 + 0.35 * Math.sin(Math.PI * t)) * (t === 0 || t === 1 ? 0.05 : 1), p = place(t);
        return { at: at(p[0] + Math.cos(q) * r, p[1] + Math.sin(q) * r * 0.55, p[2] + Math.sin(q) * r * 0.85 + 0.0012), color: hide(color, q, t * 7, 351 + k, 0.35 * step(0.5, 1, Math.sin(t * 60 + q))), shine: 0.06 };
      });
      // The knot between the toes.
      m.surface(10, 12, (t, q) => ({ at: at(0.094 + Math.cos(q) * 0.0032 * Math.sin(Math.PI * Math.max(0.03, Math.min(0.97, t))), -0.006 + Math.sin(q) * 0.0032 * Math.sin(Math.PI * Math.max(0.03, Math.min(0.97, t))), 0.0195 * (1 - t)), color: hide(color, q, t * 3, 353), shine: 0.06 }));
    }
  }

  NV.realFeet = { onLeg, onFoot, upper, sole, shaft, hide, FOOT, strip };
  Object.assign(NV.REAL_ART, { "knee-guards": kneeGuards, greaves, sandals, "wooden-clogs": clogs, "wooden-clogs-straps": clogStraps });
  Object.assign(NV.REAL_ART, { shoes, "ranger-boots": ranger, "short-boots": short, "hide-boots": hideBoots, "wizard-boots": wizard, "knight-boots": knight });
})((globalThis.NV ??= {}));
