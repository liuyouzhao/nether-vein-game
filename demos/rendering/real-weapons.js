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

  // ---- Swords ----
  // from and to: where the blade begins and ends. The grip goes back to pommel.
  function sword(m, s, { from, to, wide, thick, guard, pommel, fuller }) {
    const palm = m.palms[s];
    if (!palm.way) return;
    const at = placeOf(palm), up = sub(at(0, 0, 1), at(0));
    const length = to - from, point = 0.86;
    m.surface(Math.round(length * 2.2), 16, (t, angle) => {
      const x = from + length * t, c = Math.cos(angle), n = Math.sin(angle);
      // Small nicks in both edges.
      const nick = chance(Math.round(x * 2.2), c > 0 ? 1 : 2) > 0.86 ? 0.16 : 0;
      const slim = (t < point ? 1 - 0.22 * t : (1 - 0.22 * point) * (1 - ((t - point) / (1 - point)) ** 1.6)) + 0.002;
      const y = Math.sign(c) * Math.abs(c) ** 0.8 * (wide * slim - nick * Math.abs(c) ** 6);
      const groove = fuller * bump(c, 0, 0.3) * step(0.62, 0.5, t), z = n * thick * Math.max(0.05, slim) * (1 - groove);
      const edge = step(0.75, 0.95, Math.abs(c)), base = mix(mix(DARK_IRON, IRON, 0.65), IRON.map((v) => v * 1.25), edge);
      return { at: at(x, y, z), color: worn(mix(base, DARK_IRON, groove * 0.9), x, y * 0.8 + (n > 0 ? 0 : 9)), shine: 1.3 };
    });
    // A straight bar as the guard.
    tube(m, (t) => at(from, (t - 0.5) * 2 * guard), (t) => 0.42 + 0.14 * Math.abs(t - 0.5), (t) => ({ color: worn(DARK_IRON, t * 9, 3), shine: 0.8 }), 14, 10, up);
    // Leather strips around the grip.
    tube(m, (t) => at(pommel + (from - pommel) * t), (t) => 0.4 + 0.035 * Math.sin(t * (from - pommel) * 7), (t) => ({ color: mix(LEATHER, DARK_WOOD, 0.5 + 0.5 * Math.sin(t * (from - pommel) * 7)), shine: 0.15 }), 34, 10, up);
    const ball = guard * 0.21 + 0.18;
    m.surface(10, 12, (t, angle) => {
      const r = Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) * ball;
      return { at: at(pommel - ball * 0.6 - Math.cos(Math.PI * t) * ball, Math.cos(angle) * r, Math.sin(angle) * r * 0.8), color: worn(DARK_IRON, t * 3, angle), shine: 0.9 };
    });
  }

  // ---- Staff ----
  // How far the staff goes below the hand.
  const STAFF_BELOW = 34, STAFF_ABOVE = 29;
  function staff(m, s) {
    const palm = m.palms[s];
    if (!palm.way) return;
    const at = placeOf(palm), length = STAFF_ABOVE + STAFF_BELOW;
    // It is a little crooked, but straight in the hand.
    const bent = (x) => (1 - bump(x, 0, 6)) * step(-STAFF_BELOW, -20, x);
    const middle = (x) => at(x, (0.55 * Math.sin(x * 0.19 + 1) + 0.25 * Math.sin(x * 0.47)) * bent(x), 0.45 * Math.sin(x * 0.23) * bent(x));
    const KNOTS = [-23, -11.5, 9, 17.5];
    m.surface(96, 12, (t, angle) => {
      const x = t * length - STAFF_BELOW, knot = KNOTS.reduce((sum, k, i) => sum + bump(x, k, 0.8) * (0.5 + 0.5 * Math.cos(angle - i * 2.1)), 0);
      // The upper end is a gnarled root.
      const root = 1.25 * bump(x, STAFF_ABOVE - 2.6, 2.3) * (0.8 + 0.3 * Math.sin(angle * 3 + x * 0.9)), end = Math.sqrt(Math.max(0.0004, Math.min(1, t * 60, (1 - t) * 22)));
      const r = (0.52 + 0.1 * t + 0.28 * knot + root) * end, c = middle(x), grain = cloud(x * 0.35, angle * 2.2);
      const y = sub(at(0, Math.cos(angle) * r, Math.sin(angle) * r), at(0));
      return { at: add(c, y), color: mix(mix(DARK_WOOD, WOOD, 0.2 + 0.75 * grain), DARK_WOOD, 0.6 * Math.min(1, knot + root * 0.4 * (1 - grain))), shine: 0.12 };
    });
    // A leather cord below the root.
    for (let i = 0; i < 4; i++) {
      const x = STAFF_ABOVE - 7.6 + i * 0.62;
      m.surface(4, 12, (t, angle) => {
        const r = 0.72 + 0.16 * Math.sin(Math.PI * t);
        return { at: add(middle(x + (t - 0.5) * 0.6), sub(at(0, Math.cos(angle) * r, Math.sin(angle) * r), at(0))), color: LEATHER, shine: 0.2 };
      });
    }
  }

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
  function shield(m, s) {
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
    const at = (y, z, x = 0) => add(add(add(middle, out, away + x - y * y * 0.032), side, y), upright, z);
    const { rings, sides } = BOARD;
    board ??= Array.from({ length: (rings + 1) * sides }, (_, i) => boardPoint(Math.floor(i / sides), i % sides));
    m.surface(rings, sides, (t, angle) => {
      const { y, z, x, color } = board[Math.round(t * rings) * sides + Math.round((angle / TAU) * sides)];
      return { at: at(y, z, x), color, shine: 0.1 };
    });
    // The rough iron rim, once around: over the top, and down both sides.
    const OUTLINE = [];
    for (let i = 0; i <= 12; i++) OUTLINE.push([-SHIELD.wide + (i / 12) * 2 * SHIELD.wide, SHIELD.up]);
    for (let i = 1; i <= 5; i++) OUTLINE.push([SHIELD.wide, SHIELD.up * (1 - i / 5)]);
    for (let i = 1; i <= 36; i++) {
      const a = (i / 36) * Math.PI, z = -SHIELD.down * Math.sin(a);
      OUTLINE.push([Math.sign(Math.cos(a)) * half(z), z]);
    }
    for (let i = 1; i <= 5; i++) OUTLINE.push([-SHIELD.wide, (SHIELD.up * i) / 5]);
    const n = OUTLINE.length - 1, rim = (t) => {
      const x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), [y, z] = mix(OUTLINE[i], OUTLINE[i + 1], x - i);
      return at(y, z);
    };
    tube(m, rim, (t) => 0.62 + 0.09 * chance(Math.round(t * n), 7), (t) => ({ color: worn(DARK_IRON, t * 40, 2), shine: 0.7 }), n * 2, 8, out);
    // Rivets.
    for (const [y, z] of [[-6.6, 8.6], [0, 8.8], [6.6, 8.6], [-6.9, 0], [6.9, 0], [-4.8, -8.6], [4.8, -8.6], [0, 0]]) {
      const r = y || z ? 0.62 : 1.5;
      m.surface(6, 10, (t, angle) => {
        const a = Math.max(0.02, Math.min(0.98, t)) * Math.PI;
        return { at: at(y + Math.sin(a) * Math.cos(angle) * r, z + Math.sin(a) * Math.sin(angle) * r, 0.3 - Math.cos(a) * r * 0.6), color: worn(IRON, y + t, z), shine: 0.9 };
      });
    }
    // The straps around the forearm.
    for (const place of [0.4, 0.82]) {
      const c = add(elbow, sub(wrist, elbow), place), r = curve(m.size.limbs.arm, 1 + place) * curve(m.size.build.arm, 1 + place) * m.size.height + 0.18;
      const u = unit(add(out, forearm, -dot(out, forearm))), v = cross(forearm, u);
      m.surface(6, 16, (t, angle) => {
        const grow = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))) ** 0.4, long = Math.cos(angle) > 0 ? 1 + (Math.cos(angle) * 1.2) / r : 1;
        return { at: add(add(add(c, forearm, (t - 0.5) * 1.5), u, Math.cos(angle) * r * grow * long), v, Math.sin(angle) * r * grow), color: LEATHER, shine: 0.2 };
      });
    }
  }

  // ---- Bow ----
  const BOW = 27.5; // Half its length.
  // How far a bow turns around the hand, seen from above, so that its lower half is beside the hip.
  const BOW_OUT = { male: 0.314, female: 0.454 };
  function bow(m, s) {
    const palm = m.palms[s];
    if (!palm.way) return;
    const { grip } = palm, other = m.palms[-s].grip, { arrow, bowOut = 0 } = m.pose, angle = -s * bowOut * BOW_OUT[m.female ? "female" : "male"];
    const turned = ([f, r, z]) => (angle ? [f * Math.cos(angle) - r * Math.sin(angle), r * Math.cos(angle) + f * Math.sin(angle), z] : [f, r, z]), way = turned(palm.way), along = turned(palm.along);
    // The bow and its string are in one plane. The string is on the side of the body.
    const back = arrow ? sub(other, grip) : along.map((v) => -v), belly = unit(add(back, way, -dot(back, way))), flat = cross(way, belly);
    const at = (x, y = 0, z = 0) => add(add(add(grip, way, x), belly, y), flat, z);
    const REST = 4.6, drawn = arrow ? Math.max(REST, dot(back, belly)) : REST, pulled = Math.max(0, drawn - REST) / 20;
    // A drawn bow is more curved, so its ends come closer to each other.
    const tip = 4.6 + 6.5 * pulled, high = BOW - 2.6 * pulled;
    const limb = (x) => at(x * high, tip * Math.abs(x) ** 1.9);
    tube(m, (t) => limb(t * 2 - 1), (t) => {
      const x = Math.abs(t * 2 - 1);
      return [0.62 - 0.36 * x, 0.72 - 0.42 * x];
    }, (t, angle) => ({ color: mix(YEW, DARK_WOOD, 0.7 * cloud(t * 26, angle * 1.6)), shine: 0.18 }), 60, 10, belly);
    tube(m, (t) => limb((t - 0.5) * 0.2), (t) => 0.78 + 0.04 * Math.sin(t * 40), (t) => ({ color: mix(LEATHER, DARK_WOOD, 0.4 + 0.4 * Math.sin(t * 40)), shine: 0.15 }), 26, 10, belly);
    const nock = arrow ? other : at(0, REST);
    for (const end of [-1, 1]) tube(m, (t) => add(limb(end * 0.985), sub(nock, limb(end * 0.985)), t), () => 0.13, () => ({ color: STRING, shine: 0 }), 12, 6, flat);
    if (!arrow) return;
    // The arrow lies on the hand that holds the bow.
    const rest = add(at(1.9), flat, -0.6), direction = unit(sub(rest, nock)), ARROW = 27, u = unit(add(way, direction, -dot(way, direction))), v = cross(direction, u);
    const on = (x) => add(nock, direction, x);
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

  // Thin things keep their sharp edges.
  const held = (draw) => (m, tint, slot) => {
    m.fine = true;
    draw(m, slot === "offHand" ? -1 : 1);
    m.fine = false;
  };
  Object.assign(NV.REAL_ART, {
    sword: held((m, s) => sword(m, s, { from: 2.3, to: 23, wide: 1.45, thick: 0.4, guard: 3.6, pommel: -2.6, fuller: 0.55 })),
    "two-handed-sword": held((m, s) => sword(m, s, { from: 2.4, to: 41, wide: 1.75, thick: 0.46, guard: 6.2, pommel: -7.4, fuller: 0.6 })),
    staff: held(staff),
    shield: held(shield),
    bow: held(bow),
  });
  Object.assign(NV, { STAFF_BELOW });
})((globalThis.NV ??= {}));
