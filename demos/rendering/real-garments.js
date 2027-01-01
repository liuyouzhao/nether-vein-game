// How the Real adapter draws shirts and trousers, of cloth and of mail. They have the shape
// of the body below them, a little larger, so they fit every Build. Cloaks are in real-clothes.js.
((NV) => {
  const { bump, step, add, sub, unit, cross, dot } = NV.realMath, { trunkAt, hipBand, haunchShape, HAUNCH, legShape, armShape, shoulderShape } = NV.realShapes;
  const SIDES = [1, -1], TAU = 2 * Math.PI, LIFT = 0.3;
  const THREADS = 1.6; // How much finer the threads are than those of a cloak.
  const under = (m) => (m.female ? 0 : 0.3); // Room for the underwear.
  const room = (m) => (m.female ? 0.3 : 0.34); // Room for trousers below a shirt.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const DIRT = rgb("#2a211a");
  const fromFront = (angle) => (angle > Math.PI ? TAU - angle : angle);

  // Smooth "random" values from 0 to 1.
  const chance = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  function cloud(x, y) {
    const i = Math.floor(x), j = Math.floor(y), a = step(0, 1, x - i), b = step(0, 1, y - j);
    const top = chance(i, j) + (chance(i + 1, j) - chance(i, j)) * a, low = chance(i, j + 1) + (chance(i + 1, j + 1) - chance(i, j + 1)) * a;
    return top + (low - top) * b;
  }
  // The same all around: there is no seam where the angle starts again.
  const around = (angle, y, n, seed) => cloud(seed + n * (1 + Math.cos(angle)), y + n * (1 + Math.sin(angle)));
  // Narrow folds: 1 on the ridge of a fold, and 0 between two folds.
  const ridge = (x) => (0.5 + 0.5 * Math.cos(x)) ** 1.6;

  // The colour of cloth: worn, with some stains, and darker in the depth of a fold.
  const dyed = (color, angle, y, fold, dirt = 0) =>
    mix(mix(color, [0, 0, 0], 0.1 + 0.16 * around(angle, y * 0.16, 1.1, 3) + 0.2 * (1 - fold)), DIRT, Math.min(0.75, dirt + 0.3 * step(0.62, 0.95, around(angle, y * 0.12, 0.9, 40))));

  // Adds one piece of cloth. make(m, note) adds a surface, and calls note(x, y) for every
  // point with its place on the cloth.
  function cloth(m, make) {
    const places = [];
    make((x, y) => places.push(x * THREADS, y * THREADS));
    Object.assign(m.surfaces.at(-1), { places, lift: LIFT });
  }
  // Cloth around an arm or a leg, from one place to another one. loose(t, angle) is how
  // far it is from the skin, and fold(t, angle) from 0 to 1 is how high a fold is.
  function tube(m, { joints, radius, moved }, [from, to], { loose, fold, high = 0.35, color, arm = false, dirt = () => 0, sides = 28, rings = 44, open = true, place = (t) => t }) {
    const length = m.size.height * 0.25, [a, b, c] = joints;
    // Where an elbow or a knee is bent a lot, the cloth is stretched: it has no folds, and
    // it is a little farther from the skin.
    const bent = step(0.7, -0.4, dot(unit(sub(b, a)), unit(sub(c, b)))), stretch = (t) => bent * bump(t, 1, 0.2);
    // An arm that is folded together turns its front to the side, so the cloth is not twisted.
    // An arm is almost round, but a calf is not.
    const across = cross(unit(sub(b, a)), unit(sub(c, b))), folded = arm ? step(-0.2, -0.75, dot(unit(sub(b, a)), unit(sub(c, b)))) : 0, front = folded ? unit(mix([1, 0, 0], unit(across).map((v) => v * (across[0] < 0 ? -1 : 1)), folded)) : [1, 0, 0];
    const outer = (t, angle) => loose(t, angle) + 0.4 * stretch(t) + high * fold(t, angle) * (1 - 0.95 * stretch(t));
    cloth(m, (note) =>
      m.limb(joints, front, (t, angle) => {
        // The edge goes in to the skin, so that it has a thickness.
        const end = open && t > to - 1e-6 ? Math.max(-0.4, outer(t, angle) * 0.75 - 0.7) : outer(t, angle);
        note(fromFront(angle) * radius(t, angle)[0], place(t) * length);
        const thickest = Math.max(...radius(t, 0));
        return radius(t, angle).map((r) => r + (thickest - r) * folded + end);
      }, (t, angle) => ({ color: dyed(color, angle, place(t) * length, fold(t, angle), dirt(t) + (open && t > to - 1e-6 ? 0.5 : 0)), shine: 0.03 }), moved, sides, rings, [from, to]));
  }

  // ---- Shirts ----
  // The waist, where the shirt is drawn in, as a share of the height of the trunk.
  // How far mail and plate on the torso reach down the thighs. On a female body they end
  // where the underwear ends.
  const armourHem = (m, long = 0.3) => (m.female ? 0.2 : long);
  const waistOf = (m) => (m.female ? 0.4 : 0.36);
  const COLUMNS = 72, BEND = 0.76;
  // Where short clothes for a female body end, as a share of the height of the trunk.
  const BELOW_BUST = 0.51;
  // The outline that is stretched around these points, seen from above. The result has
  // one point for every angle around the middle.
  function stretched(points, middle) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const a = out.at(-2), b = out.at(-1);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
    const edge = [...half(sorted), ...half(sorted.reverse())];
    return Array.from({ length: COLUMNS }, (_, k) => {
      const angle = (k / COLUMNS) * TAU, c = Math.cos(angle), s = Math.sin(angle);
      for (let i = 0; i < edge.length; i++) {
        const a = edge[i], b = edge[(i + 1) % edge.length], ax = a[0] - middle[0], ay = a[1] - middle[1], bx = b[0] - middle[0], by = b[1] - middle[1];
        // How far both ends are to the left of the ray.
        const p = c * ay - s * ax, q = c * by - s * bx;
        if (p > 0 || q < 0 || p === q) continue;
        const t = p / (p - q), r = (ax + (bx - ax) * t) * c + (ay + (by - ay) * t) * s;
        if (r > 0) return { r, z: a[2] + (b[2] - a[2]) * t };
      }
      return { r: 0, z: middle[2] };
    });
  }

  // Where the skin of a thigh comes through the cloth, the cloth around that place is pushed out.
  // All other places stay as they are.
  function coverSkin(m, rows, places, end) {
    const NEAR = 2.2, ROOM = 0.35, normal = (j, k) => {
      const at = (row, column) => rows[Math.min(rows.length - 1, Math.max(0, row))].points[(column + COLUMNS) % COLUMNS].at;
      const n = unit(cross(sub(at(j, k + 1), at(j, k - 1)), sub(at(j - 1, k), at(j + 1, k)))), out = sub(at(j, k), rows[j].inner);
      return dot(n, out) < 0 ? n.map((x) => -x) : n;
    };
    for (let pass = 0; pass < 3; pass++) {
      for (const row of rows) row.inner = row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]);
      const cloth = rows.flatMap((row, j) => row.points.map((point, k) => ({ point, n: normal(j, k), push: 0 })));
      for (const place of places)
        for (let t = 0.3; t <= end; t += 0.05)
          for (let i = 0; i < 40; i++) {
            const { at } = place(t, (i / 40) * TAU), near = [];
            let best = 1e9, closest = null;
            for (const c of cloth) {
              const x = at[0] - c.point.at[0], y = at[1] - c.point.at[1], z = at[2] - c.point.at[2], d = x * x + y * y + z * z;
              if (d < NEAR * NEAR) near.push([c, Math.sqrt(d)]);
              if (d < best) (best = d), (closest = c);
            }
            const out = dot(sub(at, closest.point.at), closest.n);
            if (out <= 0 || best > 4) continue;
            for (const [c, d] of near) if (dot(c.n, closest.n) > 0.3) c.push = Math.max(c.push, (out + ROOM) * step(NEAR, 0.6, d));
          }
      for (const { point, n, push } of cloth) if (push) point.at = add(point.at, n, push);
    }
  }
  // The rows of a shirt from the neck down to the hem: { points, y, kind }. Around the
  // chest it is stretched over the body, and below the waist over both thighs, wherever
  // they are.
  // gap is the distance of two rows, slope is how fast it gets narrower below the chest, and
  // neckline gives the upper edge for every angle.
  // hem is how far the shirt reaches down the thighs, as a share of their length. A cropped
  // shirt ends just below the waist. A short one ends at the share bottom of the trunk, below the bust.
  function shirtRows(m, { loose, hem, cropped, bottom, tight, folds, thick, gap = 0.8, slope = 0.4, neckline }) {
    const { size, female } = m, [low, high] = NV.realTrunk.ends(size), tall = high - low, waist = bottom ?? waistOf(m);
    const TOP = female ? 0.93 : 0.945, STEP = gap, rows = [];
    const upper = Math.round(((TOP - waist) * tall) / STEP), HANG = slope;
    const section = (t) => Array.from({ length: COLUMNS }, (_, k) => {
      const angle = (k / COLUMNS) * TAU, [depth, width] = NV.realTrunk.section(m, t, angle);
      return [Math.cos(angle) * depth, Math.sin(angle) * width, low + tall * t];
    });
    // The outline for a share of the height, between two finished ones.
    const LEVELS = 48, outlines = Array.from({ length: LEVELS + 1 }, (_, n) => stretched(section(waist + ((TOP - waist) * n) / LEVELS), [0, 0, 0]).map((p) => p.r));
    const radiusAt = (t, k) => {
      const x = Math.min(LEVELS - 1e-6, Math.max(0, ((t - waist) / (TOP - waist)) * LEVELS)), n = Math.floor(x);
      return outlines[n][k] + (outlines[n + 1][k] - outlines[n][k]) * (x - n);
    };
    // The neckline is lower in front.
    const topAt = neckline ?? ((angle) => TOP - (female ? 0.085 : 0.075) * (0.5 + 0.5 * Math.cos(angle)) ** 1.6);
    let before = null;
    for (let j = 0; j <= upper; j++) {
      const share = j / upper, tied = step(2.6 / (upper * STEP), 0, 1 - share), t = TOP + (waist - TOP) * share;
      const ring = Array.from({ length: COLUMNS }, (_, k) => {
        const top = topAt((k / COLUMNS) * TAU), r = radiusAt(top + (waist - top) * share, k);
        // Below the chest the cloth hangs down, until the waist draws it in.
        return before ? Math.max(r, r + (before[k] - HANG * STEP - r) * (1 - tied)) : r;
      });
      before = ring;
      rows.push({ y: (TOP - t) * tall, points: ring.map((r, k) => {
        const angle = (k / COLUMNS) * TAU, top = topAt(angle), z = low + tall * (top + (waist - top) * share);
        const fold = ridge(angle * 11 + 2.4 * around(angle, z * 0.12, 1.4, 9)) * (0.25 + 0.75 * step(0.45, 1, share)) * step(0.02, 0.25, share) * (0.5 + 0.5 * around(angle, z * 0.1, 2, 21));
        const R = r + loose + 0.42 * folds * fold + (tight ? 0 : 0.35 * bump(1 - share, 0.13, 0.08) + 0.15 * tied) + 0.12 * step(0.06, 0, share);
        return { fold, at: m.lean([Math.cos(angle) * R, Math.sin(angle) * R, z]) };
      }) });
    }
    // Below the waist. The rows go from the waist down along both thighs.
    const below = bottom ? 0 : cropped ? 0.045 * size.height : waist * tall + hem * size.thigh, lower = Math.round(below / STEP), legs = SIDES.map((s) => legShape(m, s));
    // Where the body is bent at the hips, the rows turn with it: they go around the trunk at the
    // waist, and around the thighs at the hem. bend is this angle, and 0 for a small one,
    // where the clothes cover the hips without it.
    const ways = SIDES.map((s) => unit(sub(m.legs[s].knee, m.legs[s].hip))), way = add(ways[0], ways[1]), bent = Math.atan2(way[0], -way[2]) + m.pose.lean;
    const bend = cropped || bottom ? 0 : Math.sign(bent) * Math.max(0, Math.min(Math.abs(bent) - 0.5, 4 * (Math.abs(bent) - BEND))), pivot = m.legs[1].hip.map((x, i) => (x + m.legs[-1].hip[i]) / 2);
    const turned = ([f, r, z], a) => {
      if (!a) return [f, r, z];
      const x = f - pivot[0], y = z - pivot[2];
      return [pivot[0] + x * Math.cos(a) - y * Math.sin(a), r, pivot[2] + y * Math.cos(a) + x * Math.sin(a)];
    };
    const bendAt = (v) => bend * step(0.05, 0.75, v), flat = (p, v) => m.unlean(turned(p, -bendAt(v))), placed = (p, v) => turned(m.lean(p, 0), bendAt(v));
    // The hips and buttocks of a female body belong to the thighs. A shirt that covers them is
    // made for one Build, and a cropped one fits all Builds.
    const haunches = female ? (cropped ? Object.values(NV.BUILDS.female) : [size.build]).flatMap((build) => SIDES.map((s) => haunchShape(m, s, build))) : [];
    const around1 = Array.from({ length: 24 }, (_, k) => (k / 24) * TAU), onHaunch = haunches.map(({ joints, radius, moved }) => m.limbAt(joints, [1, 0, 0], (t, a) => radius(t, a).map((v) => v + room(m)), moved));
    const hips = onHaunch.flatMap((place) => Array.from({ length: 28 }, (_, n) => around1.map((a) => place(0.04 + n * 0.04, a).at)).flat());
    // Where it is bent, everything of the trunk that is at the height of a row is inside of it.
    const lowest = bend && !female ? Array.from({ length: 14 }, (_, n) => around1.map((a) => trunkAt(m, 0.01 + (n / 13) * (waist - 0.01), a, room(m), size.build))).flat() : [];
    const thigh = ({ joints: [hip, knee], radius, moved }, u) => {
      const way = unit(sub(knee, hip)), front = unit(add([1, 0, 0], way, -way[0])), side = cross(way, front), middle = add(hip, sub(knee, hip), u);
      return Array.from({ length: 20 }, (_, k) => {
        const a = (k / 20) * TAU, [rf, rs] = radius(Math.max(0.1, u), a);
        const at = add(add(middle, front, Math.cos(a) * (rf + room(m))), side, Math.sin(a) * (rs + room(m)));
        return moved ? moved(Math.max(0.1, u), at, unit(sub(at, middle))) : at;
      });
    };
    for (let j = 1; j <= lower; j++) {
      const v = j / lower, u = cropped ? -1 : -0.12 + (hem + 0.12) * step(0.15, 1, v), t = cropped ? waist - (v * below) / tall : Math.max(0.15, waist * (1 - v * 1.25)), points = [];
      if (female && u > -0.1) for (const place of onHaunch) points.push(...around1.map((a) => flat(place(Math.min(2, 1 + u / HAUNCH), a).at, v)));
      else if (u > 0) for (const leg of legs) points.push(...thigh(leg, u).map((p) => flat(p, v)));
      else if (female) points.push(...hips.map((p) => flat(p, v)).filter((p) => Math.abs(p[2] - low - tall * t) < STEP * 0.7));
      const deep = points.reduce((sum, p) => sum + p[2] / points.length, 0), trunkShare = cropped || (bend && !female) ? 1 : 1 - 0.3 * step(0.6, 1, v);
      // The widest part of the hip stays covered. Its cloth hangs down with the rest.
      for (let k = 0; k < COLUMNS; k++) {
        const [f, r, z] = flat(trunkAt(m, t, (k / COLUMNS) * TAU, 0, size.build), v);
        points.push([f * trunkShare, r * trunkShare, points.length && u > 0 ? z + (deep - z) * step(0.3, 0.7, v) : z]);
      }
      if (bend && !female) {
        const level = points.reduce((sum, p) => sum + p[2] / points.length, 0);
        points.push(...lowest.map((p) => flat(p, v)).filter((p) => Math.abs(p[2] - level) < 1.5));
      }
      const middle = [0, 0, 0];
      for (const p of points) for (const i of [0, 1, 2]) middle[i] += p[i] / points.length;
      rows.push({ y: (TOP - waist) * tall + v * below, v, middle: m.lean(middle, 0), ring: stretched(points, middle), centre: middle });
    }
    // Neighbours are averaged from row to row, so the cloth has no sudden steps.
    const soft = rows.filter((r) => r.ring);
    const smooth = soft.map(({ ring }, j) => ring.map((p, k) => {
      const near = [soft[Math.max(0, j - 1)], soft[Math.min(soft.length - 1, j + 1)]].map((r) => r.ring[k]);
      return { r: Math.max(p.r, (p.r * 2 + near[0].r + near[1].r) / 4), z: (p.z * 2 + near[0].z + near[1].z) / 4 };
    }));
    // Pushes a place out of both thighs.
    const outOfThighs = (p) => {
      for (const { joints, radius } of haunches)
        for (const i of [0, 1]) {
          const way = sub(joints[i + 1], joints[i]), u = dot(sub(p, joints[i]), way) / dot(way, way);
          if (u < 0 || u > 1) continue;
          const middle = add(joints[i], way, u), off = sub(p, middle), away = Math.hypot(...off), along = unit(way), front = unit(add([1, 0, 0], along, -along[0])), side = cross(along, front);
          const angle = (Math.atan2(dot(off, side), dot(off, front)) + TAU) % TAU, [rf, rs] = radius(i + u, angle), least = Math.hypot(Math.cos(angle) * rf, Math.sin(angle) * rs) + loose + room(m);
          if (away < least && away > 0.01) p = add(middle, off, least / away);
        }
      if (female && hem < HAUNCH) return p;
      for (const { joints: [hip, knee], radius } of legs) {
        const way = sub(knee, hip), u = dot(sub(p, hip), way) / dot(way, way);
        if (u < 0 || u > 1) continue;
        const middle = add(hip, way, u), off = sub(p, middle), away = Math.hypot(...off), along = unit(way), front = unit(add([1, 0, 0], along, -along[0])), side = cross(along, front);
        const [rf, rs] = radius(Math.max(0.1, u), (Math.atan2(dot(off, side), dot(off, front)) + TAU) % TAU), least = Math.max(rf, rs) + loose + room(m);
        if (away < least && away > 0.01) p = add(middle, off, least / away);
      }
      return p;
    };
    const outOfTrunk = (p) => {
      const [f, r, z] = m.unlean(p), t = (z - low) / tall;
      if (t < 0.01 || t > waist) return p;
      const [depth, width] = NV.realTrunk.section(m, t, Math.atan2(r, f) + (r < 0 ? TAU : 0)), angle = (Math.atan2(r / width, f / depth) + TAU) % TAU;
      const [least, across] = m.unlean(trunkAt(m, t, angle, loose + room(m), size.build)), grow = Math.hypot(least, across) / Math.hypot(f, r);
      return grow > 1 ? m.lean([f * grow, r * grow, z], 0) : p;
    };
    // Behind a body that bends forward, the hem hangs down.
    const start = m.lean([0, 0, low + waist * tall])[2], end = cropped ? start - below : m.legs[1].hip[2] * 0.5 + m.legs[-1].hip[2] * 0.5 - hem * size.thigh * 0.9, upright = 1 - Math.min(1, Math.abs(m.pose.fall) * 1.5);
    soft.forEach((row, j) => {
      const { v, centre } = row;
      row.points = smooth[j].map(({ r, z }, k) => {
        const angle = (k / COLUMNS) * TAU, fold = ridge(angle * 10 + 2 * around(angle, v * 1.2, 1.2, 60)) * (0.35 + 0.65 * around(angle, v, 1.6, 77));
        const R = r + loose + 0.08 * step(0, 0.2, v) + (0.12 + 0.2 * v) * folds * fold + thick * step(0.75, 1, v);
        const at = placed([centre[0] + Math.cos(angle) * R, centre[1] + Math.sin(angle) * R, z - 0.35 * v * around(angle, 2, 2.2, 90)], v), hanging = start + (end - start) * v;
        at[2] += Math.min(0, hanging - at[2]) * upright * step(0.5, 0, Math.abs(bend)) * step(0.25, 0.7, v) * step(0.1, -0.5, Math.cos(angle));
        return { fold, at: v > 0.12 ? outOfThighs(outOfTrunk(at)) : at };
      });
    });
    if (female && !cropped && !bottom) coverSkin(m, soft, haunches.map(({ joints, radius, moved }) => m.limbAt(joints, [1, 0, 0], radius, moved)), 1 + (hem - 0.03) / HAUNCH);
    return rows;
  }

  // folds is how high the folds are, compared with those of a cloth shirt, and thick is how
  // much thicker the lower edge is.
  function shirt(m, tint, { sleeve, cropped = false, bottom, hem = 0.3, folds = 1, thick = 0, slope, neckline, tight = false, loose = tight ? 0.2 : 0.36, wide = null }) {
    const color = rgb(tint), rows = shirtRows(m, { hem, cropped, bottom, folds, thick, slope, neckline, tight, loose }), last = rows.at(-1), first = rows[0];
    // The upper edge goes in to the neck, and the lower one is closed inside.
    const inward = (row, share, down) => ({ ...row, inside: true, points: row.points.map(({ at }) => {
      const middle = row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]);
      return { fold: 0, at: add(add(middle, sub(at, middle), share), [0, 0, 1], down) };
    }) });
    const all = [inward(first, 0.8, -0.8), ...rows, inward(last, 0.93, 0.5), inward(last, 0.1, 2)];
    cloth(m, (note) =>
      m.surface(all.length - 1, COLUMNS, (share, angle) => {
        const row = all[Math.round(share * (all.length - 1))], k = Math.round((angle / TAU) * COLUMNS) % COLUMNS, { at, fold } = row.points[k];
        note(fromFront(angle) * m.size.trunkUnit * 0.85, row.y);
        const dirt = row.v ? 0.3 * step(0.5, 1, row.v) * around(angle, row.y * 0.3, 1.5, 33) : 0;
        return { at, color: row.inside ? mix(color, [0, 0, 0], 0.72) : dyed(color, angle, row.y, 0.35 + 0.65 * fold, dirt), shine: 0.03 };
      }));
    const lining = [];
    for (const s of SIDES) {
      const arm = armShape(m, s), shoulder = shoulderShape(m, s), long = sleeve > 1;
      // The cloth is stretched from the neck to the joint of the shoulder.
      const { size, female } = m, h = size.height, joint = add(m.arms[s].shoulder, [0, 0, -0.008 * h]), ball = shoulder.most * 0.9 * h + Math.max(0.36, loose) - 0.04;
      const neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + (female ? 0.008 : 0.01) * h]), small = (female ? 0.017 : 0.021) * h, way = sub(joint, neck), length = Math.hypot(...way), along = unit(way);
      const front = unit(add([1, 0, 0], along, -along[0])), up = cross(along, front);
      // Without a sleeve, the cloth is cut from the top of the shoulder down to the armpit.
      // beyond is how far a place is on the outer side of this cut. There the cloth goes
      // into the skin, so the edge is clean.
      const cut = unit(add(along, unit(sub(m.arms[s].elbow, m.arms[s].shoulder)), 0.45));
      const beyond = (at) => (sleeve ? -1 : dot(sub(at, joint), cut) + 0.1 * ball), inside = (at) => Math.min(1, Math.max(0, beyond(at) * 2.5)) * 0.9;
      const look = (at, angle, y) => ({ at, color: dyed(color, angle, y, 0.7, 0.45 * step(-0.55, -0.25, beyond(at))), shine: 0.03 });
      cloth(m, (note) =>
        m.limb(shoulder.joints, [1, 0, 0], (t, angle) => {
          note(fromFront(angle) * shoulder.most * h, t * 6);
          return shoulder.radius(t, angle).map((r) => r + Math.max(0.36, loose) * step(0, 0.25, t));
        }, (t, angle) => ({ color: dyed(color, angle, t * 6, 0.7), shine: 0.03 }), (t, at, out) => add(at, out, -inside(at)), sleeve ? 24 : 40, sleeve ? 30 : 56));
      m.surfaces.at(-1).arm = true;
      cloth(m, (note) =>
        m.surface(sleeve ? 28 : 56, sleeve ? 24 : 40, (t, angle) => {
          // Round at both ends, and straight between them.
          const lean = Math.asin(Math.min(0.9, (small - ball) / length)), first = -Math.PI / 2, x = t * 3;
          const a = x < 1 ? first + (lean - first) * x : x < 2 ? lean : lean + (Math.PI / 2 - lean) * (x - 2), end = x < 1 ? 0 : x < 2 ? x - 1 : 1, r = small + (ball - small) * end;
          const middle = add(neck, way, end), at = add(add(add(middle, along, Math.sin(a) * r), front, Math.cos(angle) * Math.max(0.01, Math.cos(a)) * r), up, Math.sin(angle) * Math.max(0.01, Math.cos(a)) * r);
          note(fromFront(angle) * ball, t * 9);
          return { ...look(at, angle, t * 9), at: add(at, unit(sub(at, middle)), -inside(at)) };
        }));
      // wide(t) is how much wider a sleeve is than that of a shirt. The wide part hangs down.
      const upright = 1 - Math.min(1, Math.abs(m.pose.fall) * 1.5), hung = wide && { ...arm, moved: (t, at, out) => { const p = arm.moved ? arm.moved(t, at, out) : at; return add(p, [0, 0, -1], upright * 1.1 * wide(t) * (0.35 + 0.65 * Math.max(0, -out[2]))); } };
      if (sleeve) tube(m, hung ?? arm, [0.04, sleeve], {
        color, arm: true, high: 0.35 * folds,
        loose: (t) => (wide ? wide(t) + loose - 0.2 : 0) + (long ? 0.2 + 0.16 * step(0.4, 0.9, t) + 0.3 * bump(t, 1.62, 0.22) - 0.12 * step(1.8, 1.9, t) : 0.2 + 0.35 * step(0.25, sleeve, t)),
        // Folds around the elbow, and where a long sleeve is pushed up at the wrist.
        fold: (t, angle) => {
          const elbow = bump(t, 1, 0.22), wrist = long ? bump(t, 1.72, 0.16) : 0, slant = 1.1 * Math.cos(angle - 0.6 * s);
          return Math.max(0.12, elbow * ridge(t * 34 + slant * 2.4) * (0.5 + 0.5 * around(angle, t * 3, 1.3, 5 + s)), wrist * ridge(t * 52 + slant), 0.55 * ridge(angle * 3 + t * 5 + s) * bump(t, 0.45, 0.3));
        },
        dirt: (t) => (long ? 0.25 * step(1.6, 1.93, t) : 0),
      });
      // The arms can be in front of a breastplate that is worn over the shirt.
      if (sleeve) m.surfaces.at(-1).arm = true;
      // A short sleeve ends before the place where its inner side can be seen.
      if (hung && sleeve > 1.05) lining.push(hung);
    }
    // The dark inner side of wide sleeves.
    for (const arm of lining) {
      tube(m, arm, [1.05, sleeve - 0.012], { color: mix(color, [0, 0, 0], 0.86), arm: true, high: 0, open: false, loose: (t) => Math.max(0.06, wide(t) + loose - 0.55), fold: () => 1 });
      m.surfaces.at(-1).arm = true;
    }
  }

  // ---- Trousers ----
  // They are tight. Folds are at the crotch, behind the knee and above the ankle.
  // puff(t) is how much wider a leg is: t is 0 at the hip and 1 at the knee.
  function trousers(m, tint, { leg: end, folds = 1, puff = () => 0 }) {
    const color = rgb(tint), { female } = m, top = waistOf(m) + 0.02, long = end > 1, [low, high] = NV.realTrunk.ends(m.size), LOOSE = m.female ? 0.16 : 0.1;
    // Room for the underwear. The briefs of a female body go straight over the hollow place at the side.
    const side = (t, a) => (female ? 0.3 * bump(t, 0.25, 0.075) * Math.sin(a) ** 2 : under(m) * (1 - step(0.27, 0.33, t)));
    cloth(m, (note) =>
      m.surface(26, 72, (share, angle) => {
        const t = top * Math.min(1, Math.max(0, (share * 26 - 1) / 24)), a = fromFront(angle), band = t > top - 0.045, fold = 0.5 + 0.5 * ridge(a * 7 + t * 40) * bump(t, 0.1, 0.09);
        note(a * m.size.trunkUnit * 0.7, t * (high - low));
        const color1 = dyed(color, angle, t * 24, fold);
        // Closed at its lower end.
        return { at: share === 0 ? m.lean([0, 0, low - LOOSE]) : trunkAt(m, t, angle, share === 1 ? -0.4 : LOOSE + side(t, a) + (band ? 0.12 : 0) + 0.12 * folds * (fold - 0.5), m.size.build), color: band ? mix(color1, [0, 0, 0], 0.3) : color1, shine: 0.03 };
      }));
    // On a female body, the hip and the buttock move with the thigh.
    const groinFold = (t, angle, s) => bump(t, 0.2, 0.17) * ridge(t * 26 - 2.6 * Math.sin(angle) * s) * (0.4 + 0.3 * (1 + Math.cos(angle)));
    if (female) cloth(m, (note) => {
      hipBand(m, 0.32, 0.055 * m.size.height, { color: dyed(color, 0, 8, 0.5), shine: 0.03 });
      const { points } = m.surfaces.at(-1);
      points.forEach((_, i) => note(fromFront(((i % 96) / 96) * TAU) * m.size.trunkUnit * 0.7, 8 + Math.floor(i / 96)));
    });
    if (female) for (const s of SIDES)
      tube(m, haunchShape(m, s), [0.02, 1.96], { color, sides: 56, rings: 52, high: 0.2 * folds, open: false, place: (t) => HAUNCH * (t - 1), loose: (t) => LOOSE + puff(HAUNCH * (t - 1)), fold: (t, angle) => Math.max(0.08, 0.6 * groinFold(HAUNCH * (t - 1), angle, s)) });
    for (const s of SIDES)
      tube(m, legShape(m, s), [female ? 0.4 : 0, end], {
        color, sides: 56, rings: long ? 72 : female ? 10 : 30, high: 0.2 * folds,
        // The underwear of a male body has a thickness.
        loose: (t) => LOOSE + under(m) * (1 - step(0.42, 0.5, t)) + puff(t),
        fold: (t, angle) => {
          const back = 0.5 - 0.5 * Math.cos(angle), front = 1 - back;
          const knee = bump(t, 1.02, 0.17) * ridge(t * 40 + 1.6 * Math.cos(angle * 2 + s)) * (0.35 + 0.65 * back), ankle = bump(t, 1.84, 0.13) * ridge(t * 62 + 1.4 * Math.cos(angle + s));
          const groin = groinFold(t, angle, s), shin = 0.45 * bump(t, 1.45, 0.25) * ridge(angle * 2 + t * 9);
          return Math.max(0.08, knee, long ? ankle : 0, groin * (female ? 0.6 : 0.8), shin);
        },
        dirt: (t) => (long ? 0.35 * step(1.5, 1.93, t) + 0.2 * bump(t, 1, 0.12) : 0),
      });
  }

  // ---- Mail ----
  // It has the shape of a cloth shirt or of trousers, but it is made of iron rings. It is
  // heavy, so its folds are lower. Its rings are painted in real-painter.js.
  const mail = (make) => (m, tint) => {
    const from = m.surfaces.length;
    make(m, tint ?? "#8b8e94");
    for (const surface of m.surfaces.slice(from)) Object.assign(surface, { mail: true, shines: surface.shines.map(() => 0.75) });
  };

  // A mail shirt covers the collarbones. Its short collar lies on the trunk and then goes up around the neck.
  const CLOSED = (m) => () => (m.female ? 0.93 : 0.945);
  function mailCollar(m, tint) {
    const h = m.size.height, color = rgb(tint), FOOT = m.female ? 0.9 : 0.915, TOP = 0.985, ROWS = 20, HIGH = 0.026, thick = (m.female ? 0.024 : 0.034) * h + 0.42;
    cloth(m, (note) => m.surface(ROWS + 2, COLUMNS, (share, angle) => {
      const j = Math.round(share * (ROWS + 2)), y = Math.min(1, j / ROWS), inside = j > ROWS, up = step(0.3, 0.75, y), c = Math.cos(angle), n = Math.sin(angle);
      const onTrunk = trunkAt(m, FOOT + (TOP - FOOT) * Math.min(1, y / 0.75), angle, 0.45);
      const r = thick - (j - ROWS) * (inside ? 0.35 : 0), high = m.size.neck + (HIGH * step(0.4, 1, y) - 0.012 - 0.006 * c - (inside ? 0.006 * (j - ROWS) : 0)) * h, along = 0.004 + 0.008 * Math.min(1, Math.max(0, (high - m.size.neck + 0.035 * h) / (0.085 * h)));
      const p = [along * h + c * r, n * r * 0.98 * m.size.build.neck, high], onNeck = mix(m.lean(p), m.nod(p), 0.4 * y);
      note(fromFront(angle) * (thick + 2.2 * (1 - up)), y * 7);
      return { at: mix(onTrunk, onNeck, up), color: inside ? mix(color, [0, 0, 0], 0.7) : dyed(color, angle, y * 7, 0.8), shine: 0.03 };
    }));
  }

  NV.realGarments = { shirt, trousers, tube, cloth, dyed, COLUMNS, shirtRows, waistOf, armourHem, around, cloud };
  Object.assign(NV.REAL_ART, {
    "mail-shirt": mail((m, tint) => {
      shirt(m, tint, { neckline: CLOSED(m), ...(m.female ? { bottom: BELOW_BUST, sleeve: 0.5, folds: 0.3 } : { hem: armourHem(m), sleeve: 1.9, folds: 0.45, thick: 0.3 }) });
      mailCollar(m, tint);
    }),
    "mail-leggings": mail((m, tint) => trousers(m, tint, { leg: 1.9, folds: 0.45 })),
    shirt: (m, tint) => shirt(m, tint, { sleeve: 1.93 }),
    "short-sleeved-shirt": (m, tint) => shirt(m, tint, { sleeve: 0.72 }),
    "cropped-shirt": (m, tint) => shirt(m, tint, { sleeve: 0, cropped: true }),
    "short-shirt": (m, tint) => shirt(m, tint, { sleeve: 1.93, bottom: BELOW_BUST, folds: 0.6 }),
    trousers: (m, tint) => trousers(m, tint, { leg: 1.93 }),
    shorts: (m, tint) => trousers(m, tint, { leg: 0.5 }),
  });
})((globalThis.NV ??= {}));
