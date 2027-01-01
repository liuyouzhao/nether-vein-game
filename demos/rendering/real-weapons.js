// How the Real adapter draws weapons and shields: plain, old and worn, in the
// natural colours of iron, wood and leather. Lengths are in pixels, and they are
// the same for every body type and Build.
((NV) => {
  const { curve, step, bump, add, sub, unit, cross, dot } = NV.realMath, TAU = 2 * Math.PI;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const IRON = rgb("#74767a"), DARK_IRON = rgb("#45444a"), RUST = rgb("#55402f"), LEATHER = rgb("#3b2a20"), OLD_BLOOD = rgb("#2e1a14");
  const WOOD = rgb("#5c4431"), DARK_WOOD = rgb("#33251c"), YEW = rgb("#4a3022"), STRING = rgb("#8d8068"), FEATHER = rgb("#77736c");

  // The same value from 0 to 1 for the same numbers, and a smooth one between them.
  const chance = (a, b = 0) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  function cloud(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j);
    const row = (k) => chance(i, k) + (chance(i + 1, k) - chance(i, k)) * u;
    return row(j) + (row(j + 1) - row(j)) * v;
  }
  // Dirt, rust and old blood that was never washed off.
  const worn = (color, x, y) => mix(mix(color, RUST, 0.4 * step(0.5, 0.95, 0.65 * cloud(x * 0.8 + 7, y * 0.9) + 0.4 * cloud(x * 2.3, y * 2.1))), OLD_BLOOD, 0.6 * step(0.5, 0.95, 0.7 * cloud(x * 0.45 + 31, y * 0.7 + 5) + 0.45 * cloud(x * 1.7, y * 1.9 + 3)));

  // Positions of a held thing: along it, to the knuckles, and out of the palm.
  function placeOf({ grip, way, along, palm }) {
    const edge = unit(add(along, way, -dot(along, way))), flat = cross(way, edge), side = dot(flat, palm) < 0 ? -1 : 1;
    return (x, y = 0, z = 0) => add(add(add(grip, way, x), edge, y), flat, z * side);
  }
  // A closed tube around a path. radius(t) may give two numbers.
  function tube(m, path, radius, look, rings = 20, sides = 10, up = [0, 0, 1]) {
    m.surface(rings, sides, (t, angle) => {
      const way = unit(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01))));
      const u = unit(add(up, way, -dot(up, way))), v = cross(way, u), r = radius(t), end = Math.sqrt(Math.max(0.0004, Math.min(1, t * 40, (1 - t) * 40)));
      const [a, b] = Array.isArray(r) ? r : [r, r];
      return { at: add(add(path(t), u, Math.cos(angle) * a * end), v, Math.sin(angle) * b * end), ...look(t, angle) };
    });
  }

  // ---- Staff ----
  // How far the staff goes below the hand.
  const STAFF_BELOW = 34;

  // ---- Shield ----
  // It is flat at the top and pointed at the bottom, and strapped to the forearm.
  // The anchor of the shield: how far it is from the arm, and how far its lower end is turned to the
  // outside. It is the same in all Animations, so that the shield only moves with the arm.
  const ANCHOR = { away: { male: 3, female: 4 }, turn: 0.15 };
  const SHIELD = { up: 10.5, down: 15.5, wide: 8.4 }, GAP = rgb("#0f0b09"), CUT_WOOD = rgb("#7d6348");
  const half = (z) => SHIELD.wide * (z > 0 ? 1 : Math.sqrt(Math.max(0, 1 - (-z / SHIELD.down) ** 1.9)));
  const PLANKS = 5, plank = (y) => ((y / SHIELD.wide + 1) / 2) * PLANKS;
  // Cuts from old blows: [side, up, length, angle].
  const CUTS = [[-2.5, 4, 5, 0.9], [3.2, -1.5, 6.5, -0.7], [-1, -7, 4, 0.5], [4.4, 6, 3.2, 1.2]];
  const cut = (y, z) => Math.max(0, ...CUTS.map(([a, b, l, turn]) => {
    const u = (y - a) * Math.cos(turn) + (z - b) * Math.sin(turn), v = (z - b) * Math.cos(turn) - (y - a) * Math.sin(turn);
    return step(0.34, 0.12, Math.abs(v)) * step(l / 2, l / 2 - 0.8, Math.abs(u));
  }));
  // The board: the front goes from one side to the other, and the back returns. Its
  // wood never changes, so it is made once: { y, z, x, color } for every point.
  const BOARD = { rings: 48, sides: 72, front: 54 };
  function boardPoint(ring, k) {
    const { rings, sides, front } = BOARD, t = ring / rings, ahead = k < front, share = ahead ? k / (front - 1) : 1 - (k - front + 0.5) / (sides - front);
    const z = -SHIELD.down + (SHIELD.up + SHIELD.down) * t, y = (share * 2 - 1) * Math.max(0.05, half(z)), p = plank(y), number = Math.floor(p);
    const seam = Math.round(p) % PLANKS ? bump(p - Math.round(p), 0, 0.045) : 0, hit = ahead ? cut(y, z) : 0, grain = cloud(y * 2.6 + number * 9, z * 0.28);
    const base = mix(DARK_WOOD, WOOD, 0.3 + 0.35 * chance(number, 4) + 0.45 * grain), blood = 0.55 * step(0.55, 0.95, 0.7 * cloud(y * 0.3 + 3, z * 0.22 + 8) + 0.4 * cloud(y * 1.3, z * 0.9));
    const color = mix(mix(mix(base, OLD_BLOOD, blood), GAP, seam * 0.85), CUT_WOOD, hit * 0.55), end = ring === 0 || ring === rings ? 0.5 : 1;
    return { y, z, x: ahead ? 0.35 * end - seam * 0.12 - hit * 0.2 : -0.35 * end, color };
  }
  let board = null;
  function placeShield(m, s, bend = 0.032) {
    const { elbow, wrist } = m.arms[s], { flat: lying = m.pose.lying } = m.pose, middle = add(elbow, sub(wrist, elbow), 0.62);
    // It faces to the outside of the forearm, and it stays upright.
    const forearm = unit(sub(wrist, elbow)), upright = unit(mix(m.direction([0.05 - 0.4 * ANCHOR.turn, -s * ANCHOR.turn, 1]), [0, 0, 1], lying));
    const outside = m.direction([0.4, s, 0]), { faces } = m.pose, wanted = faces ? unit([faces[0], faces[1] * s, 0]) : unit(add(outside, forearm, -0.75 * dot(outside, forearm)));
    const sky = m.pose.flat ? [Math.sin(m.pose.fall), 0, Math.cos(m.pose.fall)] : [-m.pose.ground, 0, 0], turned = mix(wanted, sky, lying), out = unit(add(turned, upright, -dot(turned, upright))), side = cross(upright, out);
    // Far enough from the arm of every Build.
    // On the ground the anchor is close to the arm.
    const anchor = ANCHOR.away[m.female ? "female" : "male"] * (1 - Math.min(1, Math.max(0, lying)));
    let away = curve(m.size.limbs.arm, 1.3) * curve(m.size.build.arm, 1.3) * m.size.height + 1.3 + anchor;
    // While a body falls, the arm is no longer along the board. Then the board
    // is so far away that the whole forearm and the hand are behind it.
    if (m.pose.flat || (m.pose.ground > 0 && m.pose.fall)) {
      const { along, palm } = m.palms[s], h = m.size.height, thick = away - 1.3 - anchor, behind = (p, r) => dot(sub(p, middle), out) + (Math.abs(dot(sub(p, middle), side)) + r) ** 2 * 0.032 + r;
      const needed = Math.max(...[0.3, 0.6, 0.8, 1].map((t) => behind(add(elbow, sub(wrist, elbow), t), thick)), ...[0.02, 0.05, 0.08, 0.1].map((d) => behind(add(add(wrist, along, d * h), palm, 0.01 * h), 0.026 * h)));
      away += Math.max(0, needed + 1 - away) * (m.pose.flat ?? Math.min(1, -m.pose.fall / 0.3));
    }
    // y: to the side, z: up. The board is curved around the arm.
    const at = (y, z, x = 0) => add(add(add(middle, out, away + x - y * y * bend), side, y), upright, z);
    return { at, out, elbow, wrist, forearm, middle, side, upright };
  }
  // The straps around the forearm, and what is between them and the board: a wooden bar on the back of the board, and a
  // block from it to the arm. low is how far down the board goes, and deep(y, z) where its back is.
  function straps(m, { at, out, elbow, wrist, forearm, middle, side, upright }, { low = 12, deep = () => 0 } = {}) {
    const foot = (t) => { const d = sub(add(elbow, sub(wrist, elbow), t), middle), y = Math.max(-5, Math.min(5, dot(d, side))), z = Math.max(-low, Math.min(low, dot(d, upright))); return [y, z]; };
    const ends = [foot(0.22), foot(0.98)], bar = (t) => { const [y, z] = mix(ends[0], ends[1], t); return at(y, z, -0.55 + deep(y, z)); };
    if (Math.hypot(...sub(ends[0], ends[1])) > 1) tube(m, bar, (t) => 0.85 * Math.min(1, 0.3 + 8 * t, 0.3 + 8 * (1 - t)), (t, a) => ({ color: mix(DARK_WOOD, WOOD, 0.25 + 0.3 * cloud(t * 9, Math.cos(a) * 2)), shine: 0.1 }), 20, 10, out);
    // One flat block of wood with leather on it fills the space between the arm and the board.
    const c = add(elbow, sub(wrist, elbow), 0.61), half = Math.hypot(...sub(wrist, elbow)) * 0.3;
    m.surface(14, 40, (t, angle) => {
      const u = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.45, v = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.45, x = 0.61 + (u * half * (0.86 + 0.3 * t)) / (half / 0.3), [y, z] = foot(x), a = add(elbow, sub(wrist, elbow), x), end = at(y, z, -0.3 + deep(y, z));
      const across = unit(cross(forearm, out)), seam = 0.45 * bump(Math.abs(u), 0.8, 0.07);
      return { at: add(mix(a, end, t), across, v * (1.15 + 0.5 * t)), color: mix(mix(LEATHER, [0, 0, 0], 0.2 + 0.3 * cloud(u * 3 + 5, t * 4 + v)), [0, 0, 0], seam), shine: 0.15 };
    });

    for (const place of [0.4, 0.82]) {
      const c = add(elbow, sub(wrist, elbow), place), r = curve(m.size.limbs.arm, 1 + place) * curve(m.size.build.arm, 1 + place) * m.size.height + 0.18;
      const u = unit(add(out, forearm, -dot(out, forearm))), v = cross(forearm, u);
      m.surface(6, 16, (t, angle) => {
        const grow = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))) ** 0.4, long = Math.cos(angle) > 0 ? 1 + (Math.cos(angle) * 1.2) / r : 1;
        return { at: add(add(add(c, forearm, (t - 0.5) * 1.5), u, Math.cos(angle) * r * grow * long), v, Math.sin(angle) * r * grow), color: LEATHER, shine: 0.2 };
      });
    }
  }
  // ---- Arrow ----
  // on(x) is a place on it, x from its end. u and v are across it.
  const ARROW = 27;
  function drawArrow(m, on, direction, u, v, way) {
    tube(m, (t) => on(t * ARROW), () => 0.24, (t) => ({ color: mix(WOOD, DARK_WOOD, 0.5 * cloud(t * 12, 1)), shine: 0.1 }), 16, 8, way);
    m.surface(10, 8, (t, angle) => {
      const r = t < 0.35 ? 0.3 + t * 1.2 : 0.72 * ((1 - t) / 0.65) + 0.01;
      return { at: add(add(on(ARROW - 0.6 + t * 3.2), u, Math.cos(angle) * r), v, Math.sin(angle) * r * 0.4), color: worn(IRON, t * 4, 6), shine: 1 };
    });
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.5, w = add(u.map((x) => x * Math.cos(a)), v, Math.sin(a)), n = cross(direction, w);
      m.surface(8, 8, (t, angle) => {
        const high = 0.95 * step(0, 0.6, t) * step(1, 0.93, t) + 0.05;
        return { at: add(add(on(5.4 - t * 4.2), w, 0.15 + (0.5 + 0.5 * Math.cos(angle)) * high), n, Math.sin(angle) * 0.07), color: mix(FEATHER, DARK_IRON, 0.5 * chance(Math.round(t * 8), i)), shine: 0 };
      });
    }
  }
  // In the hand, it is held close to its feathers, with the point down. While a bow shoots, the bow draws it.
  function arrow(m, s) {
    const palm = m.palms[s];
    if (!palm.way || m.figure.animation === "bowShoot") return;
    const direction = NV.downward(palm, m.pose), u = unit(add(palm.along, direction, -dot(palm.along, direction))), v = cross(direction, u);
    drawArrow(m, (x) => add(palm.grip, direction, x - 9), direction, u, v, u);
  }

  // ---- Bow ----
  // high is half its length, and back how far its ends turn to the front again. A metal bow is flat, with a thick middle.
  // The limbs and everything else are two pictures. The first bow is only one picture.
  const BOWS = { bow: { high: 27.5, depth: 4.6, parts: true }, "short-bow": { high: 19, depth: 4.4, back: 3.4, parts: true }, "metal-short-bow": { high: 18.5, depth: 5, back: 4.4, parts: true, metal: true }, "metal-long-bow": { high: 27, depth: 5.4, back: 3.6, parts: true, metal: true }, "demon-hunters-bow": { high: 28.5, depth: 6, back: 5.4, parts: true, silver: true } };
  // How far a bow turns around the hand, seen from above, so that its lower half is beside the hip.
  const BOW_OUT = { male: 0.314, female: 0.454 };
  function bow(m, s, { high: BOW, depth, back: turnedBack = 0, parts = false, metal = false } = BOWS.bow, part = null, tint = null) {
    const palm = m.palms[s];
    if (!palm.way) return;
    const { grip } = palm, other = m.palms[-s].grip, { arrow, bowOut = 0 } = m.pose, angle = -s * bowOut * BOW_OUT[m.female ? "female" : "male"];
    const turned = ([f, r, z]) => (angle ? [f * Math.cos(angle) - r * Math.sin(angle), r * Math.cos(angle) + f * Math.sin(angle), z] : [f, r, z]), way = turned(palm.way), along = turned(palm.along);
    // The bow and its string are in one plane. The string is on the side of the body.
    const back = arrow ? sub(other, grip) : along.map((v) => -v), belly = unit(add(back, way, -dot(back, way))), flat = cross(way, belly);
    const at = (x, y = 0, z = 0) => add(add(add(grip, way, x), belly, y), flat, z);
    const REST = depth, drawn = arrow ? Math.max(REST, dot(back, belly)) : REST, pulled = Math.max(0, drawn - REST) / 20;
    // A drawn bow is more curved, so its ends come closer to each other.
    const tip = depth + 6.5 * pulled, high = BOW - 2.6 * pulled;
    const limb = (x) => at(x * high, (tip + turnedBack) * Math.abs(x) ** 1.9 - turnedBack * 1.0 * step(0.62, 1.02, Math.abs(x)));
    if (parts && part === "limbs") {
      const color = rgb(tint);
      tube(m, (t) => limb(t * 2 - 1), (t) => {
        const x = Math.abs(t * 2 - 1);
        return metal ? [0.5 - 0.22 * x + 0.35 * bump(x, 0.13, 0.05) + 0.24 * bump(x, 0.97, 0.03), 1.05 - 0.6 * x + 0.3 * bump(x, 0.13, 0.05)] : [0.62 - 0.32 * x + 0.16 * bump(x, 0.96, 0.03), 0.8 - 0.42 * x];
      }, (t, angle) => {
        const x = Math.abs(t * 2 - 1), edge = metal ? 0.22 * step(0.7, 0.95, Math.abs(Math.sin(angle))) : 0, band = metal ? bump(x, 0.2, 0.01) + bump(x, 0.62, 0.01) : 0.7 * bump(x, 0.3, 0.012) + 0.7 * bump(x, 0.8, 0.012);
        return { color: mix(mix(mix(color, [0, 0, 0], metal ? 0.14 + 0.25 * cloud(t * 20, angle) : 0.1 + 0.4 * cloud(t * 26, angle * 1.6)), [1, 1, 1], edge), [0, 0, 0], 0.55 * Math.min(1, band)), shine: metal ? 1.1 : 0.18 };
      }, 90, 14, belly);
      return;
    }
    // Blades of silver on the outer side of both limbs, like the feathers of a wing, and a point at each end.
    if (part === "silver") {
      const color = rgb(tint), look = (t, a) => ({ color: mix(mix(color, [0, 0, 0], 0.05 + 0.22 * cloud(t * 12, a * 2)), [1, 1, 1], 0.3 * step(0.7, 1, Math.abs(Math.cos(a)))), shine: 1.1 }), out = (p, x, far) => add(add(p, belly, -far), way, x);
      for (const e of [1, -1]) {
        for (const [from, long, far] of [[0.13, 11, 3.2], [0.22, 10, 3.7], [0.31, 8.6, 3.7], [0.4, 6.6, 3.2]]) tube(m, (t) => { const q = Math.min(1, Math.max(0, t)), p = limb(e * from), to = limb(e * (from + long / high)); return add(out(add(p, sub(to, p), q), 0, 0), belly, -0.5 - far * Math.sin(q * 1.9) * 0.62 * q ** 0.5); }, (t) => [0.95 * Math.sin(Math.PI * Math.min(0.98, 0.3 + 0.68 * t)) + 0.04, 0.26], look, 34, 12, belly);
        tube(m, (t) => add(limb(e * (0.93 + 0.07 * t)), way, e * 3.6 * Math.max(0, t) ** 1.5), (t) => [0.3 * (1 - t) + 0.04, 0.78 * (1 - t) ** 0.8 + 0.04], look, 24, 12, belly);
        for (const x of [0.115, 0.5, 0.72]) tube(m, (t) => limb(e * (x + 0.022 * t)), () => [0.74, 0.9], look, 6, 14, belly);
      }
      return;
    }
    if (!parts) tube(m, (t) => limb(t * 2 - 1), (t) => {
      const x = Math.abs(t * 2 - 1);
      return [0.62 - 0.36 * x, 0.72 - 0.42 * x];
    }, (t, angle) => ({ color: mix(YEW, DARK_WOOD, 0.7 * cloud(t * 26, angle * 1.6)), shine: 0.18 }), 60, 10, belly);
    tube(m, (t) => limb((t - 0.5) * (parts ? 5.5 / BOW : 0.2)), (t) => (metal ? 0.98 : 0.78) + 0.04 * Math.sin(t * 40), (t) => ({ color: mix(LEATHER, DARK_WOOD, 0.4 + 0.4 * Math.sin(t * 40)), shine: 0.15 }), 26, 10, belly);
    const nock = arrow ? other : at(0, REST);
    for (const end of [-1, 1]) tube(m, (t) => add(limb(end * 0.985), sub(nock, limb(end * 0.985)), t), () => 0.13, () => ({ color: STRING, shine: 0 }), 12, 6, flat);
    if (!arrow) return;
    // The arrow lies on the hand that holds the bow.
    const rest = add(at(1.9), flat, -0.6), direction = unit(sub(rest, nock)), u = unit(add(way, direction, -dot(way, direction))), v = cross(direction, u);
    const on = (x) => add(nock, direction, x);
    drawArrow(m, on, direction, u, v, way);
  }

  // Thin things keep their sharp edges.
  const held = (draw) => (m, tint, slot) => {
    m.fine = true;
    draw(m, slot === "offHand" ? -1 : 1);
    m.fine = false;
  };
  Object.assign(NV.REAL_ART, {
    arrow: held(arrow),
  });
  for (const name in BOWS) if (BOWS[name].parts) for (const part of ["limbs", "string", ...(BOWS[name].silver ? ["silver"] : [])])
    NV.REAL_ART[part === "limbs" ? name : `${name}-${part}`] = (m, tint, slot) => {
      m.fine = true;
      bow(m, slot === "offHand" ? -1 : 1, BOWS[name], part, tint);
      m.fine = false;
    };
  Object.assign(NV, { STAFF_BELOW, placeShield, shieldStraps: straps, heldTube: tube });
})((globalThis.NV ??= {}));
