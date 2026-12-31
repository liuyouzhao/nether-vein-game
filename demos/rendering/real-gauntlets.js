// How gauntlets and the metal mask are drawn. Both are worn outside of everything else on the arms and on the face.
((NV) => {
  const { bump, curve, step, dot, sub, unit } = NV.realMath, { armShape } = NV.realShapes, { placeOnHead, shapes, onFace, EYES } = NV.realHead, { around } = NV.realGarments, { forged, iron } = NV.realPlate;
  const TAU = 2 * Math.PI, SIDES = [1, -1], DARK = [0.045, 0.036, 0.03], LEATHER = 0.2;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const signed = (a) => { const x = ((a % TAU) + TAU) % TAU; return x > Math.PI ? x - TAU : x; };
  // Worn leather. seam is 1 on a seam.
  const hide = (color, a, y, seed, crease = 0, seam = 0, rubbed = 0) => {
    const worn = around(a, y * 0.5, 2.2, seed), spots = around(a, y * 1.6, 5, seed + 7);
    return { color: mix(mix(mix(color, [1, 1, 1], 0.1 * step(0.6, 0.9, worn) + 0.12 * rubbed), [0, 0, 0], 0.1 + 0.18 * step(0.5, 0.2, worn) + 0.1 * spots + 0.4 * crease), DARK, 0.75 * seam), shine: LEATHER };
  };

  // A place on the forearm: t is 1 at the elbow and 2 at the wrist. Angle 0 is the side of the back of the hand, so that a
  // plate turns with the hand.
  function onForearm(m, s) {
    const arm = armShape(m, s), { elbow, wrist } = m.arms[s], along = unit(sub(wrist, elbow)), front = unit([1, 0, 0].map((v, i) => v - along[0] * along[i])), side = [along[1] * front[2] - along[2] * front[1], along[2] * front[0] - along[0] * front[2], along[0] * front[1] - along[1] * front[0]];
    const back = m.palms[s].palm.map((v) => -v), turn = Math.atan2(dot(back, side), dot(back, front));
    const place = (radius) => (t, angle) => m.limbAt(arm.joints, [1, 0, 0], (x, a) => radius(x, a), null)(t, angle + turn).at;
    return { at: (t, angle, out) => place((x, a) => arm.radius(x, a).map((r) => r + out))(t, angle), polar: (t, angle, r) => place(() => [r, r])(t, angle), size: (t) => arm.radius(t, 0)[1] };
  }
  NV.realForearm = { onForearm };
  const strip = (m, rings, at, look) => m.surface(rings, 16, (t, q) => {
    const c = Math.cos(q), n = Math.sin(q), end = t === 0 || t === 1 ? 0.04 : 1;
    return { at: at(t, Math.sign(c) * Math.abs(c) ** 0.5 * end, Math.sign(n) * Math.abs(n) ** 0.7 * end), ...look(t, q) };
  });
  const FROM = 1.24, TO = 1.97;

  // ---- Gloves ----
  // Of small plates that lie on each other, or of leather with seams.
  const metalGlove = (m, s, color) => NV.realHand(m, s, null, { room: 0.0022, look: (t, angle, finger) => {
    if (finger < 0) {
      const back = step(0.1, -0.3, Math.cos(angle)), row = t < 0.72 ? (t / 0.18) % 1 : 0.5, knuckle = bump(t, 0.86, 0.07) * back;
      return { out: 0.0016 * row * back + 0.0026 * knuckle, ...iron(color, around(angle, t * 4, 1.6, 401 + s), 0.75 * step(0.14, 0.02, row) * back + 0.5 * bump(t, 0.76, 0.02) * back) };
    }
    const row = ((t + 0.1) / 0.34) % 1;
    return iron(color, around(angle, t * 3 + finger, 1.6, 403), 0.7 * step(0.16, 0.03, row));
  } });
  const leatherGlove = (m, s, color) => NV.realHand(m, s, null, { room: 0.0014, look: (t, angle, finger) => {
    if (finger < 0) { const back = -Math.cos(angle), x = Math.sin(angle), line = back > 0 ? Math.max(...[-0.45, 0, 0.45].map((p) => bump(x, p, 0.05))) * step(0.3, 0.4, t) * step(0.9, 0.8, t) : 0; return hide(color, angle, t * 5, 411, 0.35 * bump(t, 0.12, 0.05), 0.6 * line, 0.4 * bump(t, 0.88, 0.07) * Math.max(0, back)); }
    return hide(color, angle, t * 4 + finger * 3, 413, 0.5 * bump(t, 1, 0.06) + 0.5 * step(1.4, 1.36, t) * step(1.3, 1.34, t));
  } });

  // The glove goes on under the forearm piece, so that no skin is visible at the wrist.
  const sleeve = (m, s, look) => { const { at } = onForearm(m, s); m.surface(14, 32, (k, q) => { const end = k === 0 || k === 1; return { at: at(1.8 + 0.199 * k, q, end ? 0.02 : 0.17), ...look(k, q) }; }); };

  // ---- Forearms ----
  const EDGE = 1.2;
  // One side only: two flat faces with a sharp edge between them, or one round piece of leather.
  function half(m, s, sharp, look) {
    const { polar, size } = onForearm(m, s);
    m.surface(70, 64, (k, q) => {
      const outer = q < Math.PI, u = outer ? (q / Math.PI) * 2 - 1 : 1 - ((q - Math.PI) / Math.PI) * 2, a = u * EDGE, b = Math.abs(a), end = k === 0 || k === 1, t = FROM + 0.05 * Math.abs(u) ** 1.6 + (TO - FROM - 0.03 * Math.abs(u) - 0.05 * Math.abs(u) ** 1.6) * k;
      const r = size(t), edge = r + 0.36, keel = Math.max(r * 1.34, r + 0.6), x = edge * Math.cos(EDGE), y = edge * Math.sin(EDGE), face = sharp ? (keel * y) / (y * Math.cos(b) + (keel - x) * Math.sin(b)) : r + 0.42 + 0.1 * Math.cos(a), { out = 0, ...color } = look(t, k, u, outer);
      return { at: polar(t, a, face + (outer && !end ? out : -0.16)), ...color };
    });
  }
  // All around the forearm. It is wider at the elbow, and its edges go in.
  function whole(m, s, look) {
    const { at } = onForearm(m, s);
    m.surface(90, 64, (k, q) => { const end = k === 0 || k === 1, t = FROM + (TO - FROM) * k, { out = 0, ...color } = look(t, k, signed(q)); return { at: at(t, q, end ? 0.05 : 0.4 + 0.18 * (1 - k) ** 2 + out), ...color }; });
  }
  const ring = (m, s, t0, look, wide = 0.02, from = EDGE - 0.12) => { const { at } = onForearm(m, s); strip(m, 40, (x, y, z) => at(t0 + wide * y, from + (TAU - 2 * from) * x, 0.26 + 0.13 * z), look); };

  const kinds = {
    "half-plate-gauntlets": (m, color) => forged(m, () => { for (const s of SIDES) {
      half(m, s, true, (t, k, u, outer) => ({ out: 0.15 * step(0.05, 0.025, k) + 0.13 * step(0.95, 0.975, k) + 0.1 * step(0.9, 0.96, Math.abs(u)), ...iron(color, around(u * 2 + 2, t * 9, 1.6, 421 + s), outer ? Math.max(0.7 * bump(k, 0.065, 0.012), 0.6 * bump(Math.abs(u), 0.87, 0.02)) : 0.5) }));
      for (const t0 of [1.4, 1.8]) ring(m, s, t0, (t) => iron(color, around(t * 5, t0 * 4, 1.6, 423), 0));
      sleeve(m, s, (k, q) => iron(color, around(q, k * 2, 1.6, 425), 0.2));
      metalGlove(m, s, color);
    } }),
    // A closed tube of two halves, with an edge above, a ridge on the outer side, and three narrow plates at the wrist.
    "full-plate-gauntlets": (m, color) => forged(m, () => { for (const s of SIDES) {
      const JOINTS = [0.76, 0.84, 0.92];
      whole(m, s, (t, k, a) => { const lame = k > 0.68 ? JOINTS.reduce((sum, j) => sum + (k > j - 0.08 && k < j ? (k - j + 0.08) / 0.08 : 0), 0) : 0; return { out: 0.2 * step(0.07, 0.04, k) + 0.24 * Math.exp(-((a / 0.13) ** 2)) * step(0.7, 0.62, k) + 0.15 * lame, ...iron(color, around(a, t * 9, 1.6, 431 + s), Math.max(0.7 * bump(k, 0.09, 0.012), ...JOINTS.map((j) => 0.9 * bump(k, j, 0.012)), k < 0.68 ? 0.7 * step(0.05, 0.025, Math.abs(Math.abs(a) - 1.7)) : 0)) }; });
      sleeve(m, s, (k, q) => iron(color, around(q, k * 2, 1.6, 425), 0.2));
      metalGlove(m, s, color);
    } }),
    "half-leather-gauntlets": (m, color) => { for (const s of SIDES) {
      half(m, s, false, (t, k, u, outer) => { const near = Math.min((1 - Math.abs(u)) * 1.7, k * 7, (1 - k) * 7), stitch = bump(near, 0.36, 0.07) * step(-0.1, 0.3, Math.sin(k * 90 + u * 40)); return { out: 0.05 * step(0.5, 0.2, near), ...hide(color, u * 2 + 2, t * 14, 441 + s, 0.3 * bump(near, 0.5, 0.06), outer ? 0.8 * stitch : 0.7, 0.5 * step(0.25, 0.1, near)) }; });
      for (const t0 of [1.38, 1.6, 1.82]) ring(m, s, t0, (t, q) => hide(mix(color, DARK, 0.4), q, t * 6, 443), 0.024);
      sleeve(m, s, (k, q) => hide(color, q, k * 2, 445));
      leatherGlove(m, s, color);
    } },
    // It is closed with a lace on the inner side.
    "full-leather-gauntlets": (m, color) => { for (const s of SIDES) {
      whole(m, s, (t, k, a) => { const x = signed(a - Math.PI), row = (k * 6.5) % 1, lace = k > 0.1 && k < 0.95 ? step(0.5, 0.44, Math.abs(x)) * step(0.14, 0.07, Math.abs(Math.abs(row - 0.5) - (Math.abs(x) / 0.5) * 0.42)) : 0, slit = 0.8 * step(0.09, 0.05, Math.abs(x)), cuff = step(0.17, 0.15, k), fold = bump(k, 0.62 + 0.03 * Math.sin(a), 0.03) + 0.8 * bump(k, 0.75 + 0.03 * Math.cos(a), 0.03);
        const seams = Math.max(...[-0.9, 0.9].map((p) => bump(a, p, 0.045))) * step(0.17, 0.19, k); return { out: 0.13 * cuff - 0.05 * fold + 0.07 * lace, ...hide(lace > 0.5 ? mix(color, [1, 1, 1], 0.22) : color, a, t * 14, 451 + s, 0.5 * fold, Math.max(slit * (1 - lace), 0.7 * seams, 0.9 * bump(k, 0.17, 0.012)), 0.5 * cuff) }; });
      sleeve(m, s, (k, q) => hide(color, q, k * 2, 445));
      leatherGlove(m, s, color);
    } },
  };
  for (const name in kinds) NV.REAL_ART[name] = (m, tint) => kinds[name](m, rgb(tint));

  // ---- The metal mask ----
  // One smooth, round piece of metal in the shape of a face, from the hair to the chin. The large eyes are open, but there is
  // only metal in them, without pupils and without holes. No line is painted around them: the lids stand out, and light and
  // shadow draw the line.
  const FLAT = { hump: 0, eyebrow: 0, brow: 0, socket: 0, hollow: { male: 0, female: 0 }, gentle: 0, eye: { open: 0, tilt: 0, wide: 1 } };
  const LOOKS = {
    female: { ...FLAT, width: { female: [[0, 1.2], [0.03, 1.08], [0.08, 0.98], [0.16, 0.99], [0.28, 1.05], [0.42, 1.04], [0.6, 1]] }, nose: 0, bridge: 0, noseWidth: 0.3, lips: 0.5, mouthWidth: 0, cheekbone: 0, cheeks: 0.35, chin: 0.8 },
    male: { ...FLAT, width: { male: [[0, 1.7], [0.03, 1.26], [0.08, 1.08], [0.16, 1.0], [0.28, 0.97], [0.42, 0.99], [0.6, 1]] }, nose: 0.7, bridge: 0.95, noseWidth: 0.92, lips: 0.5, mouthWidth: 0, cheekbone: 0.4, cheeks: 0, chin: 0.9 },
  };
  // up and under: how far the eye is open above and below its middle. tilt: how much its outer corner goes up.
  // The view from above lifts the outer corners, so an eye that looks level goes down a little.
  const OPEN = { female: { side: 0.143, at: 0.462, wide: 0.084, up: 0.058, under: 0.044, tilt: -0.12 }, male: { side: 0.135, at: 0.482, wide: 0.08, up: 0.036, under: 0.03, tilt: -0.07 } };
  // The female eye is high beside the nose and gets lower to the outer corner, which is not pointed. Its upper edge is nearly
  // straight, and its lower edge is round. Shares of up and under, from the inner to the outer corner.
  // The male eye has corners: a flat upper edge that bends down to the outer corner.
  const LIDS = { female: { up: [[-1, -0.25], [-0.85, 0.35], [-0.65, 0.75], [-0.4, 0.96], [-0.15, 1], [0.1, 0.96], [0.5, 0.74], [0.85, 0.34], [1, 0.05]], under: [[-1, 0.4], [-0.85, 0.62], [-0.6, 0.88], [-0.25, 1], [0.2, 0.86], [0.6, 0.56], [0.9, 0.22], [1, 0.05]] },
    male: { up: [[-1, -0.1], [-0.72, 0.75], [-0.5, 1], [0.35, 0.96], [0.62, 0.72], [1, -0.15]], under: [[-1, 0.2], [-0.62, 0.62], [-0.1, 0.92], [0.45, 1], [0.7, 0.7], [1, 0.2]] } };
  const maskShapes = (type, color) => shapes((add) => {
    const look = LOOKS[type], female = type === "female", eye = OPEN[type], WIDE = 1.3, TOP = 0.945;
    const skin = (t, a) => {
      const [f, s, z] = onFace(type, look, [1, 1, 1], t, (a + TAU) % TAU).at, u = Math.abs(s), x = u - eye.side, y = z - eye.at - eye.tilt * x, front = step(1.25, 0.5, Math.abs(a));
      const e = Math.max(-1, Math.min(1, x / eye.wide)), lids = LIDS[type];
      // The distance to a lid, also where it is steep.
      const lid = (list, size) => { const D = 0.03, slope = (size * (curve(list, Math.min(1, e + D)) - curve(list, Math.max(-1, e - D)))) / (2 * D * eye.wide); return [size * curve(list, e), Math.hypot(1, slope)]; };
      const [top, a1] = lid(lids.up, eye.up), [low, a2] = lid(lids.under, eye.under), above = (top - y) / a1, below = (y + low) / a2, lidded = Math.min(above, below, (eye.wide - Math.abs(x)) * 1.3);
      const inside = front <= 0.05 ? -1 : lidded, upper = above < below;
      // The eyebrow of a man: a soft edge, a little lower beside the nose, which looks cold and calm. A woman has none.
      const brow = female ? 0 : bump(z, 0.574 + 0.05 * u, 0.026) * step(0.035, 0.07, u) * step(0.25, 0.19, u) * front;
      // The nose of a woman is short, and its tip is high above the chin.
      const nose = female ? front * curve([[0, 0], [0.302, 0], [0.322, 0.03], [0.35, 0.056], [0.378, 0.066], [0.43, 0.036], [0.52, 0.022], [0.6, 0.008], [0.66, 0], [1, 0]], z) * bump(u, 0, curve([[0.33, 0.034], [0.38, 0.032], [0.48, 0.026], [0.6, 0.032]], z)) : 0;
      // The mouth: two soft lips, and its corners go up a little.
      const half = female ? 0.054 : 0.082, m0 = female ? 0.278 + 1.1 * u * u : 0.2 + 0.25 * u * u, on = step(half, half * 0.35, u) * front, lips = 0.013 * on * (bump(z, m0 + 0.018, 0.017) + 1.15 * bump(z, m0 - 0.022, 0.02));
      // The bones of the face: hollows around the eyes, deepest beside the nose and under the brow, low cheekbones, and flatter
      // cheeks below them. The eyeball stands out a little in its hollow.
      const hollow = front * bump(z, eye.at + (female ? 0.03 : 0.022), female ? 0.075 : 0.062) * bump(u, eye.side - 0.012, 0.09), inner = front * bump(z, eye.at + 0.035, 0.05) * bump(u, 0.07, 0.03);
      const bone = front * bump(z, 0.355 + 0.25 * (u - 0.2), 0.04) * bump(u, 0.205, 0.06), below2 = front * bump(z, female ? 0.26 : 0.245, 0.055) * bump(u, 0.185, 0.05);
      const ball = 0.026 * step(-0.004, 0.02, inside) * Math.max(0, 1 - (x / (eye.wide * 1.2)) ** 2 - (y / (eye.up * 1.5)) ** 2), rim = front * (upper ? 0.017 * bump(inside, -0.013, 0.012) : 0.002 * bump(inside, -0.011, 0.012));
      const bones = -0.052 * hollow - (female ? 0.022 : 0.014) * inner + 0.02 * bone - (female ? 0.015 : 0.017) * below2 + ball + rim;
      const round = 0.035 * front * step(0, 0.12, z) * step(0.95, 0.7, z);
      return { p: [f + round + lips + bones + nose + 0.022 * brow - 0.02 * step(-0.006, 0.006, above) * step(-0.012, 0.03, below) * step(-0.01, 0.01, inside) - 0.01 * front * bump(z, m0, 0.008) * step(half, half * 0.7, u), s, z], line: front * (upper || !female ? 1 : 0.5) * bump(inside, upper ? -0.004 : 0, upper ? (female ? 0.007 + 0.014 * step(-0.95, -0.3, e) : 0.013) : 0.006), inside: step(0.004, 0.012, inside), shade: (0.75 * hollow * step(-0.03, 0.02, y) + 0.5 * inner + 0.35 * below2) * step(0.004, -0.01, inside), mouth: bump(z, m0, 0.0065) * step(half, half * 0.8, u) * front };
    };
    add(230, 320, (k, q) => {
      const outer = q < Math.PI, u = outer ? 1 - (q / Math.PI) * 2 : ((q - Math.PI) / Math.PI) * 2 - 1, up = 0.012 + (TOP - 0.012 - 0.05 * Math.abs(u) ** 3) * k, a = u * (WIDE - 0.12 * step(0.6, 0.86, up)), end = k === 0 || k === 1, { p, line, inside, mouth, shade } = skin(up, a), rim = Math.min((1 - Math.abs(u)) * 1.5, k * 1.2, (1 - k) * 1.2);
      const out = outer && !end ? 0.03 : 0.006, l = Math.hypot(p[0], p[1] * 1.2) || 1;
      const metal = iron(color, 0.12 * around(a + 2, up * 4, 1.4, 461), outer ? Math.max(0.34 * line, 0.25 * mouth, 0.2 * shade) : 0.7);
      return { at: [p[0] + (out * p[0]) / l, p[1] + (out * 1.2 * p[1]) / l, p[2] - 0.012 * step(0.05, 0, up) + (female ? 0.035 * Math.max(0, 1 - up / 0.25) : 0)], ...metal, color: mix(metal.color, [1, 1, 1], outer ? 0.1 * inside : 0) };
    });
  });
  const once = new Map();
  NV.REAL_ART["metal-mask"] = (m, tint) => {
    const type = m.figure.bodyType, key = type + tint;
    if (!once.has(key)) once.set(key, maskShapes(type, rgb(tint)));
    forged(m, () => placeOnHead(m, once.get(key)));
  };
  // The cloth mask has the same place.
  if (NV.REAL_ART.mask) { NV.REAL_ART["cloth-mask"] = NV.REAL_ART.mask; delete NV.REAL_ART.mask; }
})((globalThis.NV ??= {}));
