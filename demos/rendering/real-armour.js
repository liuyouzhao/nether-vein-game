// How the Real adapter draws plate. It is made of iron plates that are a little larger than
// the clothes below them. They have the shape of the body, so they fit every Build.
((NV) => {
  const { bump, step, add, sub, unit, cross } = NV.realMath, { trunkAt, hipBand, haunchShape, legShape, armShape, shoulderShape } = NV.realShapes;
  const { COLUMNS, shirtRows, waistOf, armourHem, around, cloud } = NV.realGarments;
  const SIDES = [1, -1], TAU = 2 * Math.PI, IRON = "#8b8e94";
  const METAL = 2; // As a shine, this is polished metal. See real-painter.js.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const DARK = [0.05, 0.045, 0.05], RUST = rgb("#4a3324");

  // Worn iron: some dark stains, and dirt in the gaps. gap is 1 in a gap.
  const iron = (color, stain, gap = 0) => ({ color: mix(mix(color, RUST, 0.4 * step(0.6, 1, stain)), DARK, Math.min(0.85, 0.12 * stain + 0.8 * gap)), shine: METAL });
  // Plates that lie on each other like tiles. x is the place in units of one plate. Every
  // plate stands out more at its lower edge.
  const tile = (x) => x - Math.floor(x), gapOf = (x) => Math.max(step(0.16, 0, tile(x)), 0);

  // Finishes the plates that make() adds: hard edges, and a place on the metal for every
  // point, for dents and scratches.
  function forged(m, make) {
    const from = m.surfaces.length;
    m.fine = true;
    make();
    m.fine = false;
    m.surfaces.slice(from).forEach((surface, n) => {
      if (surface.mail) return;
      const { points, rings, sides } = surface, places = [];
      // The place goes around without a seam, and both halves are different.
      let y = n * 13;
      for (let i = 0; i <= rings; i++) {
        if (i) y += Math.hypot(...sub(points[i * sides], points[(i - 1) * sides]));
        let around = 0;
        for (let k = 0; k < sides; k++) around += Math.hypot(...sub(points[i * sides + k], points[i * sides + ((k + 1) % sides)])) / sides;
        for (let k = 0; k < sides; k++) places.push(Math.min(k, sides - k) * around, y + 3 * Math.sin((k * TAU) / sides));
      }
      Object.assign(surface, { places, plate: true });
    });
  }
  // A small round head of a rivet.
  function rivet(m, at, out, color) {
    const side = unit(cross(out, Math.abs(out[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = cross(out, side), R = 0.27;
    m.surface(5, 8, (t, angle) => {
      const a = Math.PI * Math.min(0.98, Math.max(0.02, t));
      return { at: m.unfall(add(add(add(at, out, Math.cos(a) * R * 0.7), side, Math.cos(angle) * Math.sin(a) * R), up, Math.sin(angle) * Math.sin(a) * R)), color: mix(color, [1, 1, 1], 0.12), shine: METAL };
    });
  }
  // A rivet on a finished surface, at a ring and a side of it.
  const rivetOn = (m, surface, i, k, color) => {
    const n = i * surface.sides + (k % surface.sides);
    rivet(m, add(surface.points[n], surface.normals[n], 0.04), surface.normals[n], color);
  };

  // ---- Breastplate ----
  // The upper edge: a round neckline, and lower under the arms.
  const upperEdge = (m) => (angle) => {
    const front = 0.5 + 0.5 * Math.cos(angle), side = Math.abs(Math.sin(angle));
    return (m.female ? 0.91 : 0.925) - 0.045 * front ** 3 - 0.14 * step(0.72, 1, side);
  };
  // skirt says what hangs below the waist: nothing (null), or the whole skirt ("full"). A female
  // body can also have only its front panel ("front").
  const cuirass = (skirt) => (m, color) => {
    const { size, female } = m, short = female || !skirt, LAMES = short ? 1 : 5, rows = shirtRows(m, { loose: 0.55, hem: armourHem(m, 0.5), cropped: short, folds: 0, thick: 0, gap: 0.4, slope: 0.55, neckline: upperEdge(m) });
    const belly = rows.filter((r) => r.v === undefined).length, center = (row) => row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]);
    const shaped = rows.map((row, j) => {
      const middle = center(row), up = j / belly, lame = row.v === undefined ? 0 : Math.min(0.999, row.v) * LAMES;
      return { middle, points: row.points.map(({ at }, k) => {
        const angle = (k / COLUMNS) * TAU, a = Math.min(angle, TAU - angle);
        let out = 0, gap = 0;
        if (row.v === undefined) {
          // A ridge in the middle, and a second plate over the belly, with a point.
          const edge = 0.56 + 0.2 * Math.min(1, a / 1.5) ** 0.8, on = step(edge - 0.015, edge + 0.015, up);
          out = (female ? 0.12 : 0.45) * Math.exp(-((a / 0.16) ** 2)) * step(0, 0.3, up) + 0.3 * on * step(1.15, 0.8, up);
          gap = 0.8 * bump(up, edge - 0.02, 0.022);
          // The rolled upper edge.
          out += 0.35 * bump(up, 0.035, 0.035);
          gap = Math.max(gap, 0.6 * bump(up, 0.085, 0.02));
        } else {
          out = 0.05 + 0.34 * tile(lame) * step(0, 0.3, lame);
          gap = gapOf(lame);
        }
        const way = sub(at, middle);
        way[2] = 0;
        return { at: add(at, unit(way), out), gap, y: row.y };
      }) };
    });
    const inside = (row, share, down) => ({ inside: true, points: row.points.map((p) => ({ ...p, gap: 1, at: add(add(row.middle, sub(p.at, row.middle), share), [0, 0, 1], down) })) });
    const all = [inside(shaped[0], 0.86, -0.6), ...shaped, inside(shaped.at(-1), 0.93, short ? 0.1 : 0.4), inside(shaped.at(-1), 0.1, short ? 0.3 : 2)];
    m.surface(all.length - 1, COLUMNS, (share, angle) => {
      const p = all[Math.round(share * (all.length - 1))].points[Math.round((angle / TAU) * COLUMNS) % COLUMNS];
      return { at: p.at, ...iron(color, around(angle, (p.y ?? 0) * 0.35, 1.6, 12), p.gap) };
    });
    const body = m.surfaces.at(-1);
    for (let n = 0; n < LAMES; n++) {
      const i = 1 + belly + Math.round(((n + 0.55) / LAMES) * (rows.length - belly - 1));
      for (const k of [9, 27, 45, 63]) rivetOn(m, body, i, k, color);
    }
    straps(m, color);
    if (female && skirt) panels(m, color, skirt, shaped.at(-1).points.map((p) => p.at));
  };
  // ---- Panels of a female body ----
  // Below the waist hangs one narrow panel in front, and with a full skirt also two wide ones at
  // the back. They are stiff: they turn around their upper edge, and a leg pushes them away.
  const PANELS = [{ way: 1, s: 0 }, { way: -1, s: 1 }, { way: -1, s: -1 }], ROWS = 28, ACROSS = 14, UNDER = 0.8;
  const LENGTH = (m) => m.size.hip - m.size.thigh * 0.5; // They end in the middle of the thigh.
  // Points on both hips and thighs: { at, s }.
  function thighPoints(m) {
    const out = [];
    for (const s of SIDES) {
      const haunch = haunchShape(m, s), leg = legShape(m, s), places = [[m.limbAt(haunch.joints, [1, 0, 0], haunch.radius, haunch.moved), 0.05, 1.9], [m.limbAt(leg.joints, [1, 0, 0], leg.radius, leg.moved), 0.42, 1]];
      for (const [place, from, to] of places)
        for (let i = 0; i <= 26; i++) for (let k = 0; k < 40; k++) out.push({ s, at: place(from + ((to - from) * i) / 26, (k / 40) * TAU).at });
    }
    return out;
  }
  // The shape of the panels is made once for every Build, on a figure that stands.
  const shapes = new Map();
  function panelShapes(m) {
    const { bodyType, build } = m.figure, key = [bodyType, build].join();
    if (shapes.has(key)) return shapes.get(key);
    const still = new NV.RealFigure({ bodyType, build, animation: "standing", frame: 0, attackHand: "mainHand", layers: [] }, true), points = thighPoints(still);
    const top = shirtRows(still, { loose: 0.55, hem: 0.2, cropped: true, folds: 0, thick: 0, gap: 0.4, slope: 0.55, neckline: upperEdge(still) }).at(-1).points.map((p) => p.at);
    const mean = (list) => list.reduce((sum, v) => sum + v / list.length, 0), middleTop = mean(top.map((p) => p[2]));
    const long = middleTop + UNDER - LENGTH(still), outer = Math.max(...points.filter(({ at }) => at[2] > LENGTH(still)).map(({ at }) => Math.abs(at[1])));
    const beltWide = Math.max(...top.map((p) => Math.abs(p[1])));
    const list = PANELS.map(({ way, s }) => {
      const hinge = way * Math.max(...top.map((p) => way * p[0])), z = middleTop + UNDER;
      const across = (x, v) => (s ? s * outer * (0.025 + (0.9 - 0.1 * step(0.6, 1, v) - (0.9 - Math.min(0.9, (0.8 * beltWide) / outer)) * step(0.4, 0.05, v)) * (0.5 + 0.5 * x * s)) : x * outer * (0.4 - 0.05 * v));
      const deep = Array.from({ length: ROWS + 1 }, (_, i) => Array.from({ length: ACROSS + 1 }, (_, j) => {
        const v = i / ROWS, r = across((j / ACROSS) * 2 - 1, v), low = z - v * long;
        // As far out as the belt above it and the body behind it.
        const belt = Math.max(-9, ...top.filter((p) => way * p[0] > 0 && Math.abs(p[1] - r) < 0.7).map((p) => way * (p[0] - hinge) - 0.35));
        const body = Math.max(-9, ...points.filter(({ at }) => Math.abs(at[1] - r) < 0.7 && Math.abs(at[2] - low) < 0.8).map(({ at }) => way * (at[0] - hinge) + 0.75));
        return v < 0.1 ? Math.max(belt, body) : body;
      }));
      // Hammered iron has no small hollows: it goes down from its widest place in a soft line.
      for (let j = 0; j <= ACROSS; j++) for (let i = 1; i <= ROWS; i++) deep[i][j] = Math.max(deep[i][j], deep[i - 1][j] - 0.12);
      for (let n = 0; n < 5; n++) {
        const old = deep.map((row) => [...row]), get = (i, j) => old[Math.min(ROWS, Math.max(0, i))][Math.min(ACROSS, Math.max(0, j))];
        for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= ACROSS; j++) deep[i][j] = (4 * get(i, j) + 2 * (get(i - 1, j) + get(i + 1, j) + get(i, j - 1) + get(i, j + 1)) + get(i - 1, j - 1) + get(i + 1, j + 1) + get(i - 1, j + 1) + get(i + 1, j - 1)) / 16;
      }
      return { way, s, across, deep, long };
    });
    shapes.set(key, list);
    return list;
  }
  function panels(m, color, skirt, belt) {
    const points = thighPoints(m), middle = belt.reduce((sum, p) => add(sum, p, 1 / belt.length), [0, 0, 0]);
    panelShapes(m).slice(0, skirt === "front" ? 1 : 3).forEach(({ way, s, across, deep, long }, n) => {
      // The upper edge is under the belt.
      const edge = belt.reduce((best, p) => (way * p[0] > way * best[0] ? p : best)), hinge = [edge[0], middle[1], belt.filter((p) => way * (p[0] - middle[0]) > 0.6 * way * (edge[0] - middle[0])).reduce((sum, p, _, all) => sum + p[2] / all.length, 0) + UNDER];
      const depthAt = (r, v) => {
        const i = Math.min(ROWS, Math.max(0, Math.round(v * ROWS))), a = across(-1, v), b = across(1, v);
        return deep[i][Math.min(ACROSS, Math.max(0, Math.round(((r - a) / (b - a)) * ACROSS)))];
      };
      let turned = 0;
      for (const { at } of points) {
        const r = at[1] - hinge[1], down = hinge[2] - at[2], v = down / long, a = across(-1, v), b = across(1, v);
        if (r < Math.min(a, b) - 0.2 || r > Math.max(a, b) + 0.2 || v < 0.12 || down > long * 1.05) continue;
        const out = way * (at[0] - hinge[0]) + 0.6 - depthAt(r, v);
        if (out > 0) turned = Math.max(turned, Math.atan2(out, down));
      }
      turned = Math.min(1.5, turned);
      const c = Math.cos(turned), sn = Math.sin(turned), THICK = 0.45, sides = 2 * (ACROSS + 1);
      const place = (i, j, back) => {
        const v = i / ROWS, x = (j / ACROSS) * 2 - 1, far = s ? 0.5 + 0.5 * x * s : Math.abs(x), down = v * long * (1 - (s ? 0.16 * far ** 3 : -0.05 + 0.13 * far ** 2) * v), rim = Math.max(step(0.86, 1, Math.abs(x)), step(0.93, 0.98, v));
        const out = deep[i][j] + 0.22 * rim * !back - (back ? THICK : 0) + (s ? 0 : 0.3 * Math.exp(-((x / 0.14) ** 2)) * !back);
        return [hinge[0] + way * (out * c + down * sn), hinge[1] + across(x, v), hinge[2] - down * c + out * sn];
      };
      m.surface(ROWS + 2, sides, (t, angle) => {
        const ring = Math.round(t * (ROWS + 2)), i = Math.min(ROWS, Math.max(0, ring - 1)), k = Math.round((angle / TAU) * sides) % sides, back = k > ACROSS, j = back ? sides - 1 - k : k;
        const end = ring === 0 || ring === ROWS + 2, x = Math.abs((j / ACROSS) * 2 - 1), line = Math.max(0.7 * bump(x, 0.8, 0.05), 0.7 * bump(i / ROWS, 0.9, 0.018));
        // The surface has its outer side in front, for a panel at the back too.
        const at = place(i, way > 0 ? j : ACROSS - j, back || end);
        return { at: end ? add(place(i, ACROSS / 2, true), sub(at, place(i, ACROSS / 2, true)), 0.9) : at, ...iron(color, around(angle, i * 0.12, 1.3, 90 + n), back || end ? 1 : i / ROWS < 0.9 ? line : Math.max(0, line)) };
      });
      const panel = m.surfaces.at(-1);
      for (const [i, j] of s ? [[5, 2], [5, ACROSS - 2], [ROWS - 2, 2], [ROWS - 2, ACROSS - 2]] : [[4, 3], [4, ACROSS - 3]]) rivetOn(m, panel, i, j, color);
    });
  }
  // Straps over the shoulders.
  function straps(m, color) {
    const { size } = m;
    for (const s of SIDES) {
      const h = size.height, joint = m.arms[s].shoulder, neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + 0.01 * h]);
      const top = add(add(neck, sub(joint, neck), 0.3), sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), 0.031 * h + 0.35);
      const low = (angle, t) => trunkAt(m, t, s > 0 ? angle : TAU - angle, 0.75);
      const path = [low(0.62, 0.8), low(0.72, 0.88), top, low(Math.PI - 0.72, 0.89), low(Math.PI - 0.62, 0.8)];
      const on = (t) => {
        const x = Math.min(3.999, Math.max(0, t * 4)), i = Math.floor(x), u = x - i, p = (n) => path[Math.min(4, Math.max(0, n))], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
        return b.map((v, n) => v + 0.5 * u * (c[n] - a[n] + u * (2 * a[n] - 5 * v + 4 * c[n] - d[n] + u * (3 * (v - c[n]) + d[n] - a[n]))));
      };
      const across = unit(sub(joint, neck));
      m.surface(26, 16, (t, angle) => {
        const way = unit(sub(on(Math.min(1, t + 0.02)), on(Math.max(0, t - 0.02)))), side = unit(add(across, way, -(across[0] * way[0] + across[1] * way[1] + across[2] * way[2]))), out = cross(way, side), end = Math.sqrt(Math.max(0.001, Math.min(1, t * 12, (1 - t) * 12)));
        return { at: add(add(on(t), side, Math.cos(angle) * 1.15 * end), out, Math.sin(angle) * 0.3 * end), ...iron(color, cloud(t * 6 + s * 9, 3), 0.25) };
      });
      const strap = m.surfaces.at(-1);
      for (const i of [4, 22]) rivetOn(m, strap, i, 4, color);
    }
  }

  // ---- Shoulders and upper arms ----
  // The plates on the arms are below a cloak, and the round plates on the shoulders lie on it.
  function shoulders(m, color, round) {
    const h = m.size.height;
    for (const s of SIDES) {
      const from = m.surfaces.length, { shoulder, elbow } = m.arms[s], arm = armShape(m, s), ball = shoulderShape(m, s).most * h, way = unit(sub(elbow, shoulder));
      // Plates around the upper arm.
      if (!round) m.limb(arm.joints, [1, 0, 0], (t, angle) => {
        const x = (t - 0.2) / 0.2, end = t < 0.021 || t > 0.779;
        // The plates of a female body follow the slim arm.
        const plateAt = (r) => (m.female ? r + 0.22 + 0.1 * step(0.4, 0.78, t) + 0.12 * tile(x) : Math.max(r + 0.45, ball * 0.74) + 0.3 * tile(x));
        return arm.radius(t, angle).map((r) => (end ? r - 0.2 : r + 0.2 + (plateAt(r) - r - 0.2) * step(0.06, 0.2, t)));
      }, (t, angle) => iron(color, around(angle, t * 7, 1.2, 50 + s), t > 0.779 ? 1 : gapOf((t - 0.2) / 0.2)), null, 26, 64, [0.02, 0.78]);
      if (!round) {
        for (const surface of m.surfaces.slice(from)) surface.arm = true;
        continue;
      }
      // The round plate on the shoulder.
      const outer = unit(sub(shoulder, m.lean([0, 0, m.size.shoulder - 0.02 * h]))), axis = unit(add(add(outer, way, -0.75), [0, 0, 1], 0.25));
      const front = unit(add([1, 0, 0], axis, -axis[0])), side = cross(axis, front), middle = add(shoulder, way, 0.004 * h), R = ball + (m.female ? 0.5 : 0.72);
      m.surface(34, 32, (t, angle) => {
        // From the top over the outer side to the edge, and back on the inner side.
        const OUT = 0.72, share = t < OUT ? t / OUT : 1 - (t - OUT) / (1 - OUT), polar = Math.max(0.01, share * 1.72), r = t < OUT ? R + 0.28 * bump(share, 0.95, 0.06) + 0.1 * bump(share, 0.6, 0.03) : R - 0.4;
        const at = add(add(add(middle, axis, Math.cos(polar) * r), front, Math.cos(angle) * Math.sin(polar) * r), side, Math.sin(angle) * Math.sin(polar) * r);
        return { at, ...iron(color, around(angle, share * 3, 1.3, 70 + s), t < OUT ? 0.7 * bump(share, 0.86, 0.03) + 0.4 * bump(share, 0.66, 0.02) : 1) };
      });
      const dome = m.surfaces.at(-1);
      for (let k = 0; k < 32; k += 4) rivetOn(m, dome, 23, k, color);
      for (const surface of m.surfaces.slice(from)) surface.arm = true;
    }
  }

  // ---- Leggings ----
  function leggings(m, color) {
    const { female } = m, top = waistOf(m) + 0.01;
    // Between the hips there is mail, because it has to move.
    m.surface(24, 44, (share, angle) => {
      const t = top * Math.min(1, share * (24 / 23));
      return { at: trunkAt(m, t, angle, share === 1 ? -0.4 : 0.32, m.size.build), color: mix(color, DARK, 0.25), shine: 0.75 };
    });
    const [low, high] = NV.realTrunk.ends(m.size), places = [];
    for (let i = 0; i <= 24; i++) for (let k = 0; k < 44; k++) places.push(1.6 * Math.min(k, 44 - k) * (TAU / 44) * m.size.trunkUnit * 0.7, 1.6 * top * (i / 24) * (high - low));
    Object.assign(m.surfaces.at(-1), { places, mail: true });
    // On a female body, the hip and the buttock move with the thigh, so they have mail too.
    if (female) {
      hipBand(m, 0.36, 0.055 * m.size.height, { color: mix(color, DARK, 0.25), shine: 0.75 });
      const { points } = m.surfaces.at(-1), spots = points.flatMap((_, i) => [1.6 * Math.min(i % 96, 96 - (i % 96)) * (TAU / 96) * m.size.trunkUnit * 0.7, 1.6 * (8 + Math.floor(i / 96))]);
      Object.assign(m.surfaces.at(-1), { places: spots, mail: true });
    }
    if (female) for (const s of SIDES) {
      const { joints, radius, moved } = haunchShape(m, s), long = joints.slice(1).reduce((sum, p, i) => sum + Math.hypot(...sub(p, joints[i])), 0) / 2, spots = [];
      m.limb(joints, [1, 0, 0], (t, angle) => {
        spots.push(1.6 * Math.min(angle, TAU - angle) * 0.06 * m.size.height, 1.6 * t * long);
        return radius(t, angle).map((r) => r + 0.2);
      }, () => ({ color: mix(color, DARK, 0.25), shine: 0.75 }), moved, 56, 48, [0.02, 1.9]);
      Object.assign(m.surfaces.at(-1), { places: spots, mail: true });
    }
    for (const s of SIDES) {
      const leg = legShape(m, s), look = (seed, gap) => (t, angle) => iron(color, around(angle, t * 8, 1.4, seed + s), gap(t, angle));
      const plate = (from, to, loose, gap, seed, rings) => m.limb(leg.joints, [1, 0, 0], (t, angle) => {
        const end = t < from + 1e-6 || t > to - 1e-6;
        return leg.radius(t, angle).map((r) => (end ? r - 0.3 : r + loose(t, angle)));
      }, look(seed, gap), leg.moved, 32, rings, [from, to]);
      // The plates are as close to the leg as they can be. The calf of a female body is
      // round between a slim knee and a slim ankle, but the two calves never touch.
      const under = female ? 0 : 0.25, ridge = (angle) => Math.exp(-((Math.min(angle, TAU - angle) / 0.3) ** 2)), front = (angle) => 0.5 + 0.5 * Math.cos(angle);
      const calf = (t, angle) => (female ? 0.5 * bump(t, 1.33, 0.17) * (1 - 0.7 * front(angle)) * (1 - 0.8 * Math.max(0, Math.sin(angle) * s)) : 0);
      // On a female body, the upper edge lies on the mail of the hip.
      plate(female ? 0.26 : 0.02, 0.9, (t, angle) => 0.14 + (female ? 0.34 * (1 - step(0.5, 0.75, t)) : 0) + under * (1 - step(0.42, 0.5, t)) + 0.08 * ridge(angle) + 0.08 * bump(t, 0.86, 0.02), (t) => (t > 0.899 ? 1 : 0.5 * bump(t, 0.81, 0.015)), 20, 44);
      plate(1.1, 1.93, (t, angle) => 0.14 + calf(t, angle) + 0.14 * ridge(angle) + 0.1 * bump(t, 1.92, 0.03), (t) => (t > 1.929 ? 1 : 0.5 * Math.max(bump(t, 1.19, 0.015), bump(t, 1.84, 0.015))), 30, 44);
      // The knee: three plates, and the middle one is round.
      plate(0.84, 1.16, (t, angle) => 0.2 + 0.3 * bump(t, 1, 0.08) * front(angle) + 0.1 * ridge(angle) * bump(t, 1, 0.1), (t) => (t > 1.159 || t < 0.841 ? 1 : 0.7 * Math.max(bump(t, 0.92, 0.012), bump(t, 1.08, 0.012))), 40, 48);
    }
  }

  const plate = (...makers) => (m, tint) => forged(m, () => makers.forEach((make) => make(m, rgb(tint ?? IRON))));
  // Full Plate is a breastplate, plates on the arms, and plates on the shoulders.
  NV.realPlate = { forged, iron, rivetOn, straps, upperEdge, armPlates: plate((m, color) => shoulders(m, color, false)) };
  Object.assign(NV.REAL_ART, {
    breastplate: plate(cuirass(null)),
    "breastplate-front": plate(cuirass("front")),
    "breastplate-skirt": plate(cuirass("full")),
    "plate-armour": plate(cuirass(null), (m, color) => shoulders(m, color, false)),
    "plate-armour-front": plate(cuirass("front"), (m, color) => shoulders(m, color, false)),
    "plate-armour-skirt": plate(cuirass("full"), (m, color) => shoulders(m, color, false)),
    "plate-shoulders": plate((m, color) => shoulders(m, color, true)),
    "plate-leggings": plate(leggings),
  });
})((globalThis.NV ??= {}));
