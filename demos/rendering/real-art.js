// How the Real adapter draws each art. Every entry adds its surfaces to a
// RealFigure. Here are the body and the hair. Weapons are in real-weapons.js,
// clothes in real-garments.js, and cloaks in real-clothes.js.
((NV) => {
  const { curve, bump, step, add, sub, unit, cross, dot } = NV.realMath, move = add;
  const SIDES = [1, -1], TURN = 2 * Math.PI;

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const UNDERWEAR = "#e6e2da"; // Its colour when the player chose no other one.
  // An angle around the body as the distance from the front: 0 front, PI back.
  const fromFront = (angle) => (angle > Math.PI ? 2 * Math.PI - angle : angle);

  // The lower and upper end of the trunk.
  const trunkEnds = ({ hip, neck, height }) => [hip - 0.05 * height, neck + 0.012 * height];
  // Half depth and half width of the trunk at a share of its height, for one angle.
  function trunkSection({ size, female }, t, angle) {
    const { trunk: shape, build } = size, a = fromFront(angle);
    let w = size.trunkUnit, out = 0;
    if (female) out += 0.414 * bump(t, 0.64, t > 0.64 ? 0.1 : 0.08) * bump(a, 0.5, 0.42) - 0.05 * bump(a, Math.PI, 0.25) * step(0.2, 0.4, t) - (0.055 * bump(a, 0, 0.13) + 0.047 * bump(a, 0.72, 0.14)) * step(0.24, 0.34, t) * (1 - step(0.5, 0.58, t));
    else {
      const k = build.muscle;
      out += 0.12 * k * bump(t, 0.68, 0.085) * bump(a, 0.55, 0.42);
      out -= 0.07 * k * bump(a, 0, 0.12) * step(0.25, 0.4, t) * (1 - step(0.74, 0.84, t));
      out -= 0.05 * k * bump(a, 0.7, 0.13) * bump(t, 0.42, 0.12);
      out -= 0.035 * k * bump(a, 0.28, 0.3) * (bump(t, 0.36, 0.018) + bump(t, 0.45, 0.018) + bump(t, 0.545, 0.022));
      out += 0.05 * k * bump(t, 0.7, 0.1) * bump(a, 2.45, 0.3);
    }
    out += (female ? 0 : 0.08) * bump(t, 0.14, 0.09) * bump(a, 2.6, 0.45);
    out -= 0.07 * bump(a, Math.PI, 0.16) * step(0.12, 0.3, t) * (1 - step(0.85, 0.95, t));
    // The upper end disappears in the neck.
    w *= 1 - 0.3 * step(0.94, 1, t);
    return [(curve(shape.depth, t) + out) * w * curve(build.trunkDepth, t), (curve(shape.width, t) + out * 0.6) * w * curve(build.trunkWidth, t)];
  }

  // The trunk and the thighs of a female body flow into each other. Where the
  // surface of one is close to the other one, it moves out a little: blend is the
  // distance at which this starts.
  const fillet = (distance, blend) => Math.max(0, blend - Math.abs(distance)) ** 2 / (4 * blend);
  // The upper end of a female thigh: it is on the side of the trunk, with the outer side of the
  // hip and the buttock, and it moves with the leg. t is 0 at its upper end, 1 at the hip
  // joint, and 2 at this share of the thigh, where it has the shape of the leg.
  const HAUNCH = 0.5;
  function haunchJoints(m, s, build = m.size.build) {
    const { hip, knee, front } = m.legs[s], h = m.size.height;
    return Object.assign([m.lean([-0.004 * h, m.size.hipWidth * 0.74 * s, m.size.hip + build.hipTop * h]), hip, add(hip, sub(knee, hip), HAUNCH)], { front });
  }
  function haunchRadius(m, t, build) {
    const { limbs, height } = m.size, at = Math.max(0.3, HAUNCH * (t - 1)), leg = curve(limbs.leg, at) * curve(build.leg, at);
    return height * curve([[0, 0.003], [0.1, 0.006], [0.3, 0.021], [0.65, 0.042], [1.05, 0.0515], [1.6, leg], [2, leg]], t);
  }
  // The inner side of all thighs is the same near the hip, so that the briefs can be seen.
  const BASE = { leg: [[0, 1.05], [0.35, 1.06], [1, 1.05]] }, INNER = 1.02;
  // The outer line of the hip: [place, share of the widest place].
  const OUTER = [[0, 0.01], [0.08, 0.1], [0.18, 0.25], [0.32, 0.46], [0.48, 0.67], [0.65, 0.84], [0.83, 0.96], [0.93, 0.993], [1, 1]];
  function haunchShape(m, s, build = m.size.build) {
    const h = m.size.height, leg = legShape(m, s, build);
    return {
      joints: haunchJoints(m, s, build),
      radius(t, angle) {
        const like = leg.radius(Math.max(0.0, HAUNCH * (t - 1)), angle), own = haunchRadius(m, t, BASE), share = step(1.15, 1.62, t);
        const back = Math.max(0, -Math.cos(angle)), front = Math.max(0, Math.cos(angle)), outer = Math.sin(angle) * s < 0;
        const buttock = build.buttock * h * bump(t, 0.98, 0.42) * back ** 1.2, flat = 0.008 * h * front * (1 - step(0.9, 1.5, t));
        const side = outer ? build.thighSide * h * build.hipSide * bump(t, 1, build.hipSide > 0.5 ? 0.62 : 0.5) : 0;
        const [deep, wide] = [own + buttock - flat, own * 0.98 + side].map((r, i) => r + (like[i] - r) * share);
        // The outer line is one curve from the waist to the widest place of the thigh, with only
        // one top. Below it is the line of the leg.
        if (outer) {
          const widest = 1 + build.thighAt / HAUNCH, line = (x) => leg.radius(HAUNCH * (x - 1), angle)[1];
          return [deep, t < widest ? line(widest) * curve(OUTER, t / widest) ** build.hipSlim : line(t)];
        }
        return [deep, Math.min(wide, INNER * m.size.hipWidth)];
      },
      moved: (t, at, out) => (t < 1.5 ? add(at, out, fillet(fromTrunk(m, at), build.hipBlend * h)) : at),
    };
  }
  function fromThighs(m, p, build) {
    let best = { distance: 1e9 };
    for (const s of SIDES) {
      const joints = haunchJoints(m, s, build);
      for (const i of [0, 1]) {
        const way = sub(joints[i + 1], joints[i]), t = Math.min(1, Math.max(0, dot(sub(p, joints[i]), way) / dot(way, way)));
        const off = sub(p, add(joints[i], way, t)), distance = Math.hypot(...off) - haunchRadius(m, i + t, BASE);
        if (distance < best.distance) best = { distance, off };
      }
    }
    return best;
  }
  function fromTrunk(m, p) {
    const [f, r, z] = m.unlean(p), [low, high] = trunkEnds(m.size), t = (z - low) / (high - low);
    const [depth, width] = trunkSection(m, Math.min(1, Math.max(0.06, t)), (Math.atan2(r, f) + 2 * Math.PI) % (2 * Math.PI));
    const share = Math.hypot(f / depth, r / width), away = share > 0 ? Math.hypot(f, r) * (1 - 1 / share) : -Math.min(depth, width);
    return t < 0 ? Math.hypot(Math.max(0, away), low - z) : away;
  }

  // A place on the trunk. extra is how far it is outside of the skin.
  function trunkAt(m, t, angle, extra = 0, build = m.size.drapeBuild) {
    const { size, female } = m, [low, high] = trunkEnds(size), [depth, width] = trunkSection(m, t, angle);
    const at = m.lean([Math.cos(angle) * (depth + extra), Math.sin(angle) * (width + extra), low + (high - low) * t]);
    if (!female || t >= 0.4) return at;
    const out = sub(at, m.lean([0, 0, low + (high - low) * Math.max(0.1, t)]));
    return add(at, unit(out), fillet(fromThighs(m, at, build).distance, size.build.hipBlend * size.height));
  }
  // The muscles of a leg: how far they stand out, or how deep the line between two of them is,
  // as a share of the height. a is 0 at the front, and grows to the outer side. t is 1 at the knee.
  function legMuscles(t, a, calfAt) {
    const at = (middle, wide) => Math.exp(-(((((a - middle + 3 * Math.PI) % TURN) - Math.PI) / wide) ** 2)), along = (from, to, soft = 0.14) => step(from - soft, from + soft, t) * (1 - step(to - soft, to + soft, t));
    let out = 0;
    if (t < 1.15) {
      // The front of the thigh: one long muscle, one on the outer side, and the drop above the inner side of the knee.
      out += 0.0016 * at(0.08, 0.32) * along(0.25, 0.72) + 0.0018 * at(1.0, 0.34) * along(0.3, 0.78) + 0.0036 * at(-0.72, 0.36) * bump(t, 0.8, 0.1) + 0.0016 * at(0.72, 0.3) * bump(t, 0.76, 0.1);
      out -= 0.0026 * at(0.52, 0.15) * along(0.36, 0.82) + 0.0022 * at(-0.3, 0.15) * along(0.55, 0.86, 0.1);
      // The line that goes from the hip over the front to the inner side of the knee.
      out -= 0.0024 * at(0.45 - 2.1 * t, 0.17) * along(0.16, 0.7);
      // The line on the outer side, and the two muscles at the back.
      out -= 0.0028 * at(1.68, 0.2) * along(0.28, 0.86);
      out += 0.0016 * (at(2.55, 0.3) + at(-2.55, 0.3)) * along(0.4, 0.85);
      out -= 0.0026 * at(Math.PI, 0.2) * along(0.45, 0.95);
      // The kneecap, and the hollows beside it.
      out += 0.002 * at(0, 0.36) * bump(t, 0.99, 0.045) - 0.002 * (at(0.72, 0.22) + at(-0.72, 0.22)) * bump(t, 0.99, 0.06);
    }
    if (t > 0.9) {
      // The calf has two heads. The inner one is larger, and it ends lower.
      const outerEnd = calfAt + 0.19, innerEnd = calfAt + 0.26;
      out -= 0.003 * at(Math.PI, 0.17) * along(1.1, innerEnd, 0.07);
      out += 0.0014 * at(2.5, 0.34) * bump(t, calfAt, 0.12) + 0.002 * at(-2.5, 0.36) * bump(t, calfAt + 0.05, 0.13);
      out -= 0.0022 * at(2.55, 0.42) * bump(t, outerEnd, 0.045) + 0.0024 * at(-2.55, 0.42) * bump(t, innerEnd, 0.045);
      out -= 0.0022 * (at(1.7, 0.2) + at(-1.6, 0.2)) * along(1.16, 1.55, 0.08);
      // The edge of the shin, and the tendon above the heel.
      out += 0.0013 * at(-0.08, 0.16) * along(1.16, 1.75, 0.08) - 0.002 * at(0.42, 0.2) * along(1.14, 1.55, 0.08);
      out -= 0.002 * (at(2.35, 0.26) + at(-2.35, 0.26)) * bump(t, 1.76, 0.11);
    }
    return out;
  }
  // The long muscle on the outer side of the thigh. On a strong female leg it stands out much more
  // than all others, from the hip to just above the knee, with a clear line in front of it.
  function outerThigh(t, a) {
    const middle = 1.28 - 0.42 * step(0.35, 0.85, t), away = a - middle, wide = away < 0 ? 0.36 : 0.62;
    const swell = curve([[0, 0.25], [0.16, 0.62], [0.36, 1], [0.52, 0.96], [0.7, 0.62], [0.86, 0.16], [0.95, 0]], t);
    return swell * (Math.exp(-((away / wide) ** 2)) - 0.42 * Math.exp(-(((away + 0.68) / 0.2) ** 2)) * step(0.1, 0.35, t));
  }
  // The shapes of a leg, an arm and a shoulder, for m.limb. Clothes on the torso are made
  // for the build size.drapeBuild.
  function legShape(m, s, build = m.size.build) {
    const { size, female } = m, h = size.height, { hip, knee, ankle, front: ahead } = m.legs[s];
    const round = (t) => curve(size.limbs.leg, t) * curve(build.leg, t) * h;
    return {
      joints: Object.assign([hip, knee, add(ankle, unit(sub(ankle, knee)), 0.012 * h)], { front: ahead }),
      radius(t, angle) {
        // The calf is only behind the shin. The front of the shin is the bone: an almost straight line
        // from the knee to the ankle.
        const full = round(t), facing = build.shin && t > 1 ? step(-0.25, 0.7, Math.cos(angle)) : 0, bone = facing ? Math.min(full, round(1) + (round(1.8) - round(1)) * Math.min(1, (t - 1) / 0.8)) : full;
        const r = full + (bone - full) * facing, back = Math.max(0, -Math.cos(angle));
        const calf = build.calfBack * h * bump(t, build.calfAt, build.calfLong) * back, cap = 0.005 * h * bump(t, 1, 0.09) * Math.max(0, Math.cos(angle));
        // Seen from the front, a strong calf stands out to both sides. The inner
        // half is fuller and ends a little lower than the outer one.
        // The front of a strong thigh: it begins below the hem of a shirt, is strongest in
        // the upper half, and becomes flat above the knee.
        const thigh = build.thighFront * h * step(0.14, 0.4, t) * (1 - step(0.48, 0.92, t)) * Math.max(0, Math.cos(angle)) ** 1.3;
        const inner = Math.sin(angle) * s > 0, sides = (1 - 0.9 * facing) * build.calfSide * h * (inner ? build.calfInner * bump(t, build.calfAt + 0.08, build.calfLong * 1.35) : bump(t, build.calfAt + 0.02, build.calfLong * 1.3));
        // The outer line of a female body is widest a little below the hip.
        const hip = inner ? 0 : build.thighSide * h * step(build.thighAt > 0.2 ? -0.35 : 0, build.thighAt, t) * (1 - step(build.thighAt + 0.04, Math.min(0.95, build.thighAt + 0.69), t));
        const wide = r * 0.94 + sides + hip;
        const from = Math.atan2(-Math.sin(angle) * s, Math.cos(angle)), muscle = h * (build.legMuscle * legMuscles(t, from, build.calfAt) + (build.outerThigh && t < 1 ? build.outerThigh * outerThigh(t, from) : 0)
          // One slim muscle lies on the outer side of the bone.
          + (facing ? 0.0022 * Math.exp(-(((from - 0.5) / 0.26) ** 2)) * bump(t, 1.3, 0.2) : 0));
        return [r + calf + cap + thigh + muscle, (female && inner ? Math.min(wide, m.size.hipWidth * (1.02 + 0.4 * step(0.35, 0.8, t))) : wide) + muscle];
      },
      moved: female ? (t, at, out) => (t < 0.5 ? add(at, out, fillet(fromTrunk(m, at), build.hipBlend * h)) : at) : null,
    };
  }
  function armShape(m, s) {
    const { size, female } = m, { build } = size, h = size.height, { shoulder, elbow, wrist } = m.arms[s];
    return {
      joints: [shoulder, elbow, wrist],
      radius(t, angle) {
        const r = curve(size.limbs.arm, t) * curve(build.arm, t) * h, muscle = (female ? 0.002 : 0.006) * build.muscle * h * bump(t, 0.55, 0.2) * Math.abs(Math.cos(angle));
        return [r + muscle, r];
      },
    };
  }
  // The shoulder muscle starts inside the chest, so the arm grows out of it.
  function shoulderShape(m, s) {
    const { size, female } = m, h = size.height, { shoulder, elbow } = m.arms[s], most = (female ? 0.025 : 0.036) * size.build.shoulder;
    return {
      most,
      joints: [m.lean([0, size.shoulderWidth * 0.3 * s, size.shoulder - 0.014 * h]), add(shoulder, [0, 0, -0.012 * h]), add(shoulder, sub(elbow, shoulder), 0.62)],
      radius(t) {
        const r = curve([[0, 0.002], [0.1, most * 0.45], [0.5, most * 0.82], [0.9, most * 0.97], [1.1, most], [1.3, most * 0.98], [1.8, most * 0.7], [2, 0.004]], t) * h;
        return [r, r];
      },
    };
  }

  function trunk(m, skin) {
    const { female } = m;
    // Fine enough for a clean edge of the underwear on the thighs.
    m.surface(female ? 120 : 44, female ? 72 : 36, (share, angle) => {
      const t = female ? curve([[0, 0], [0.45, 0.33], [1, 1]], share) : share;
      return { at: trunkAt(m, t, angle, 0, m.size.build), color: skin, shine: 0.3 };
    });
  }

  // Shorts that end above the middle of the thigh. The edges go into the body.
  function maleUnderwear(m, tint) {
    const look = { color: rgb(tint ?? UNDERWEAR), shine: 0.05 }, THICK = 0.22, TOP = 0.25, LEG = 0.42;
    m.surface(24, 48, (share, angle) => ({ at: share === 0 ? m.lean([0, 0, trunkEnds(m.size)[0] - THICK]) : trunkAt(m, TOP * Math.min(1, Math.max(0, (share * 24 - 1) / 22)), angle, share === 1 ? -0.3 : THICK), ...look }));
    for (const s of SIDES) {
      const leg = legShape(m, s);
      m.limb(leg.joints, [1, 0, 0], (t, angle) => leg.radius(t, angle).map((r) => r + (t > LEG - 1e-6 ? -0.3 : THICK)), () => look, leg.moved, 48, 32, [0, LEG]);
    }
  }
  // A bra without straps, and briefs with a narrow band around the hip. They are one part.
  function femaleUnderwear(m, tint) {
    const h = m.size.height, THICK = 0.13, look = { color: rgb(tint ?? UNDERWEAR), shine: 0.05 };
    // On the trunk, between two heights. The edges go into the body.
    const onTrunk = (rows, from, to) => m.surface(rows, 96, (share, angle) => {
      const x = Math.min(1, Math.max(0, (share * rows - 1) / (rows - 2))), a = fromFront(angle), end = share === 0 || share === 1;
      return { at: trunkAt(m, from(a) + (to(a) - from(a)) * x, angle, end ? -0.3 : THICK, m.size.build), ...look };
    });
    const front = (a) => 0.5 + 0.5 * Math.cos(a);
    onTrunk(16, (a) => 0.625 - 0.055 * front(a), (a) => 0.695 + 0.045 * front(a));
    onTrunk(24, () => 0.004, briefsTop);
    hipBand(m, THICK, 0.021 * h, look);
  }
  // The upper edge of the briefs, as a share of the height of the trunk.
  const briefsTop = (a) => 0.205 + 0.055 * Math.sin(a) ** 2 + 0.03 * (0.5 - 0.5 * Math.cos(a));
  // A band around the hip of a female body, at the upper edge of the briefs, or up higher. It has
  // more rows when it is wide.
  function hipBand(m, thick, WIDE, look, up = 0, rows = 3) {
    const [low, high] = trunkEnds(m.size), tall = high - low;
    // The band lies on the outside of the trunk and of both thighs, wherever they are. It stays
    // with the hip when a leg moves.
    const AROUND = 96, middle = (a) => low + tall * briefsTop(a) + (up - 0.0105) * m.size.height, ROWS = Array.from({ length: rows }, (_, i) => i / (rows - 1) - 0.5), near = 0.6 / (rows - 1), reach = ROWS.map(() => new Float64Array(AROUND));
    const note = ([f, r, z]) => {
      const angle = (Math.atan2(r, f) + TURN) % TURN, k = Math.round((angle / TURN) * AROUND) % AROUND, part = (z - middle(fromFront(angle))) / WIDE, away = Math.hypot(f, r);
      ROWS.forEach((row, i) => { if (Math.abs(part - row) < near) reach[i][k] = Math.max(reach[i][k], away); });
    };
    const grid = (rings, sides, place) => {
      const points = Array.from({ length: rings + 1 }, (_, i) => Array.from({ length: sides + 1 }, (_, k) => m.unlean(place(i / rings, (k / sides) * TURN))));
      for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++)
        note(mix(mix(points[i][k], points[i + 1][k], u / 4), mix(points[i][k + 1], points[i + 1][k + 1], u / 4), v / 4));
    };
    grid(20, 48, (x, angle) => trunkAt(m, 0.1 + 0.25 * x, angle, 0, m.size.build));
    for (const s of SIDES) {
      const haunch = haunchShape(m, s), place = m.limbAt(haunch.joints, [1, 0, 0], haunch.radius, haunch.moved);
      grid(30, 48, (x, angle) => place(0.02 + 0.9 * x, angle).at);
    }
    // It is stretched, so it goes straight over a hollow place.
    const smooth = reach.map((row) => row.map((v, k) => Math.max(v, (row[(k + 2) % AROUND] + row[(k + AROUND - 2) % AROUND]) / 2)));
    m.surface(rows + 1, AROUND, (share, angle) => {
      const j = Math.round(share * (rows + 1)), i = Math.min(rows - 1, Math.max(0, j - 1)), k = Math.round((angle / TURN) * AROUND) % AROUND, r = smooth[i][k] + (j % (rows + 1) ? thick : -0.3);
      return { at: m.lean([Math.cos(angle) * r, Math.sin(angle) * r, middle(fromFront(angle)) + ROWS[i] * WIDE]), ...look };
    });
  }

  function limbs(m, skin) {
    const { size, female } = m, h = size.height;
    for (const s of SIDES) {
      const leg = legShape(m, s), arm = armShape(m, s), shoulder = shoulderShape(m, s), look = () => ({ color: skin, shine: 0.3 });
      if (female) {
        const haunch = haunchShape(m, s);
        m.limb(haunch.joints, [1, 0, 0], haunch.radius, look, haunch.moved, 72, 60);
      }
      m.limb(leg.joints, [1, 0, 0], leg.radius, look, female ? null : leg.moved, 72, 96, [female ? 0.36 : 0, 2]);
      const from = m.surfaces.length;
      m.limb(arm.joints, [1, 0, 0], arm.radius, look);
      m.limb(shoulder.joints, [1, 0, 0], shoulder.radius, look);
      // A ball in the joint closes the back of the shoulder when the arm is in front
      // of the chest. It is just below the skin in all other positions.
      const middle = add(m.arms[s].shoulder, [0, 0, -0.008 * h]), ball = shoulder.most * 0.9 * h;
      m.surface(12, 16, (t, angle) => {
        const round = Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) * ball;
        return { at: add(middle, [Math.cos(angle) * round, Math.sin(angle) * round, -Math.cos(Math.PI * t) * ball]), color: skin, shine: 0.3 };
      });
      hand(m, s, skin);
      // The sheets have the arms alone.
      for (const surface of m.surfaces.slice(from)) surface.limb = "arm";
      foot(m, s, skin);
    }
  }
  // All sizes of hands and feet are shares of the body height.
  // A glove is the same hand, a little larger: room is a share of the height, and its look(t, angle, finger) gives the colour.
  function hand(m, s, skin, glove = null) {
    const { wrist } = m.arms[s], { along, palm, thumb, way } = m.palms[s], h = m.size.height * (m.female ? 0.88 : 1), slim = m.female ? 0.86 : 1;
    const grip = m.pose.grip[s];
    const at = (x, y, z) => add(add(add(wrist, along, x * h), thumb, y * h * slim), palm, z * h);
    const room = glove?.room ?? 0, lookOf = (finger) => (glove ? (t, angle) => glove.look(t, angle, finger) : () => ({ color: skin, shine: 0.25 }));
    m.surface(glove ? 40 : 14, glove ? 32 : 16, (t, angle) => {
      const side = Math.sin(angle), wide = curve([[0, 0.002], [0.08, 0.0148], [0.35, 0.0175], [0.75, 0.0225], [0.93, 0.0205], [1, 0.003]], t);
      const thick = curve([[0, 0.002], [0.08, 0.0145], [0.35, 0.0128], [0.8, 0.0095], [0.93, 0.0075], [1, 0.002]], t);
      // The ball of the thumb.
      const ball = 0.006 * bump(t, 0.42, 0.18) * Math.max(0, side) * Math.max(0, Math.cos(angle) + 0.4);
      const { out = 0, ...color } = lookOf(-1)(t, angle), more = (room + out) * Math.min(1, t * 12, (1 - t) * 12);
      return { at: at(-0.012 + 0.066 * t, side * (wide + ball * 0.6 + more), Math.cos(angle) * (thick + more) + ball), ...color };
    });
    // From the forefinger to the little finger: place across the palm and length.
    const FINGERS = [[0.0155, 0.044, 0], [0.0052, 0.049, 0.002], [-0.0052, 0.045, 0.001], [-0.015, 0.036, -0.003]];
    m.fine = true;
    FINGERS.forEach(([y, length, x], i) => {
      const first = 0.12 + grip * 1.35 + i * 0.05 * (1 - grip), second = first + 0.18 + grip * 1.55, spread = y * 0.25 * (1 - grip);
      const start = [0.046 + x, y, 0], joint = [start[0] + Math.cos(first) * length * 0.5, y + spread, Math.sin(first) * length * 0.5];
      const tip = [joint[0] + Math.cos(second) * length * 0.5, y + spread * 1.6, joint[2] + Math.sin(second) * length * 0.5];
      const r = ((i === 3 ? 0.0046 : 0.0054) + room * 0.55) * h * slim;
      m.limb([at(...start), at(...joint), at(...tip)], thumb, (t) => {
        const k = t > 1.75 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.75) / 0.25) ** 2)) * 0.83 : (1 - 0.1 * t) * (0.6 + 0.4 * step(0, 0.3, t));
        return [r * k, r * k];
      }, lookOf(i), null, glove ? 12 : 8, glove ? 24 : 12);
    });
    // The thumb lies beside the palm, and in front of the fingers of a fist.
    const base = [0.008, 0.013, 0.004], joint = mix([0.032, 0.029, 0.009], [0.033, 0.021, 0.02], grip), tip = mix([0.054, 0.032, 0.013], [0.043, 0.002, 0.029], grip);
    m.limb([at(...base), at(...joint), at(...tip)], thumb, (t) => {
      const k = t > 1.7 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.7) / 0.3) ** 2)) : 1.15 - 0.15 * t;
      return [(0.0064 + room * 0.55) * h * slim * k, (0.0064 + room * 0.55) * h * slim * k];
    }, lookOf(4), null, glove ? 12 : 8, glove ? 24 : 12);
    m.fine = false;
  }
  // With a cover, it is the foot of a sock: a little larger, and with one round end for all toes.
  function foot(m, s, skin, cover = null) {
    const [f, r, z] = m.legs[s].ankle, h = m.size.height, k = m.female ? 0.9 : 1, slim = m.female ? 0.86 : 1, { out, down, bend = 0 } = m.pose.toes[s];
    const BALL = 0.068;
    // Positions are from the ankle: front, outside, up from the sole. The toes
    // bend at the ball. Then the foot turns around the ankle, first down and
    // then to the outside.
    const at = (front, side, up) => {
      let x = front * k, y = side * slim, high = up;
      if (x > BALL && bend) {
        const more = x - BALL;
        [x, high] = [BALL + more * Math.cos(bend) - high * Math.sin(bend), high * Math.cos(bend) + more * Math.sin(bend)];
      }
      high -= m.size.ankle / h;
      const a = (x * Math.cos(down) + high * Math.sin(down)) * h, b = (high * Math.cos(down) - x * Math.sin(down)) * h;
      return [f + a * Math.cos(out) - y * h * s * Math.sin(out), r + (y * h * Math.cos(out) + a * Math.sin(out)) * s, z + b];
    };
    const look = () => ({ color: skin, shine: cover ?? 0.22 }), room = cover === null ? 0 : 0.0026;
    // Heel, arch and ball. side is 1 on the outside and -1 on the inside.
    m.surface(26, 20, (t, angle) => {
      const side = Math.sin(angle), up = Math.cos(angle);
      const wide = curve([[0, 0.0155], [0.25, 0.0165], [0.5, 0.017], [0.8, 0.023], [1, 0.021]], t);
      const top = curve([[0, 0.034], [0.1, 0.042], [0.22, 0.05], [0.4, 0.046], [0.6, 0.031], [0.85, 0.0165], [1, 0.011]], t);
      const arch = 0.012 * bump(t, 0.5, 0.17) * step(0.5, -0.8, side);
      // Both ends are round.
      const end = Math.min(1, t / 0.13, (1 - t) / 0.07), round = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2));
      const height = up > 0 ? 0.45 * top + 0.55 * top * up : 0.45 * top * (1 + up) ** 0.6 + arch * -up, middle = 0.4 * top;
      return { at: at(-0.036 - room + (0.122 + room) * t, side * (wide + room) * round * (up > 0 ? 1 - 0.25 * up * (1 - t) : 1) + 0.004 * t, middle + (height + room * up - middle) * round), ...look() };
    });
    if (cover !== null) {
      m.surface(16, 24, (t, angle) => {
        const x = 0.056 + 0.069 * t, round = Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.6)), start = Math.min(1, 0.05 + t * 8), side = Math.sin(angle), up = Math.cos(angle);
        // The end goes from the big toe back to the little one.
        return { at: at(x - 0.02 * step(0.4, 1, t) * Math.max(0, side), 0.0045 + side * 0.0285 * round * start, 0.0098 + up * 0.0125 * round * start), ...look() };
      });
      return;
    }
    // From the big toe to the little toe: place, front end and thickness.
    const TOES = [[-0.0125, 0.116, 0.0088], [0.0005, 0.114, 0.0062], [0.0092, 0.109, 0.0058], [0.0165, 0.103, 0.0053], [0.0225, 0.096, 0.005]];
    m.fine = true;
    for (const [side, end, r] of TOES) {
      const start = at(end - 0.034, side * 0.72, r * 1.1), joint = at(end - 0.015, side, r + 0.0015), tip = at(end, side * 0.98, r * 0.85);
      m.limb([start, joint, tip], [0, 0, 1], (t) => {
        const j = t > 1.5 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.5) / 0.5) ** 2)) : 0.45 + 0.55 * step(0, 0.8, t);
        return [r * 0.9 * j * h, r * j * h * slim];
      }, look, null, 8, 10);
    }
    m.fine = false;
  }

  // ---- Head ----
  // Everything on the head is in head heights: [front, side, up from the chin].
  // Its shape never changes, so it is made once for every body type and tint.
  const finished = new Map();
  function once(key, make) {
    if (!finished.has(key)) finished.set(key, make());
    return finished.get(key);
  }
  // Collects surfaces of the head. point(t, angle) gives { at, color, shine } and
  // loose: 0 moves with the head, and 1 moves with the shoulders.
  function shapes(build) {
    const list = [];
    build((rings, sides, point, fine = true) => {
      const points = [];
      for (let i = 0; i <= rings; i++) for (let k = 0; k < sides; k++) points.push(point(i / rings, (k / sides) * 2 * Math.PI));
      list.push({ rings, sides, points, fine });
    });
    return list;
  }
  // Loose hair lies on the chest and the back of every Build, not inside.
  function outsideTrunk(m, [f, r, z], amount) {
    const [low, high] = trunkEnds(m.size), t = (z - low) / (high - low);
    if (t > 1) return f;
    const [depth, width] = trunkSection(m, t, f > 0 ? 0.4 : Math.PI), across = Math.abs(r) / (width + 0.5);
    const least = across < 1 ? (depth + 0.5) * Math.sqrt(1 - across * across) : 0;
    // Soft, so that a lock keeps its thickness.
    const soft = 0.6, outside = least + soft * Math.log(1 + Math.exp((Math.abs(f) - least) / soft));
    return f + (Math.sign(f) * outside - f) * amount * Math.min(1, least);
  }
  // The same, but straight out of the body on every side of it, and outside of the clothes.
  function aroundTrunk(m, [f, r, z], amount) {
    const [low, high] = trunkEnds(m.size), t = (z - low) / (high - low);
    if (t > 1) return [f, r, z];
    let angle = Math.atan2(r, f), depth, width;
    for (let i = 0; i < 3; i++) {
      [depth, width] = trunkSection(m, Math.max(0.06, t), (angle + 2 * Math.PI) % (2 * Math.PI));
      angle = Math.atan2(r / width, f / depth);
    }
    const far = Math.hypot(f, r) || 1, least = Math.hypot(Math.cos(angle) * depth, Math.sin(angle) * width) + 0.9, soft = 0.6;
    const grown = 1 + ((least + soft * Math.log(1 + Math.exp((far - least) / soft))) / far - 1) * amount * step(1, 0.93, t);
    return [f * grown, r * grown, z];
  }
  // How far the ends of loose hair swing in every frame: [to the back, to the right], in pixels.
  // The hair is a pendulum below the head. It stays behind when the head moves, and the
  // air pushes it back in a walk and in a run.
  const WIND = { idle: 3, walk: 32, run: 74 }, FLUTTER = { idle: 0.25, walk: 0.7, run: 1.8 }, swings = new Map();
  function swingOf(m) {
    const { bodyType, build, animation, frame, attackHand } = m.figure, key = [bodyType, build, animation, attackHand].join();
    if (!swings.has(key)) {
      const FRAMES = NV.framesOf(animation), { seconds, loop, wind: air = loop ? "idle" : "" } = NV.ANIMATIONS[animation], PARTS = 12, dt = seconds / FRAMES / PARTS, length = m.size.head * 1.7;
      const heads = Array.from({ length: FRAMES }, (_, i) => {
        const at = new NV.RealFigure({ bodyType, build, animation, frame: i, attackHand, layers: [] }, true);
        return at.nod([0, 0, at.size.neck + at.size.head * 0.5]);
      });
      const head = (i) => heads[loop ? ((i % FRAMES) + FRAMES) % FRAMES : Math.min(FRAMES - 1, Math.max(0, i))];
      const place = [0, 0], speed = [0, 0], out = [];
      for (let turn = loop ? 0 : 4; turn < 5; turn++)
        for (let i = 0; i < FRAMES; i++) {
          // In a walk and in a run it also goes up and down with the steps.
          out[i] = [place[0] + (FLUTTER[air] ?? 0) * Math.sin((i / FRAMES) * 2 * TURN), place[1]];
          const push = [0, 1, 2].map((k) => (head(i + 1)[k] - 2 * head(i)[k] + head(i - 1)[k]) / (seconds / FRAMES) ** 2);
          for (let n = 0; n < PARTS; n++)
            for (const k of [0, 1]) {
              const pull = Math.max(120, 340 + 0.5 * push[2]) / length, wind = k ? 0 : (WIND[air] ?? 0), stays = k ? -push[1] : push[0];
              speed[k] += (0.45 * stays + wind - pull * place[k] - 5 * speed[k]) * dt;
              place[k] += speed[k] * dt;
            }
        }
      const most = m.size.head * 0.72;
      swings.set(key, out.map((p) => p.map((v) => most * Math.tanh(v / most))));
    }
    return swings.get(key)[frame];
  }
  function placeOnHead(m, list) {
    const [back, right] = swingOf(m), free = 1 - Math.min(1, Math.abs(m.pose.fall) / 1.2);
    const { height, head } = m.size, chin = height - head;
    // When the head looks over a shoulder, loose hair goes around the body to its ends, not straight through it.
    const around = m.female && m.figure.animation === "bowShoot";
    for (const { rings, sides, points, fine } of list) {
      m.fine = fine;
      m.surface(rings, sides, (t, angle) => {
        const { at, color, shine, loose = 0 } = points[Math.round(t * rings) * sides + Math.round((angle / (2 * Math.PI)) * sides)];
        // Hair in front of the shoulders lies on the chest, so it swings less. The back stops hair behind it.
        const much = free * loose * loose * (at[0] > 0 ? 0.25 : 1), b = Math.max(at[0] > 0 ? -1e9 : -0.05 * head * loose, back * much), side = right * much;
        const p = [at[0] * head - b, at[1] * head + side, chin + at[2] * head + (b * b + side * side) / (3.4 * head)];
        if (around && loose > 0) {
          const [f, r, z] = p, a = m.pose.headTurn * (1 - loose), q = [f * Math.cos(a) - r * Math.sin(a), r * Math.cos(a) + f * Math.sin(a), z];
          return { at: m.lean(aroundTrunk(m, q, step(0.05, 0.3, loose))), color, shine };
        }
        if (loose > 0.3) p[0] = outsideTrunk(m, p, step(0.3, 0.7, loose));
        const place = loose <= 0 ? m.nod(p) : loose >= 1 ? m.lean(p) : mix(m.nod(p), m.lean(p), loose);
        return { at: place, color, shine };
      });
    }
    m.fine = false;
  }

  // The skull is a rounded box around its middle: half depth, half width, half height.
  const SKULL = { middle: 0.6, size: [0.42, 0.335, 0.4], power: 2.4 };
  // A position on the skull in a direction from its middle, moved outwards by grow.
  function onSkull(direction, grow = 0) {
    const d = unit(direction), { middle, size, power } = SKULL;
    const r = d.reduce((sum, v, i) => sum + Math.abs(v / size[i]) ** power, 0) ** (-1 / power) + grow;
    return [d[0] * r, d[1] * r, middle + d[2] * r];
  }
  // Below the middle of the skull: half width, half depth, and how far the ring is
  // moved to the front.
  const JAW = {
    male: { width: [[0, 0.03], [0.03, 0.115], [0.08, 0.175], [0.16, 0.24], [0.28, 0.285], [0.42, 0.312], [0.6, 0.335]], lips: 0.1 },
    female: { width: [[0, 0.02], [0.03, 0.08], [0.08, 0.145], [0.16, 0.212], [0.28, 0.27], [0.42, 0.304], [0.6, 0.322]], lips: 0.085 },
    depth: [[0, 0.03], [0.03, 0.1], [0.08, 0.17], [0.16, 0.25], [0.28, 0.31], [0.42, 0.37], [0.6, 0.42]],
    back: [[0, 0.2], [0.08, 0.1], [0.16, -0.14], [0.28, -0.28], [0.36, -0.35], [0.46, -0.4], [0.6, -0.42]],
    shift: [[0, 0.24], [0.08, 0.2], [0.16, 0.14], [0.28, 0.09], [0.42, 0.04], [0.6, 0]],
  };
  const EYES = {
    male: { side: 0.13, up: 0.5, radius: 0.06, wide: 0.068, open: 0.0205, tilt: 0.05, iris: rgb("#6f8791") },
    female: { side: 0.126, up: 0.5, radius: 0.065, wide: 0.074, open: 0.034, tilt: 0.12, iris: rgb("#7f9a86") },
  };
  const EYE_MIDDLE = 0.285, DARK = rgb("#1d1413"), LIPS = rgb("#7d3a35"), WHITE = rgb("#ddd6cc");

  // The Faces. 1 and 3 have sharp edges, and 2 and 4 are round. Most numbers are
  // factors for the basic face above. width: of the face, from the chin (0) to the
  // forehead (0.6). hump: on the bridge of the nose. hollow: below the cheekbones.
  // cheeks: how full they are. gentle: eyebrows without a frown. eye: open, tilt, wide.
  const ROUND = {
    male: [[0, 2], [0.03, 1.5], [0.08, 1.3], [0.16, 1.17], [0.28, 1.09], [0.42, 1.04], [0.6, 1]],
    female: [[0, 2], [0.03, 1.5], [0.08, 1.29], [0.16, 1.17], [0.28, 1.1], [0.42, 1.05], [0.6, 1]],
  };
  const SHARP = {
    male: [[0, 2], [0.03, 1.3], [0.08, 1.16], [0.16, 1.1], [0.28, 1], [0.42, 1], [0.6, 1]],
    female: [[0, 1.1], [0.08, 0.96], [0.16, 0.99], [0.28, 1], [0.42, 1.02], [0.6, 1]],
  };
  const FACES = {
    "face-1": { name: "Face 1", width: SHARP, nose: 1.06, bridge: 1.15, noseWidth: 1, hump: 0.006, lips: 1, mouthWidth: 1, brow: 1.25, eyebrow: 1.15, gentle: 0, socket: 1.15, cheekbone: 1.5, hollow: { male: 1.6, female: 0.35 }, cheeks: 0, chin: 1.3, eye: { open: 1, tilt: 0, wide: 1 } },
    "face-2": { name: "Face 2", width: ROUND, nose: 0.86, bridge: 0.85, noseWidth: 1.12, hump: 0, lips: 1.12, mouthWidth: 1, brow: 0.5, eyebrow: 0.9, gentle: 1, socket: 0.6, cheekbone: 0.4, hollow: { male: 0, female: 0 }, cheeks: 1, chin: 0.5, eye: { open: 1.18, tilt: -0.04, wide: 1.04 } },
  };
  function eyeOf(type, look) {
    const eye = EYES[type];
    return { ...eye, open: eye.open * look.eye.open, tilt: eye.tilt + look.eye.tilt, wide: eye.wide * look.eye.wide };
  }

  // One point on the skin of the head. t: up from the chin. angle: 0 is the front.
  function onFace(type, look, skin, t, angle) {
    const female = type === "female", jaw = JAW[type], eye = eyeOf(type, look), lips = jaw.lips * (look.mouthWidth || 1), a = fromFront(angle);
    // Female lips are already fuller.
    const full = 1 + (look.lips - 1) * (female ? 0.6 : 1);
    const top = t > 0.6 ? Math.max(1e-6, 1 - ((t - 0.6) / 0.4) ** 2.4) ** (1 / 2.4) : 1;
    let front = (curve(JAW.shift, t) + Math.cos(angle) * curve(JAW.depth, t) * top), side = Math.sin(angle) * curve(jaw.width, t) * curve(look.width[type], t) * top;
    // The back of the head is round down to the neck.
    front = Math.min(front, mix([front], [curve(JAW.back, t) * -Math.cos(angle) * top], step(1.9, 2.6, a))[0]);
    const u = Math.abs(side), face = step(1.5, 1.05, a), k = female ? 0.55 : 1;
    // The mouth is a line between two lips.
    const mouth = 0.192 + 0.25 * u * u, inMouth = step(lips, lips * 0.65, u) * (look.mouthWidth ? face : 0);
    const upperLip = bump(t, mouth + 0.012 + 0.009 * full, 0.015 * full) * inMouth, lowerLip = bump(t, mouth - 0.013 - 0.011 * full, 0.018 * full) * inMouth * step(lips, lips * 0.4, u);
    const line = (look.mouthWidth ? face : 0) * bump(t, mouth, 0.007) * step(lips * 1.08, lips * 0.8, u);
    // The nose gets wider and higher to its tip.
    const noseHigh = (curve([[0.275, 0], [0.3, 0.075], [0.33, female ? 0.098 : 0.112], [0.4, 0.075], [0.5, 0.04], [0.58, 0.022], [0.64, 0]], t) * curve([[0.34, look.nose], [0.5, look.bridge]], t) + look.hump * bump(t, 0.45, 0.06));
    const nose = noseHigh * bump(u, 0, curve([[0.28, 0.048], [0.34, 0.042], [0.45, 0.03], [0.6, 0.036]], t) * (female ? 0.85 : 1) * look.noseWidth);
    const wing = (look.nose ? 0.02 : 0) * look.noseWidth ** 1.5 * bump(u, 0.05 * look.noseWidth, 0.016 * look.noseWidth) * bump(t, 0.312, 0.02), nostril = (look.nose ? face : 0) * bump(u, 0.026 * look.noseWidth, 0.013 * look.noseWidth) * bump(t, 0.284, 0.009);
    const browUp = 0.582 + (female ? 0.04 : 0.1) * u - 0.5 * Math.max(0, u - 0.15) + 0.14 * look.gentle * (0.11 - u), brow = bump(t, browUp, 0.032) * bump(u, 0.12, 0.085);
    const socket = face * bump(t, 0.505, 0.05) * bump(u, 0.128, 0.07);
    const cheekbone = bump(t, 0.405, 0.045) * bump(u, 0.215, 0.055), hollow = look.hollow[type] * face * bump(t, 0.27, 0.07) * bump(u, 0.2, 0.05);
    const cheeks = look.cheeks * face * bump(t, 0.27, 0.09) * bump(u, 0.19, 0.08);
    const chin = bump(t, 0.07, 0.04) * bump(u, 0, female ? 0.055 : 0.085), underLip = bump(t, 0.13, 0.02) * bump(u, 0, 0.07);
    front += face * (nose + wing - 0.012 * nostril + 0.03 * k * look.brow * brow - 0.05 * look.socket * socket + 0.02 * look.cheekbone * cheekbone - 0.022 * hollow + 0.022 * cheeks + 0.03 * look.chin * chin - 0.014 * underLip + (0.018 * upperLip + 0.022 * lowerLip) - 0.012 * line);
    side += Math.sign(side) * (0.012 * look.cheekbone * cheekbone - 0.012 * hollow + 0.012 * cheeks);
    let color = mix(skin, LIPS, Math.min(1, (upperLip + lowerLip) * (female ? 0.85 : 0.45)));
    color = mix(color, DARK, Math.min(1, 0.75 * line + 0.7 * nostril + (female ? 0.14 : 0.2) * look.socket * socket + 0.16 * hollow));
    // Eyebrows, and the shadow of a beard.
    const hairs = bump(t, browUp + 0.004, (female ? 0.01 : 0.015) * look.eyebrow) * step(0.035, 0.06, u) * step(0.225, 0.17, u);
    color = mix(color, DARK, Math.min(1, hairs * 1.1) * face * 0.85);
    if (!female) color = mix(color, DARK, 0.2 * step(0.32, 0.2, t) * step(0.3, 0.7, 1 - 0.35 * a) * (1 - inMouth * bump(t, mouth, 0.04)));
    // The eyelids lie on the eyeball, and between them the eyeball is visible.
    const x = u - eye.side, y = t - eye.up - eye.tilt * x, away = Math.hypot(x, t - eye.up), lid = eye.radius + 0.007;
    if (face > 0.5 && away < lid) {
      const high = eye.open * (1 - (x / eye.wide) ** 2) * (y > 0 ? 1 : 0.75), inside = Math.abs(x) < eye.wide ? high - Math.abs(y) : -1;
      front = Math.max(front, EYE_MIDDLE + Math.sqrt(lid * lid - away * away));
      if (inside > 0) front = EYE_MIDDLE + Math.sqrt(Math.max(0, eye.radius ** 2 - away * away)) - 0.02;
      color = mix(color, DARK, (y > 0 ? 0.95 : 0.45) * bump(inside, 0, female ? 0.009 : 0.007));
    }
    return { at: [front, side, t], color, shine: 0.22 };
  }
  function faceShapes(type, look, skin) {
    const eye = eyeOf(type, look);
    return shapes((add) => {
      add(76, 88, (share, turn) => {
        // More points on the face than on the back of the head.
        const t = curve([[0, 0], [0.1, 0.1], [0.82, 0.68], [1, 1]], share);
        return onFace(type, look, skin, t, turn - 0.62 * Math.sin(turn));
      });
      for (const s of SIDES) {
        // The rings of the eyeball lie around the pupil. It looks ahead.
        add(20, 18, (t, angle) => {
          const from = t * 0.62 * Math.PI, r = eye.radius;
          const color = from < 0.17 ? [0.01, 0.01, 0.012] : from < 0.46 ? mix(eye.iris, DARK, from > 0.36 ? 0.6 : 0) : WHITE;
          return { at: [EYE_MIDDLE + Math.cos(from) * r, eye.side * s + Math.sin(from) * Math.cos(angle) * r, eye.up + Math.sin(from) * Math.sin(angle) * r], color, shine: 0.9 };
        });
        // An ear: a bent leaf with a thick edge and a hollow.
        add(14, 16, (t, angle) => {
          const up = 2 * t - 1, round = Math.sqrt(Math.max(0.0004, 1 - up * up)), wide = (0.05 + 0.014 * up) * round;
          const c = Math.cos(angle), out = Math.sin(angle), hollow = out > 0 ? bump(c, 0.15, 0.5) * bump(up, -0.05, 0.5) : 0;
          const f = -0.015 - 0.03 * up + c * wide, high = 0.42 + 0.1 * up;
          return { at: [f, s * (0.318 + 0.022 * out * round + 0.03 * (0.5 - 0.5 * c) * round + 0.008 * up - 0.02 * hollow), high], color: mix(skin, DARK, 0.3 * hollow), shine: 0.2 };
        });
      }
    });
  }
  function neck(m, skin) {
    const { size } = m, h = size.height, thick = m.female ? 0.024 : 0.034;
    m.surface(12, 20, (t, angle) => {
      const at = [0.004 * h, 0, size.neck - 0.035 * h], r = (t === 0 || t === 1 ? 0.002 : thick * (1 + 0.4 * Math.abs(Math.sin(angle)) * step(0.62, 0.1, t))) * h;
      // A strong neck is wider, but not deeper, so that it stays behind the chin.
      const p = [at[0] + Math.cos(angle) * r + 0.008 * h * t, Math.sin(angle) * r * 0.95 * size.build.neck, at[2] + 0.085 * h * t];
      return { at: t > 0.5 ? m.nod(p) : m.lean(p), color: skin, shine: 0.25 };
    });
  }
  function head(m, skin) {
    const { bodyType, face } = m.figure;
    placeOnHead(m, once(["face", bodyType, face, skin].join(), () => faceShapes(bodyType, FACES[face], skin)));
  }

  // ---- Hair ----
  // The same "random" value from -1 to 1 for the same number.
  const vary = (n) => {
    const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
    return 2 * (x - Math.floor(x)) - 1;
  };
  // A lock of hair: flat, thickest in the middle of its way, and pointed at its
  // end, or cut straight with blunt. path(t) gives a position, and loose(t) is as
  // in shapes.
  function lock(add, n, color, path, { width, thick = 0.4, rings = 12, wider = () => 1, loose = () => 0, blunt = false, tone = () => 0 }) {
    const shade = 0.3 + 0.16 * vary(n + 0.5);
    add(rings, 6, (t, angle) => {
      const at = path(t), along = unit(sub(path(Math.min(1, t + 0.02)), path(Math.max(0, t - 0.02))));
      const middle = [0, 0, Math.min(SKULL.middle, at[2])], out = sub(at, middle), away = unit(sub(out, along.map((v) => v * dot(out, along))));
      const across = cross(along, away), w = width * wider(t) * Math.max(0.03, Math.min(1, 0.5 + t * 3) * (blunt ? 1 - step(0.97, 1, t) : (1 - t ** 2.5) ** 0.8));
      const x = Math.cos(angle) * w, y = Math.sin(angle) * w * thick;
      // Darker at the root and in the gaps between the locks.
      const dark = shade + 0.25 * step(0.25, 0, t) + 0.22 * Math.abs(Math.cos(angle)) ** 3;
      return { at: at.map((v, i) => v + across[i] * x + away[i] * y), color: mix(color, [0, 0, 0], Math.max(0, Math.min(0.85, dark + tone(t)))), shine: 0.3, loose: loose(t, at[2]) };
    });
  }
  // The dark hair under the locks. edge(a) is how far down it goes, as an angle
  // from the top. a is the angle from the front.
  function underHair(add, color, thick, edge) {
    add(26, 48, (t, angle) => {
      const a = fromFront(angle), down = Math.max(0.001, t * (edge(a) + 0.12)), grow = thick * step(edge(a) + 0.06, edge(a) - 0.12, down) - 0.02 * step(edge(a), edge(a) + 0.1, down);
      const strand = Math.sin(angle * 37 + t * 9) * 0.5 + Math.sin(angle * 61) * 0.5;
      return { at: onSkull([Math.sin(down) * Math.cos(angle), Math.sin(down) * Math.sin(angle), Math.cos(down)], grow + 0.003 * strand), color: mix(color, [0, 0, 0], 0.62 - 0.12 * strand), shine: 0.12 };
    });
  }

  // Short at the sides, and longer hair on top that is combed to the back.
  function shortHair(color) {
    return shapes((add) => {
      underHair(add, color, 0.022, (a) => curve([[0, 0.86], [0.5, 0.84], [0.85, 0.98], [1.1, 1.35], [1.3, 1.95], [1.5, 1.75], [1.75, 1.8], [2, 2.25], [Math.PI, 2.45]], a));
      let n = 0;
      // From the front to the back. High angles are at the back of the head.
      [[0.66, 1.3, 17, 0.95], [1.05, 1.25, 17, 1], [1.5, 1.2, 17, 1.05], [1.95, 1.15, 17, 1.1]].forEach(([from, length, count, spread], row) => {
        for (let i = 0; i < count; i++) {
          n++;
          const place = (i + (row % 2) * 0.5) / (count - 1) * 2 - 1, side = place * spread + 0.05 * vary(n), start = from + 0.1 * vary(n + 20) + 0.12 * place * place, long = length * (1 + 0.18 * vary(n + 40));
          lock(add, n, color, (t) => {
            const turn = start + long * t, s = side * (1 + 0.12 * t) + 0.07 * vary(n + 60) * t;
            return onSkull([Math.cos(turn) * Math.cos(s), Math.sin(s), Math.sin(turn) * Math.cos(s)], 0.012 + (row === 0 ? 0.05 : 0.036) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) + 0.008 * vary(n + 80));
          }, { width: 0.04 + 0.01 * vary(n + 100), thick: 0.32 });
        }
      });
      // A few loose locks fall on the forehead.
      [[0.1, 0.34, 0.036], [0.24, 0.46, 0.034], [-0.16, 0.24, 0.026]].forEach(([side, end, width], i) =>
        lock(add, 200 + i, color, (t) => {
          const turn = 1.15 - (i === 1 ? 0.92 : 0.78) * t, s = side + (end - side) * t * t;
          return onSkull([Math.cos(turn) * Math.cos(s), Math.sin(s), Math.sin(turn) * Math.cos(s)], 0.03 + 0.045 * Math.sin(Math.PI * t) - 0.01 * t);
        }, { width }));
    });
  }

  // A lock that lies on the skull from the parting on, and then falls freely.
  // s: side. a: where it leaves the skull, as an angle from the front. start: where
  // it begins on the parting, from the forehead (0.7) to the back of the head (2.5).
  // end: [front, side] and low: the height of its end. free: the share of its way
  // on the skull. uneven: how much the ends differ. drop: how steeply it ends.
  function fallingLock(add, id, color, { s, a, start, end, low, parting = 0, free = 0.36, uneven = 1, drop = 0.7, curl = 0, turns = 2, phase = 0, plait = null }, options) {
    const root = [Math.cos(start), 0, Math.sin(start)], down = [Math.cos(a) * 0.93, Math.sin(a) * s, -0.36], lift = 0.034 + 0.012 * vary(id + 10);
    const corner = onSkull(down, lift + 0.01), before = onSkull(mix(root, down, 0.94), lift + 0.01), speed = sub(corner, before).map((v) => (v / 0.06) * ((1 - free) / free) * 0.55);
    const wave = 0.03 * vary(id + 30) * uneven, aim = [end[0] + 0.05 * vary(id + 50) * uneven, (end[1] + 0.05 * vary(id + 70) * uneven) * s, low + 0.14 * vary(id + 90) * uneven];
    lock(add, id, color, (t) => {
      if (t < free) {
        const x = t / free;
        return onSkull(mix([root[0], parting, root[2]], down, x), lift + 0.02 * Math.sin(Math.PI * x));
      }
      const x = (t - free) / (1 - free), x2 = x * x, x3 = x2 * x;
      const p = corner.map((v, i) => (2 * x3 - 3 * x2 + 1) * v + (x3 - 2 * x2 + x) * speed[i] * 0.5 + (3 * x2 - 2 * x3) * aim[i] + (x3 - x2) * (i === 2 ? -drop : 0));
      // Three locks with a different plait make one braid.
      if (plait !== null) {
        const turned = x * 9 * TURN + (plait * TURN) / 3, far = Math.hypot(p[0], p[1]) || 1, slip = 0.036 * Math.sin(turned), bend = 0.018 * Math.sin(2 * turned);
        return [p[0] + (p[0] * bend - p[1] * slip) / far, p[1] + (p[1] * bend + p[0] * slip) / far, p[2]];
      }
      // Waves go to the side, and a little out and in. Locks beside each other move together.
      const far = Math.hypot(p[0], p[1]) || 1, grown = curl * step(0, 0.35, x), turned = x * turns * TURN + phase + 0.25 * vary(id + 20), bend = 0.6 * grown * Math.sin(turned), slip = grown * Math.cos(turned) * s;
      return [p[0] + (p[0] / far) * bend - (p[1] / far) * slip, p[1] + (p[1] / far) * bend + (p[0] / far) * slip + wave * Math.sin(x * 7 + id) * x, p[2]];
    }, { rings: 22, thick: 0.5, wider: (t) => 0.62 + 0.38 * step(free, 0.75, t), tone: (t) => (curl ? -3 * curl * step(free, free + 0.25, t) * Math.sin(((t - free) / (1 - free)) * turns * TURN + phase) : 0), loose: (t) => step(free + 0.12, 0.8, t), ...options });
  }
  // A lock that lies on the skull between two directions.
  function lyingLock(add, id, color, from, to, options, lift = 0.036) {
    lock(add, id, color, (t) => onSkull(mix(from, to, t), 0.014 + lift * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)) + 0.006 * vary(id + 80)), { thick: 0.34, ...options });
  }
  // A direction from the middle of the skull: a from the front, and up.
  const direction = (a, up) => [Math.cos(a) * Math.cos(up), Math.sin(a) * Math.cos(up), Math.sin(up)];

  // Parted on one side. It covers the ears and falls over the shoulders and the back.
  function longHair(color) {
    return shapes((add) => {
      const PARTING = 0.07;
      underHair(add, color, 0.03, (a) => curve([[0, 0.8], [0.5, 0.86], [0.9, 1.15], [1.2, 1.75], [1.45, 2.3], [2, 2.45], [Math.PI, 2.5]], a));
      // The mass of hair on the back.
      add(24, 32, (t, angle) => {
        const strand = Math.sin(angle * 15 + t * 5) * 0.6 + Math.sin(angle * 27 - t * 7) * 0.4;
        const depth = curve([[0, 0.02], [0.1, 0.2], [0.4, 0.12], [0.8, 0.06], [1, 0.01]], t), width = curve([[0, 0.02], [0.1, 0.28], [0.4, 0.3], [0.75, 0.33], [1, 0.3]], t);
        return { at: [curve([[0, -0.12], [0.35, -0.22], [0.6, -0.4], [1, -0.47]], t) + Math.cos(angle) * (depth + 0.015 * strand), Math.sin(angle) * width, 0.6 - 1.55 * t], color: mix(color, [0, 0, 0], 0.5 - 0.14 * strand), shine: 0.12, loose: byHeight(t, 0.6 - 1.55 * t) };
      });
      let n = 0;
      const fall = (s, a, start, end, low, options) => fallingLock(add, ++n, color, { s, a, start, end, low, parting: PARTING }, { loose: byHeight, ...options });
      for (const s of SIDES) {
        // In front of the shoulders.
        [[0.98, 0.75], [1.07, 0.88], [1.16, 1.02], [1.25, 1.16], [1.34, 1.3], [1.42, 1.4]].forEach(([a, start], i) => fall(s, a, start, [0.48 - 0.025 * i, 0.2 + 0.04 * i], -1.12 + 0.05 * i, { width: 0.075 }));
        // Behind the shoulders.
        for (let i = 0; i < 11; i++) fall(s, 1.5 + i * 0.16, 1.35 + i * 0.1, [-0.62 + 0.01 * i, 0.44 - i * 0.042], -1.15 - 0.03 * i, { width: 0.08 });
        // A second row on the back starts lower and lies on the first one.
        for (let i = 0; i < 6; i++) fall(s, 2.05 + i * 0.2, 1.9 + i * 0.08, [-0.64, 0.33 - i * 0.06], -1.22 - 0.04 * i, { width: 0.085 });
      }
    });
  }
  // Parted in the middle, to the chin, and bent inwards at its ends.
  function bob(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, (a) => curve([[0, 0.76], [0.5, 0.84], [0.9, 1.15], [1.2, 1.75], [1.45, 2.3], [2, 2.5], [Math.PI, 2.55]], a));
      let n = 400;
      for (const s of SIDES)
        [[0.84, 19, 0, 0.066], [0.95, 14, 0.07, 0.07]].forEach(([from, count, inside, width]) => {
          for (let i = 0; i < count; i++) {
            const a = from + ((Math.PI - from) * i) / (count - 1), round = 0.4 - inside;
            const end = [Math.cos(a) * round * 0.95 + (a < 1.3 ? 0.07 : -0.03), Math.sin(a) * round];
            fallingLock(add, ++n, color, { s, a, start: 0.72 + (i / (count - 1)) * 1.7, end, low: 0.03 + 0.05 * step(1.2, 2.6, a) + inside * 0.6, parting: 0.02 * s, free: 0.5, uneven: 0.14, drop: 0.35 }, { width, blunt: true, loose: () => 0, rings: 18 });
          }
        });
    });
  }

  // A straight fringe, and straight hair that is cut just above the shoulders.
  function himeCut(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, (a) => curve([[0, 1.2], [0.6, 1.2], [0.95, 1.4], [1.2, 1.85], [1.45, 2.3], [2, 2.5], [Math.PI, 2.55]], a));
      let n = 500;
      for (const s of SIDES)
        [[0.92, 16, 0, 0.07], [1, 13, 0.07, 0.07]].forEach(([from, count, inside, width]) => {
          for (let i = 0; i < count; i++) {
            const a = from + ((Math.PI - from) * i) / (count - 1), round = 0.4 - inside;
            fallingLock(add, ++n, color, { s, a, start: 0.95 + (i / (count - 1)) * 1.45, end: [Math.cos(a) * round + (a < 1.4 ? 0.03 : -0.04), Math.sin(a) * round * 1.02], low: -0.33, free: 0.42, uneven: 0.12, drop: 0.7 }, { width, blunt: true, loose: (t) => 0.3 * step(0.6, 1, t) });
          }
        });
      for (let i = 0; i < 17; i++) {
        const place = (i / 16) * 2 - 1;
        lyingLock(add, ++n, color, direction(place * 0.5, 1.22), direction(place * 0.98, 0.055 + 0.012 * vary(n)), { width: 0.052, rings: 16, blunt: true, thick: 0.4 }, 0.04);
      }
    });
  }

  // ---- Parts of the longer female Hairstyles ----
  // Hair moves more, the lower it hangs. All parts of one Hairstyle must use the same rule,
  // or the lower parts come through.
  const byHeight = (t, z) => step(0.05, -0.9, z);
  // The mass of hair on the back, below the locks.
  function backMass(add, color, { low, wide = 0.33, curl = 0, turns = 2 }) {
    add(28, 32, (t, angle) => {
      const strand = Math.sin(angle * 15 + t * 5) * 0.6 + Math.sin(angle * 27 - t * 7) * 0.4, wave = curl * step(0.3, 0.6, t) * Math.sin(t * turns * TURN);
      const depth = curve([[0, 0.02], [0.1, 0.2], [0.4, 0.12], [0.8, 0.06], [1, 0.01]], t), width = curve([[0, 0.02], [0.1, 0.28], [0.4, 0.3], [0.75, wide], [1, wide * 0.85]], t);
      return { at: [curve([[0, -0.12], [0.35, -0.22], [0.6, -0.4], [1, -0.47]], t) - wave + Math.cos(angle) * (depth + 0.015 * strand), Math.sin(angle) * width, 0.6 - (0.6 - low) * t], color: mix(color, [0, 0, 0], 0.5 - 0.14 * strand), shine: 0.12, loose: byHeight(t, 0.6 - (0.6 - low) * t) };
    });
  }
  // A fringe that is cut straight above the eyes.
  function fringe(add, id, color, { low = 0.055, uneven = 0.012, count = 17, width = 0.052, wide = 0.98 } = {}) {
    for (let i = 0; i < count; i++) {
      const place = (i / (count - 1)) * 2 - 1, n = id + i;
      lyingLock(add, n, color, direction(place * 0.5, 1.22), direction(place * wide, low + uneven * vary(n) - 0.1 * place ** 4), { width, rings: 16, blunt: uneven < 0.03, thick: 0.4 }, 0.04);
    }
  }
  // Loose strands on the forehead, and one longer strand in front of each ear.
  function wisps(add, id, color) {
    [[0.1, 0.75, 0.05, 0.03], [0.22, 0.95, -0.05, 0.026], [-0.06, -0.6, 0.12, 0.03], [-0.2, -0.9, -0.02, 0.028], [0.02, 0.28, 0.2, 0.022], [-0.12, -0.3, 0.17, 0.02]].forEach(([from, to, low, width], i) =>
      lock(add, id + i, color, (t) => onSkull(direction(from + (to - from) * t * t, 1.02 + (low - 1.02) * t), 0.03 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.95))), { width, rings: 16 }));
    for (const s of SIDES)
      for (const [a, long, width] of [[1.04, 0.5, 0.03], [1.16, 0.34, 0.024]])
        lock(add, id + 10 + a * 10 + s, color, (t) => move(onSkull(direction((a - 0.35 * step(0.5, 0, t)) * s, 0.75 - 1.05 * Math.min(t, 0.62) / 0.62), 0.035 + 0.025 * Math.sin(Math.PI * t)), [0.05 * t * t, 0.03 * s * Math.sin(4.5 * t), -long * step(0.4, 1, t)]), { width, rings: 18, loose: (t) => 0.25 * step(0.6, 1, t) });
  }
  // A band around a bundle of hair, and the bundle. out is the way away from the head, and aim
  // is where the hair ends.
  function bundle(add, id, color, knot, out, { aim, up = 0.2, far = 0.42, wide = 1, count = 22, curl = 0, turns = 1.6, width = 0.06, loose = [0.35, 0.95] }) {
    const o = unit(out), beside = unit(cross([0, 0, 1], o)), high = cross(o, beside);
    add(8, 14, (t, angle) => {
      const R = 0.075 * Math.sqrt(Math.max(0.01, 1 - (2 * t - 1) ** 4)), at = add3(knot, o, 0.07 * (t - 0.4));
      return { at: add3(add3(at, beside, Math.cos(angle) * R), high, Math.sin(angle) * R), color: DARK, shine: 0.15 };
    });
    for (let i = 0; i < count; i++) {
      const turn = i * 2.4, R = Math.sqrt(i / count), x = Math.cos(turn) * R, y = Math.sin(turn) * R, n = id + i, spread = (p, k) => add3(add3(p, beside, y * k * wide), o, x * k * 0.6);
      const one = spread(add3(knot, o, 0.03), 0.045), two = spread(move(add3(knot, o, far), [0, 0, up]), 0.13), three = spread([aim[0] * 0.75 + knot[0] * 0.25, aim[1] * 0.75 + knot[1] * 0.25, aim[2] * 0.55 + knot[2] * 0.45], 0.22), end = move(spread(aim, 0.13), [0, 0, 0.14 * vary(n) - 0.1 * (1 - R)]);
      lock(add, n, color, (t) => {
        const k = 1 - t, bend = curl * step(0.25, 0.6, t) * Math.sin(t * turns * TURN);
        const p = one.map((v, j) => k ** 3 * v + 3 * k * k * t * two[j] + 3 * k * t * t * three[j] + t ** 3 * end[j]);
        return add3(add3(p, o, bend), beside, bend * 0.4);
      }, { width, thick: 0.55, rings: 22, loose: (t) => step(loose[0], loose[1], t) });
    }
  }
  const add3 = (p, way, k) => p.map((v, i) => v + way[i] * k);
  // Hair that is combed over the skull to a tie, from the hairline between two angles.
  function combed(add, id, color, tie, { from = 0, to = Math.PI, count = 20, edge, lift = 0.022, width = 0.055, sides = SIDES }) {
    for (const s of sides)
      for (let i = 0; i < count; i++) {
        const a = from + ((i + 0.5) * (to - from)) / count, n = id + i + (s > 0 ? 40 : 0);
        lyingLock(add, n, color, direction(a * s, edge(a) + 0.04 * vary(n)), move(tie, [0, 0.08 * Math.sin(a) * s, 0.05 * Math.cos(a)]), { width, rings: 14, blunt: true }, lift);
      }
  }
  const HAIRLINE = (a) => curve([[0, 0.74], [0.5, 0.7], [0.85, 0.5], [1.2, 0.18], [1.6, -0.1], [2.1, -0.55], [Math.PI, -0.72]], a);
  const TIED = (a) => curve([[0, 0.8], [0.5, 0.82], [0.85, 1], [1.15, 1.4], [1.35, 1.7], [1.6, 1.72], [2, 2.2], [Math.PI, 2.35]], a);
  const LOOSE = (a) => curve([[0, 0.8], [0.5, 0.86], [0.9, 1.15], [1.2, 1.75], [1.45, 2.3], [2, 2.45], [Math.PI, 2.5]], a), FRINGED = (a) => curve([[0, 1.2], [0.6, 1.2], [0.95, 1.4], [1.2, 1.85], [1.45, 2.3], [2, 2.5], [Math.PI, 2.55]], a);
  // Long hair on both sides and on the back. front and low say how far down it hangs in front of
  // the shoulders and behind them. first is where the front hair starts, as an angle.
  function flowing(add, id, color, { parting = 0, front = -1.1, low = -1.2, first = 0.98, start = 0.75, curl = 0, turns = 2, width = 0.08, full = 0, uneven = 1, frontWidth = 0.075, sides = { 1: 1, "-1": 1 } }) {
    let n = id;
    for (const s of SIDES) {
      const fall = (a, from, end, down, wide, phase) => fallingLock(add, ++n, color, { s, a, start: from, end, low: down, parting, curl, turns, phase, uneven }, { width: wide, rings: curl ? 34 : 22, loose: byHeight });
      for (let i = 0; i < 6; i++) fall(first + 0.088 * i, start + 0.13 * i, [0.55 - 0.03 * i, 0.2 + full + 0.04 * i], (front + 0.05 * i) * sides[s] , frontWidth, 0.1 * i);
      for (let i = 0; i < 11; i++) fall(1.5 + i * 0.16, 1.35 + i * 0.1, [-0.62 + 0.01 * i, (0.44 - i * 0.042) * (1 + full)], low - 0.03 * i, width, 0.6 + 0.08 * i);
      for (let i = 0; i < 6; i++) fall(2.05 + i * 0.2, 1.9 + i * 0.08, [-0.64, (0.33 - i * 0.06) * (1 + full)], low - 0.07 - 0.04 * i, width + 0.005, 1.2 + 0.08 * i);
    }
  }

  // ---- More female Hairstyles ----
  // Tied behind both ears, with a parting in the middle and loose strands.
  function twinTails(color) {
    return shapes((add) => {
      underHair(add, color, 0.02, TIED);
      for (const s of SIDES) {
        const tie = direction(1.95 * s, 0.3), knot = onSkull(tie, 0.05);
        // From the hairline, and from the parting that goes over the whole head.
        for (let i = 0; i < 17; i++) {
          const a = ((i + 0.5) * Math.PI) / 17, n = 2000 + i + (s > 0 ? 40 : 0), up = HAIRLINE(a);
          lyingLock(add, n, color, direction(a * s, up + 0.03 * vary(n)), move(tie, [0.06 * Math.cos(a), 0, -0.05 + 0.02 * vary(n)]), { width: 0.055, rings: 14, blunt: true }, 0.022);
          const over = 0.8 + (i / 16) * 2.5;
          lyingLock(add, n + 100, color, [Math.cos(over), 0.012 * s, Math.sin(over)], move(tie, [-0.05 * Math.cos(over), 0, 0.06]), { width: 0.055, rings: 14, blunt: true }, 0.03);
        }
        bundle(add, 2200 + (s > 0 ? 40 : 0), color, knot, [-0.35, s, 0.25], { aim: [-0.3, 0.72 * s, -1.02], up: 0.1, far: 0.3, count: 20, curl: 0.03 });
      }
      wisps(add, 2300, color);
    });
  }
  // Tied high at the back of the head.
  function highPonytail(color) {
    return shapes((add) => {
      underHair(add, color, 0.02, TIED);
      const tie = direction(Math.PI, 0.72);
      combed(add, 2400, color, tie, { edge: HAIRLINE });
      bundle(add, 2500, color, onSkull(tie, 0.045), [-1, 0, 0.75], { aim: [-0.52, 0, -1.02], up: 0.12, far: 0.34, curl: 0.03, count: 24 });
      wisps(add, 2600, color);
    });
  }
  // Tied loosely at the neck.
  function lowPonytail(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, LOOSE);
      const tie = direction(Math.PI, -0.5);
      // From a parting at the side over the ears to the neck.
      for (const s of SIDES)
        for (let i = 0; i < 19; i++) {
          const n = 2700 + i + (s > 0 ? 40 : 0), over = 0.78 + (i / 18) * 2.75, bow = 0.5 * (1 - i / 18);
          const from = [Math.cos(over), 0.08, Math.sin(over)], to = move(tie, [0, 0.1 * s * (1 - i / 18), 0.03 * vary(n)]), by = direction((1.25 + 0.5 * (i / 18)) * s, 0.12 + 0.5 * (i / 18));
          lock(add, n, color, (t) => onSkull([0, 1, 2].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * by[k] * (1.1 + bow) + t * t * to[k]), 0.03 + 0.03 * Math.sin(Math.PI * t)), { width: 0.062, thick: 0.4, rings: 20, blunt: true });
        }
      combed(add, 2760, color, tie, { from: 1.9, count: 9, edge: HAIRLINE, lift: 0.04 });
      bundle(add, 2800, color, onSkull(tie, 0.05), [-1, 0, -0.35], { aim: [-0.5, 0, -1.3], up: -0.12, far: 0.1, curl: 0.025, count: 22, width: 0.062 });
      wisps(add, 2900, color);
    });
  }
  // Parted in the middle, with wide, soft waves.
  function softWaves(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, LOOSE);
      backMass(add, color, { low: -1.0, wide: 0.4, curl: 0.04, turns: 2.2 });
      flowing(add, 3000, color, { front: -1.0, low: -1.08, curl: 0.075, turns: 1.6, full: 0.12, uneven: 0.6 });
    });
  }
  // The upper hair is tied at the back, and the rest hangs down.
  function halfUp(color) {
    return shapes((add) => {
      underHair(add, color, 0.026, LOOSE);
      backMass(add, color, { low: -1.05, wide: 0.34 });
      const tie = direction(Math.PI, 0.22);
      for (const s of SIDES) {
        let n = 3200 + (s > 0 ? 60 : 0);
        const fall = (a, from, end, down, wide) => fallingLock(add, ++n, color, { s, a, start: from, end, low: down, curl: 0.03, turns: 1.6, phase: a, uneven: 0.7 }, { width: wide, rings: 28, loose: byHeight });
        for (let i = 0; i < 12; i++) fall(1.45 + i * 0.15, 1.6 + i * 0.08, [-0.6, 0.44 - i * 0.038], -1.12 - 0.03 * i, 0.08);
        // Two locks in front of each shoulder.
        fall(1.12, 1.25, [0.47, 0.26], -0.72, 0.055);
        fall(1.24, 1.35, [0.44, 0.31], -0.6, 0.05);
      }
      combed(add, 3400, color, tie, { from: 0, to: 1.5, count: 16, edge: (a) => HAIRLINE(a) + 0.02, lift: 0.045, width: 0.075 });
      bundle(add, 3500, color, onSkull(tie, 0.07), [-1, 0, 0.1], { aim: [-0.6, 0, -0.8], up: 0.0, far: 0.07, count: 14, curl: 0.025, width: 0.055 });
    });
  }
  // A straight fringe, and long hair with soft waves.
  function fringeWaves(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, FRINGED);
      backMass(add, color, { low: -1.3, wide: 0.38, curl: 0.03, turns: 2.4 });
      flowing(add, 3600, color, { front: -1.12, low: -1.32, first: 1.0, start: 0.95, curl: 0.055, turns: 2.6, full: 0.06, uneven: 0.5 });
      fringe(add, 3800, color);
    });
  }
  // Parted in the middle, in many layers whose ends turn away from the face.
  function featherCut(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, (a) => LOOSE(a) + 0.14 * step(0.4, 0.9, a) * step(1.5, 1.1, a));
      backMass(add, color, { low: -0.95, wide: 0.32 });
      let n = 3900;
      for (const s of SIDES) {
        const fall = (a, from, end, down, wide, drop) => fallingLock(add, ++n, color, { s, a, start: from, end, low: down, drop, uneven: 0.7 }, { width: wide, loose: byHeight });
        for (let i = 0; i < 11; i++) fall(1.35 + i * 0.17, 1.2 + i * 0.12, [-0.64, 0.46 - i * 0.042], -1.1 - 0.025 * i, 0.075, 0.6);
        // Every layer is shorter than the one below it, and its ends go out and up.
        for (const [down, out, first, count] of [[-0.72, 0.62, 1.0, 9], [-0.32, 0.64, 1.02, 10], [0.06, 0.58, 1.0, 10]])
          for (let i = 0; i < count; i++) {
            const a = first + (i * (Math.PI - first - 0.05)) / (count - 1);
            fall(a, 0.75 + (i / (count - 1)) * 1.55, [Math.cos(a) * out * (a > 1.6 ? 1.05 : 0.5) + 0.02, Math.sin(a) * out], down + 0.05 * Math.cos(a), i < 2 ? 0.085 : 0.07, -0.35);
          }
      }
    });
  }
  // A fringe, short and wild layers on the crown, and thin long hair at the neck.
  function wolfCut(color) {
    return shapes((add) => {
      underHair(add, color, 0.034, FRINGED);
      let n = 4100;
      for (const s of SIDES) {
        const fall = (a, from, end, down, wide, drop, uneven) => fallingLock(add, ++n, color, { s, a, start: from, end, low: down, drop, uneven }, { width: wide, loose: byHeight });
        // The long, thin hair: from behind the ears.
        for (let i = 0; i < 10; i++) fall(1.6 + i * 0.16, 1.5 + i * 0.09, [-0.5, 0.36 - i * 0.034], -0.72 - 0.02 * i, 0.055, 0.6, 1.3);
        for (let i = 0; i < 3; i++) fall(1.2 + i * 0.1, 1.0 + i * 0.15, [0.28 - 0.1 * i, 0.4 + 0.02 * i], -0.42, 0.04, 0.5, 1);
        // The short layers stand out.
        for (const [down, out, count, first] of [[0.02, 0.52, 13, 1.04], [0.26, 0.54, 12, 1.1]])
          for (let i = 0; i < count; i++) {
            const a = first + (i * (Math.PI - first)) / (count - 1);
            fall(a, 0.95 + (i / (count - 1)) * 1.4, [Math.cos(a) * out, Math.sin(a) * out * 0.95], down, 0.066, -0.12, 0.9);
          }
      }
      fringe(add, 4300, color, { uneven: 0.09, low: 0.05, width: 0.045, count: 19 });
    });
  }
  // Parted on one side. Most of the hair falls to the other side, in large waves.
  function sidePartWaves(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, LOOSE);
      backMass(add, color, { low: -0.85, wide: 0.4, curl: 0.05, turns: 1.8 });
      flowing(add, 4400, color, { parting: 0.27, front: -0.85, low: -0.92, curl: 0.11, turns: 1.3, full: 0.14, uneven: 0.6, width: 0.085, sides: { 1: 0.8, "-1": 1.1 } });
      // The large wave from the parting over the forehead.
      for (let i = 0; i < 7; i++) {
        const n = 4600 + i, from = direction(0.55 - 0.03 * i, 0.95 + 0.07 * i), to = direction(-1.0 - 0.06 * i, -0.02 + 0.07 * i);
        lock(add, n, color, (t) => {
          const arch = Math.sin(Math.PI * t);
          return onSkull(move(mix(from, to, t), [0.05 * arch, 0, 0.2 * arch]), 0.04 + 0.07 * arch);
        }, { width: 0.07, rings: 20, thick: 0.4 });
      }
    });
  }

  // ---- More male Hairstyles ----
  // Combed back over the whole head, with a short tail that turns up, and loose strands in front.
  function samuraiTail(color) {
    return shapes((add) => {
      underHair(add, color, 0.02, TIED);
      const tie = direction(Math.PI, 0.7);
      combed(add, 5000, color, tie, { edge: HAIRLINE, count: 22 });
      bundle(add, 5100, color, onSkull(tie, 0.045), [-1, 0, 0.7], { aim: [-0.88, 0, 1.12], up: 0.06, far: 0.2, wide: 1, count: 30, width: 0.085, loose: [0.6, 2.2] });
      wisps(add, 5200, color);
    });
  }
  // To the shoulders, a little wavy, and untidy.
  function rangerHair(color) {
    return shapes((add) => {
      underHair(add, color, 0.032, LOOSE);
      let n = 5300;
      for (const s of SIDES) {
        for (const [from, count, inside, low] of [[1.0, 14, 0, -0.42], [1.15, 12, 0.07, -0.3], [1.3, 9, -0.05, -0.12]])
          for (let i = 0; i < count; i++) {
            const a = from + ((Math.PI - from) * i) / (count - 1), round = 0.45 - inside;
            fallingLock(add, ++n, color, { s, a, start: 0.76 + (i / (count - 1)) * 1.6, end: [Math.cos(a) * round + (a < 1.5 ? 0.06 : -0.08), Math.sin(a) * round], low: low + 0.2 * step(1.7, 1.2, a) - 0.1 * step(1.4, 2.6, a), parting: 0.07, free: 0.42, uneven: 1.5, drop: 0.35, curl: 0.045, turns: 1.4, phase: 0.5 * vary(n + 3) }, { width: 0.07, rings: 26, loose: byHeight });
          }
      }
      // Some locks fall over the temples and the forehead.
      for (const [from, to, low, width] of [[0.16, 0.85, 0.02, 0.034], [0.06, 0.62, 0.22, 0.026], [-0.04, -0.72, 0.12, 0.032], [-0.1, -0.95, -0.08, 0.034]])
        lock(add, ++n, color, (t) => onSkull(direction(from + (to - from) * t ** 1.6 + 0.05 * Math.sin(5 * t), 1.05 + (low - 1.05) * t), 0.035 + 0.055 * Math.sin(Math.PI * t)), { width, rings: 18 });
    });
  }
  // Long, straight and smooth, with the front hair tied back and a thin braid at each side.
  function elvenHair(color) {
    return shapes((add) => {
      underHair(add, color, 0.024, LOOSE);
      backMass(add, color, { low: -1.15, wide: 0.33 });
      const tie = direction(Math.PI, 0.3);
      for (const s of SIDES) {
        let n = 5600 + (s > 0 ? 60 : 0);
        for (let i = 0; i < 14; i++) fallingLock(add, ++n, color, { s, a: 1.5 + i * 0.125, start: 1.6 + i * 0.07, end: [-0.6, 0.42 - i * 0.031], low: -1.2 - 0.02 * i, uneven: 0.35 }, { width: 0.075, loose: byHeight });
        // The braid starts at the temple, and hangs in front of the shoulder.
        for (const plait of [0, 1, 2]) fallingLock(add, ++n, color, { s, a: 1.2, start: 1.15, end: [0.5, 0.33], low: -0.76, free: 0.3, uneven: 0, plait }, { width: 0.04, thick: 0.8, rings: 70, loose: byHeight });
      }
      combed(add, 5800, color, tie, { from: 0, to: 1.45, count: 16, edge: (a) => HAIRLINE(a) + 0.02, lift: 0.036, width: 0.07 });
      bundle(add, 5900, color, onSkull(tie, 0.06), [-1, 0, 0.05], { aim: [-0.6, 0, -0.7], up: 0, far: 0.06, count: 10, width: 0.045 });
    });
  }

  // Short and layered, swept from a parting at the side over the forehead.
  function pixieCut(color) {
    return shapes((add) => {
      underHair(add, color, 0.026, (a) => curve([[0, 0.8], [0.5, 0.86], [0.85, 1.1], [1.1, 1.6], [1.3, 1.95], [1.55, 1.75], [2, 2.25], [Math.PI, 2.5]], a));
      let n = 600;
      const PARTING = -0.13;
      // From the parting down both sides. The first locks are the front ones.
      for (const s of SIDES)
        [[1, 0.052, 0.045], [0.62, 0.05, 0.07]].forEach(([share, width, lift], row) => {
          for (let i = 0; i < 15; i++) {
            const id = ++n, back = (i + row * 0.5) / 15, start = 0.98 + 1.35 * back, a = 0.88 + 2.2 * back;
            const low = curve([[0.88, 0.02], [1.15, -0.12], [1.5, -0.12], [2.1, -0.62], [Math.PI, -0.85]], a) + 0.09 * vary(id);
            const from = [Math.cos(start), PARTING, Math.sin(start)], to = direction((a + 0.12 * vary(id + 7)) * s, low);
            lyingLock(add, id, color, from, mix(from, to, share + 0.1 * vary(id + 9)), { width: width + 0.008 * vary(id + 5), rings: 16 }, lift);
          }
        });
      // The fringe goes from the parting across the forehead to the other side.
      for (let i = 0; i < 8; i++) {
        const id = ++n, x = i / 7, from = direction(-0.36 + 0.2 * x, 1.02 + 0.16 * x), end = direction(0.3 + 0.85 * x, 0.32 - 0.34 * x + 0.08 * vary(id));
        lock(add, id, color, (t) => {
          const arch = Math.sin(Math.PI * t);
          return onSkull(move(mix(from, end, t), [0, 0.1 * arch, 0.14 * arch]), 0.03 + 0.055 * arch + 0.006 * vary(id + 3));
        }, { width: 0.062 - 0.014 * (1 - x), rings: 18, thick: 0.34 });
      }
    });
  }

  // To the jaw, pushed back from the forehead, and untidy.
  function mediumHair(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, (a) => curve([[0, 0.8], [0.5, 0.82], [0.9, 1.1], [1.2, 1.7], [1.45, 2.2], [2, 2.45], [Math.PI, 2.5]], a));
      let n = 700;
      for (const s of SIDES)
        [[1.02, 13, 0], [1.2, 11, 0.06]].forEach(([from, count, inside]) => {
          for (let i = 0; i < count; i++) {
            const a = from + ((Math.PI - from) * i) / (count - 1), round = 0.42 - inside;
            fallingLock(add, ++n, color, { s, a, start: 0.74 + (i / (count - 1)) * 1.6, end: [Math.cos(a) * round - 0.05, Math.sin(a) * round], low: 0.1 - 0.16 * step(1.2, 2.4, a), parting: 0.1, free: 0.46, uneven: 0.9, drop: 0.4 }, { width: 0.068, loose: () => 0, rings: 18 });
          }
        });
      // Two locks fall on the forehead.
      lock(add, ++n, color, (t) => onSkull(direction(0.18 + 0.5 * t * t, 1.05 - 0.95 * t), 0.035 + 0.05 * Math.sin(Math.PI * t)), { width: 0.032 });
      lock(add, ++n, color, (t) => onSkull(direction(-0.1 - 0.62 * t * t, 1.05 - 0.88 * t), 0.035 + 0.045 * Math.sin(Math.PI * t)), { width: 0.028 });
    });
  }

  // Long, heavy and uneven, combed back behind the shoulders.
  function wildHair(color) {
    return shapes((add) => {
      underHair(add, color, 0.03, (a) => curve([[0, 0.8], [0.5, 0.82], [0.9, 1.05], [1.2, 1.6], [1.45, 2.2], [2, 2.45], [Math.PI, 2.5]], a));
      // The mass of hair on the back.
      add(20, 28, (t, angle) => {
        const strand = Math.sin(angle * 13 + t * 5) * 0.6 + Math.sin(angle * 23 - t * 7) * 0.4;
        const depth = curve([[0, 0.02], [0.12, 0.2], [0.45, 0.13], [0.8, 0.07], [1, 0.01]], t), width = curve([[0, 0.02], [0.12, 0.28], [0.5, 0.36], [1, 0.3]], t);
        return { at: [curve([[0, -0.12], [0.35, -0.24], [0.6, -0.44], [1, -0.6]], t) + Math.cos(angle) * (depth + 0.02 * strand), Math.sin(angle) * width, 0.6 - 1.4 * t], color: mix(color, [0, 0, 0], 0.55 - 0.14 * strand), shine: 0.12, loose: byHeight(t, 0.6 - 1.4 * t) };
      });
      let n = 800;
      for (const s of SIDES) {
        for (let i = 0; i < 13; i++) {
          const a = 1.08 + i * 0.165, back = step(1.1, 1.9, a);
          fallingLock(add, ++n, color, { s, a, start: 0.76 + i * 0.13, end: [-0.42 - 0.3 * back, 0.5 - 0.035 * i], low: -0.72 - 0.35 * back, parting: 0.05, uneven: 1.7 }, { width: 0.078, loose: byHeight });
        }
        for (let i = 0; i < 6; i++) fallingLock(add, ++n, color, { s, a: 2 + i * 0.2, start: 1.9 + i * 0.08, end: [-0.78, 0.38 - i * 0.065], low: -1.02, parting: 0.05, uneven: 1.8 }, { width: 0.085, loose: byHeight });
        // One lock in front of each shoulder.
        fallingLock(add, ++n, color, { s, a: 1.02, start: 0.78, end: [0.4, 0.4], low: -0.45, uneven: 1 }, { width: 0.05, loose: byHeight });
      }
    });
  }

  const hair = (name, make) => (m, tint) => placeOnHead(m, once([name, tint].join(), () => make(rgb(tint))));
  // A picture with only a part of the hair. stays(shape) says for every lock whether a height on the head stays, or it is
  // null when the whole lock is left out. The rings that are left out are drawn together into the closest one that stays.
  const partOf = (name, part, make, stays) => (m, tint) => placeOnHead(m, once([name, tint, part].join(), () => make(rgb(tint)).flatMap((shape) => {
    const { rings, sides, points } = shape, all = (axis, i) => points.slice(i * sides, (i + 1) * sides).reduce((sum, p) => sum + p.at[axis], 0) / sides, middles = Array.from({ length: rings + 1 }, (_, i) => [0, 1, 2].map((axis) => all(axis, i))), keep = stays(middles);
    const kept = keep ? middles.flatMap(([, , z], i) => (keep(z) ? [i] : [])) : [];
    if (!kept.length) return [];
    const near = middles.map((_, i) => kept.reduce((best, k) => (Math.abs(k - i) < Math.abs(best - i) ? k : best)));
    return [{ ...shape, points: points.map((_, n) => points[near[Math.floor(n / sides)] * sides + (n % sides)]) }];
  })));
  const frontOf = (middles) => middles.reduce((sum, p) => sum + p[0], 0) / middles.length;
  // "low": without the upper part of the tied hair, which would go through a helmet. The hair beside the face is whole.
  const lowerPart = (middles) => (frontOf(middles) > 0.1 ? () => true : (z) => z < 0.3);
  // "face": only the hair on the head and beside the face, as it is seen in a hood.
  const facePart = (middles) => (frontOf(middles) < -0.2 || middles.some(([f, r, z]) => Math.abs(r) > 0.6 || (f < -0.45 && z < 0.4)) ? null : (z) => z > 0.02);

  // ---- Beards ----
  // They lie on the skin of the face, so every Face has its own shape of them.
  // cover(t, a) is how much of the skin is covered: t up from the chin, a from the front.
  const JAW_LINE = (t, a, high, soft = 0.025) => step(high + soft, high - soft, t) * step(1.68, 1.5, a);
  // From below the lip over the cheeks to the hair at the ears.
  const CHEEKS = [[0, 0.135], [0.3, 0.14], [0.5, 0.21], [0.75, 0.25], [1, 0.3], [1.25, 0.42], [1.45, 0.56]];
  const WHISKERS = [[0, 0.1], [0.35, 0.09], [0.7, 0.12], [1, 0.2], [1.2, 0.34], [1.36, 0.56]];
  const moustache = (t, a) => bump(t, 0.25 - 0.09 * a * a, 0.022) * step(0.62, 0.42, a);

  // The short hair on the skin. It is a second skin with the colour of the hair.
  function beardSkin(add, face, color, cover, { thick, dark }) {
    add(44, 88, (share, turn) => {
      const t = 0.6 * share, angle = turn - 0.62 * Math.sin(turn), a = fromFront(angle), covered = cover(t, a), p = face(t, angle);
      const strand = 0.5 * Math.sin(angle * 83 + t * 31) + 0.5 * Math.sin(angle * 47 - t * 90);
      const grow = covered < 0.02 ? -0.02 : 0.003 + thick * covered * (1 + 0.15 * strand);
      return { at: grown(p.at, grow), color: mix(p.color, mix(color, [0, 0, 0], dark - 0.1 * strand), Math.min(1, covered)), shine: 0.15 };
    });
  }
  // Moves a point on the face outwards, and at the chin also down.
  function grown(at, grow) {
    const out = unit([at[0] - curve(JAW.shift, at[2]) + 0.001, at[1], -0.35 * step(0.14, 0, at[2])]);
    return at.map((v, i) => v + out[i] * grow);
  }
  // Locks that grow from the cheeks and the jaw and hang down. rows: [share of the
  // height of the beard, number of locks]. end(a) is the position of their ends.
  function beardLocks(add, face, color, n, rows, edge, end, width) {
    rows.forEach(([share, count], row) => {
      for (let i = 0; i < count; i++) {
        const id = ++n, place = ((i + 0.5 * (row % 2)) / (count - 1)) * 2 - 1, angle = place * 1.42, a = Math.abs(angle);
        if (a > 1.45) continue;
        const root = grown(face(Math.max(0.015, curve(edge, a) * share), angle).at, 0.008), to = end(angle, share).map((v) => v + 0.018 * vary(id)), over = grown(mix(root, to, 0.4), 0.035);
        lock(add, id, color, (t) => root.map((v, k) => (1 - t) ** 2 * v + 2 * (1 - t) * t * over[k] + t * t * to[k]), { width: width * (1 + 0.2 * vary(id + 3)), thick: 0.45, rings: 9 });
      }
    });
  }

  function stubble(add, face, color) {
    beardSkin(add, face, color, (t, a) => {
      const grain = 0.8 + 0.2 * Math.sin(a * 190) * Math.sin(t * 230);
      return 0.55 * grain * Math.max(JAW_LINE(t, a, curve(CHEEKS, a) - 0.02, 0.06), 0.9 * moustache(t, a));
    }, { thick: 0.001, dark: 0.45 });
  }
  function sideWhiskers(add, face, color) {
    beardSkin(add, face, color, (t, a) => JAW_LINE(t, a, curve(WHISKERS, a)), { thick: 0.022, dark: 0.5 });
    beardLocks(add, face, color, 900, [[0.97, 46], [0.8, 44], [0.62, 42], [0.44, 40], [0.26, 36], [0.1, 30]], WHISKERS, (angle, share) => {
      const a = Math.abs(angle), p = grown(face(Math.max(0, curve(WHISKERS, a) * share - 0.13), angle * 0.94).at, 0.026);
      return [p[0], p[1], p[2] - 0.05 * step(0.5, 0.1, share)];
    }, 0.017);
  }
  function fullBeard(add, face, color) {
    beardSkin(add, face, color, (t, a) => Math.max(JAW_LINE(t, a, curve(CHEEKS, a)), moustache(t, a)), { thick: 0.03, dark: 0.5 });
    beardLocks(add, face, color, 1000, [[0.95, 27], [0.72, 25], [0.48, 23], [0.25, 19], [0.06, 15]], CHEEKS, (angle, share) => {
      const a = Math.abs(angle), low = -0.25 + 0.2 * (a / 1.4) ** 2 + 0.2 * Math.max(0, share - 0.4);
      return [0.1 + 0.27 * Math.cos(angle) + 0.03 * share, 0.225 * Math.sin(angle), low];
    }, 0.036);
    // The moustache hangs over the corners of the mouth.
    for (const s of SIDES)
      for (let i = 0; i < 7; i++) {
        const id = 1100 + i + (s > 0 ? 20 : 0), x = i / 6;
        const root = grown(face(0.262 - 0.012 * x, s * (0.03 + 0.2 * x)).at, 0.012), to = grown(face(0.215 - 0.075 * (1 - x) - 0.02 * x, s * (0.5 + 0.12 * x)).at, 0.03), over = grown(face(0.248, s * (0.3 + 0.12 * x)).at, 0.05);
        lock(add, id, color, (t) => root.map((v, k) => (1 - t) ** 2 * v + 2 * (1 - t) * t * over[k] + t * t * to[k]), { width: 0.024, thick: 0.5, rings: 10 });
      }
  }
  const beard = (name, make) => (m, tint) => {
    const { bodyType, face, layers } = m.figure, skin = layers.find((l) => l.art === "body").tint;
    placeOnHead(m, once([name, bodyType, face, skin, tint].join(), () => shapes((add) => make(add, (t, angle) => onFace(bodyType, FACES[face], rgb(skin), t, (angle + 2 * Math.PI) % (2 * Math.PI)), rgb(tint)))));
  };

  // No clothes lie on these surfaces. See real-painter.js.
  const bare = (m, from) => m.surfaces.slice(from).forEach((surface) => (surface.bare = true));
  // The body, the underwear and the head are separate pictures in the sheets.
  const PARTS = {
    body(m, tint) {
      const skin = rgb(tint);
      trunk(m, skin);
      limbs(m, skin);
      const from = m.surfaces.length;
      neck(m, skin);
      bare(m, from);
    },
    underwear(m, tint) {
      (m.female ? femaleUnderwear : maleUnderwear)(m, tint);
    },
    head(m, tint) {
      const from = m.surfaces.length;
      head(m, rgb(tint));
      bare(m, from);
    },
  };
  const ART = {
    body(m, tint) {
      PARTS.body(m, tint);
      PARTS.head(m, tint);
    },
    underwear: PARTS.underwear,
    "short-hair": hair("short-hair", shortHair),
    "short-hair-face": partOf("short-hair", "face", shortHair, facePart),
    "medium-hair": hair("medium-hair", mediumHair),
    "medium-hair-face": partOf("medium-hair", "face", mediumHair, facePart),
    "wild-hair": hair("wild-hair", wildHair),
    "wild-hair-face": partOf("wild-hair", "face", wildHair, facePart),
    "long-hair": hair("long-hair", longHair),
    "long-hair-face": partOf("long-hair", "face", longHair, facePart),
    "samurai-tail": hair("samurai-tail", samuraiTail),
    "samurai-tail-face": partOf("samurai-tail", "face", samuraiTail, facePart),
    ranger: hair("ranger", rangerHair),
    "ranger-face": partOf("ranger", "face", rangerHair, facePart),
    elven: hair("elven", elvenHair),
    "elven-face": partOf("elven", "face", elvenHair, facePart),
    "twin-tails": hair("twin-tails", twinTails),
    "twin-tails-face": partOf("twin-tails", "face", twinTails, facePart),
    "twin-tails-low": partOf("twin-tails", "low", twinTails, lowerPart),
    "high-ponytail": hair("high-ponytail", highPonytail),
    "high-ponytail-face": partOf("high-ponytail", "face", highPonytail, facePart),
    "high-ponytail-low": partOf("high-ponytail", "low", highPonytail, lowerPart),
    "low-ponytail": hair("low-ponytail", lowPonytail),
    "low-ponytail-face": partOf("low-ponytail", "face", lowPonytail, facePart),
    "soft-waves": hair("soft-waves", softWaves),
    "soft-waves-face": partOf("soft-waves", "face", softWaves, facePart),
    "half-up": hair("half-up", halfUp),
    "half-up-face": partOf("half-up", "face", halfUp, facePart),
    "fringe-waves": hair("fringe-waves", fringeWaves),
    "fringe-waves-face": partOf("fringe-waves", "face", fringeWaves, facePart),
    "feather-cut": hair("feather-cut", featherCut),
    "feather-cut-face": partOf("feather-cut", "face", featherCut, facePart),
    "wolf-cut": hair("wolf-cut", wolfCut),
    "wolf-cut-face": partOf("wolf-cut", "face", wolfCut, facePart),
    "side-part-waves": hair("side-part-waves", sidePartWaves),
    "side-part-waves-face": partOf("side-part-waves", "face", sidePartWaves, facePart),
    bob: hair("bob", bob),
    "bob-face": partOf("bob", "face", bob, facePart),
    "hime-cut": hair("hime-cut", himeCut),
    "hime-cut-face": partOf("hime-cut", "face", himeCut, facePart),
    "pixie-cut": hair("pixie-cut", pixieCut),
    "pixie-cut-face": partOf("pixie-cut", "face", pixieCut, facePart),
    stubble: beard("stubble", stubble),
    "side-whiskers": beard("side-whiskers", sideWhiskers),
    "full-beard": beard("full-beard", fullBeard),
  };

  Object.assign(NV, { realHead: { placeOnHead, shapes, onFace, EYES }, realHand: hand, realTrunk: { ends: trunkEnds, section: trunkSection }, realShapes: { footCover: foot, trunkAt, hipBand, haunchShape, HAUNCH, legShape, armShape, shoulderShape }, REAL_ART: ART, REAL_PARTS: PARTS, UNDERWEAR, FACES: Object.fromEntries(Object.entries(FACES).map(([id, { name }]) => [id, { name }])) });
})((globalThis.NV ??= {}));
