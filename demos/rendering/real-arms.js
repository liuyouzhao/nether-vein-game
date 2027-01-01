// How the many weapons are drawn. Almost every weapon has two pictures: its metal, and its handle, so that both have a
// colour of their own. Lengths are in pixels, and they are the same for every body type and Build. The hand is at 0.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), BLACK = [0, 0, 0];
  const pow = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  const ends = (t, a = 40, b = a) => Math.sqrt(Math.max(0.0004, Math.min(1, t * a, (1 - t) * b)));

  // The way of a blade that is held with its point down. In a blow the hand turns to the front, and then the point would turn to
  // the body. So it always stays close to down, and a little to the front.
  const FRONT = unit([0.36, 0, -1]), MOST = 0.26;
  function downward({ way }, { lying = 0, ground = 0, fall = 0 }) {
    const free = way.map((v) => -v), c = Math.max(-1, Math.min(1, dot(free, FRONT))), angle = Math.acos(c), most = MOST + (fall ? Math.PI * Math.min(1, Math.max(lying, ground, Math.abs(fall))) : 0);
    let to = free;
    if (angle > most) to = add(FRONT.map((v) => v * Math.cos(most)), unit(add(free, FRONT, -c)), Math.sin(most));
    return unit(to);
  }

  NV.downward = downward;
  NV.handTools = (...all) => tools(...all);

  // The way to the edge of a broad weapon. In the hand of a body on the ground, the weapon turns until it lies on its flat side.
  function lying(m, s, way, edge) {
    if (!m.pose.fall) return edge;
    const from = m.fall(m.palms[s].grip), world = (v) => sub(m.fall(add(add(m.palms[s].grip, [0, 0, 0]), v)), from), much = step(16, 6, from[2]);
    const w = world(way), long = Math.hypot(w[0], w[1]); if (!much || long < 0.2) return edge;
    const old = world(edge), level = [-w[1] / long, w[0] / long, 0], side = dot(old, level) < 0 ? -1 : 1, to = unit(add(old.map((v) => v * (1 - much)), level, side * much));
    const back = sub(m.unfall(add(from, to)), m.unfall(from));
    return unit(add(back, way, -dot(back, way)));
  }

  // Everything that a weapon needs to draw itself: at(x, y, z) is along it, to the knuckles, and out of the palm.
  // twist turns the thing around its own axis.
  function tools(m, s, tint, down, lies = false, twist = 0) {
    const { grip, way: up, along, palm } = m.palms[s], color = rgb(tint), way = typeof down === "function" ? down(m.palms[s], m.pose, m) : down ? downward(m.palms[s], m.pose) : up;
    const to = Math.abs(dot(along, way)) > 0.999 ? palm : along, edge = lies ? lying(m, s, way, unit(add(to, way, -dot(to, way)))) : unit(add(to, way, -dot(to, way))), flat = cross(way, edge), side = dot(flat, palm) < 0 ? -1 : 1;
    const C = Math.cos(twist), S = Math.sin(twist), at = (x, y = 0, z = 0) => add(add(add(grip, way, x), edge, y * C - z * S), flat, (z * C + y * S) * side);
    // Worn metal: bright at an edge, dark in a hollow place, with old stains.
    const metal = (x, y, { bright = 0, dark = 0 } = {}) => {
      const stain = step(0.5, 0.95, 0.65 * cloud(x * 0.8 + 7, y * 0.9) + 0.4 * cloud(x * 2.3, y * 2.1));
      return { color: mix(mix(mix(color, BLACK, 0.16), [1, 1, 1], 0.22 * bright), BLACK, Math.min(0.85, 0.32 * stain + 0.6 * dark)), shine: 1.1 };
    };
    const wood = (x, a) => ({ color: mix(color, BLACK, 0.12 + 0.4 * cloud(x * 0.35 + 3, a * 2.2)), shine: 0.12 });
    // Strips of leather, or crossed bands when it is a samurai handle.
    const wrap = (x, a) => ({ color: mix(color, BLACK, 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(x * 7))), shine: 0.15 });
    const bands = (x, a) => ({ color: mix(color, BLACK, 0.12 + 0.62 * step(0.35, 0.75, Math.sin(x * 4.2 + a * 2) * Math.sin(x * 4.2 - a * 2) + 0.35)), shine: 0.12 });

    // A bar along the weapon. r(x) is [to the knuckles, out of the palm]. A low power has corners.
    const bar = (from, to, r, look, { rings = 24, sides = 14, power = 1, sharp = 40, mid = () => [0, 0] } = {}) => m.surface(rings, sides, (t, a) => {
      const x = from + (to - from) * t, [y, z] = [r(x)].flat().length > 1 ? r(x) : [r(x), r(x)].flat(), e = ends(t, sharp), c = mid(x);
      return { at: at(x, c[0] + pow(Math.cos(a), power) * y * e, c[1] + pow(Math.sin(a), power) * z * e), ...look(x, a) };
    });
    // A bar across the weapon, at x: from one side to the other.
    const across = (x, from, to, r, look, { rings = 20, sides = 14, power = 1, sharp = 40, bend = () => 0 } = {}) => m.surface(rings, sides, (t, a) => {
      const y = from + (to - from) * t, [h, z] = [r(y)].flat().length > 1 ? r(y) : [r(y), r(y)].flat(), e = ends(t, sharp);
      return { at: at(x + bend(y) + pow(Math.cos(a), power) * h * e, y, pow(Math.sin(a), power) * z * e), ...look(y, a) };
    });
    const ball = (x, r, long = 1, flatter = 1) => m.surface(12, 14, (t, a) => {
      const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), q = Math.sin(b) * r;
      return { at: at(x - Math.cos(b) * r * long, Math.cos(a) * q, Math.sin(a) * q * flatter), ...metal(t * 3, a) };
    });
    // A thick wire along a path of [x, y, z]. A closed one has no ends.
    const wire = (path, r, look, { rings = 40, sides = 12, closed = false } = {}) => m.surface(rings, sides, (t, a) => {
      const p = path(t), way1 = unit(sub(path(t + 0.01), path(t - 0.01))), u = unit(Math.abs(way1[2]) < 0.9 ? cross(way1, [0, 0, 1]) : cross(way1, [0, 1, 0])), v = cross(way1, u), q = r(t) * (closed ? 1 : ends(t));
      return { at: at(...add(add(p, u, Math.cos(a) * q), v, Math.sin(a) * q)), ...look(p[0] + p[1], a) };
    });
    // A blade around a path [x, y]. front and back are how wide it is on both sides. It has a groove along its middle, or
    // close to the back when it has only one edge: at is its place from the back (0) to the edge (1), and till its end.
    const blade = (path, front, back, { thick = 0.36, groove = 1, till = 0.74, rings = 56, middle = null, broad = 0.15 } = {}) => m.surface(rings, 60, (t, a) => {
      const centre = middle ?? (front(0) === back(0) ? 0.5 : 0.3);
      const p = path(t).map((v, i) => (i ? v - (front(0) - back(0)) / 2 : v)), q = path(Math.min(1, t + 0.01)), o = path(Math.max(0, t - 0.01)), l = Math.hypot(q[0] - o[0], q[1] - o[1]), n = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l];
      const c = Math.cos(a), sharp = c > 0 || back(t) === front(t), y = pow(c, 0.8) * (c > 0 ? front(t) : back(t)), share = (y + back(t)) / (front(t) + back(t)), far = Math.abs(share - centre);
      const long = groove * step(0.015, 0.03, t) * step(till, till - 0.04, t), hollow = long * step(broad, broad * 0.6, far), lip = long * bump(far, broad * 1.25, 0.035);
      const z = Math.sin(a) * thick * Math.min(1, 0.08 + (front(t) + back(t)) * 0.8) * (1 - 0.72 * hollow + 0.08 * lip) * (sharp ? 1 : 1.15), e = t === 0 || t === 1 ? 0.05 : 1;
      return { at: at(p[0] + n[0] * y * e, p[1] + n[1] * y * e, z * e), ...metal(p[0], p[1] + y * 0.8 + (Math.sin(a) > 0 ? 0 : 9), { bright: Math.max(0.8 * lip, sharp ? step(0.7, 0.93, Math.abs(c)) : 0), dark: 0.6 * hollow }) };
    });
    // The head of an axe, from the shaft at x to its edge at y = deep. half(t) is half of its height, and round how curved the edge is.
    const axeHead = (x, deep, half, { round = 1, thick = 0.75, slope = 0, s: way1 = 1 } = {}) => m.surface(26, 28, (t, a) => {
      const c = pow(Math.cos(a), 0.7), h = half(t), y = 0.3 + (deep - 0.3) * t - round * c * c * t * t;
      return { at: at(x + c * h + slope * t, y * way1, pow(Math.sin(a), 0.7) * thick * (1 - 0.93 * t ** 0.8) * (t === 1 ? 0.2 : 1)), ...metal(c * h, y * 1.2, { bright: step(0.84, 0.9, t), dark: 0.5 * bump(t, 0.82, 0.03) }) };
    });
    return { m, at, metal, wood, wrap, bands, wire, bar, across, ball, blade, axeHead, color };
  }

  const straight = (from, to) => (t) => [from + (to - from) * t, 0];
  // Bends to the back, more and more.
  const bent = (from, to, high, power = 2) => (t) => [from + (to - from) * t, -high * t ** power];
  // Narrower to the point, which begins at the share p.
  const pointed = (wide, taper, p, power = 1.6) => (t) => wide * (t < p ? 1 - taper * t : (1 - taper * p) * Math.max(0, 1 - ((t - p) / (1 - p)) ** power)) + 0.004;

  // Every weapon: metal and handle draw its two pictures. down: it is held with its point down.
  const guard = (k, x, half, thick = 0.42) => k.across(x, -half, half, (y) => thick + 0.1 * Math.abs(y / half), k.metal);
  const grip = (from, to = 2.4, look = "wrap", r = 0.42) => (k) => k.bar(from, to, (x) => [r + 0.035 * Math.sin(x * 7), (r + 0.035 * Math.sin(x * 7)) * 0.9], k[look], { rings: 34 });
  const samuraiGrip = (from) => (k) => k.bar(from, 2.3, () => [0.56, 0.42], k.bands, { rings: 40, sides: 20 });
  const tsuba = (k, r, power = 1) => { k.bar(2.2, 2.62, () => [r, r * 0.92], k.metal, { rings: 4, sides: 24, power, sharp: 8 }); k.bar(2.6, 3.3, () => [0.66, 0.34], k.metal, { rings: 5 }); };
  const cap = (k, x) => k.bar(x - 0.35, x + 0.25, () => [0.62, 0.48], k.metal, { rings: 6, sharp: 6 });
  const shaft = (from, to, r = 0.55) => (k) => { k.bar(from, to, (x) => r + 0.05 * Math.sin(x * 0.7) + 0.1 * bump(x, from, 1.2), k.wood, { rings: 50, sides: 12 }); };
  const single = (wide, p, power = 2) => [pointed(wide, 0.12, p, power), (t) => 0.3 * wide * (t > 0.985 ? 0.05 : 1)];

  const ARMS = {
    dagger: { down: true, handle: grip(-2.4, 2), metal: (k) => { k.blade(straight(2, 14), pointed(1.15, 0.35, 0.55, 1.3), pointed(1.15, 0.35, 0.55, 1.3), { till: 0.5 }); guard(k, 2.1, 2.3, 0.4); k.ball(-2.9, 0.75); } },
    // Its blade is bent to and fro like a flame, and less so to its point.
    "ritual-dagger": { down: true, handle: grip(-2.6, 2, "wrap", 0.44), metal: (k) => {
      const wave = (t) => 0.8 * Math.sin(t * 2.5 * TAU) * step(0, 0.14, t) * (1 - 0.6 * t);
      k.blade((t) => [2.2 + 15.3 * t, wave(t)], pointed(1.3, 0.45, 0.86, 1.2), pointed(1.3, 0.45, 0.86, 1.2), { till: 0.82, thick: 0.36, rings: 110, broad: 0.12 });
      k.across(2.2, -2.5, 2.5, (y) => 0.36 + 0.16 * bump(Math.abs(y), 2.4, 0.3), k.metal, { bend: (y) => 0.17 * y * y });
      k.bar(1.8, 3, () => [0.72, 0.52], k.metal, { rings: 6, sharp: 7 });
      k.ball(-3, 0.62); k.bar(-4.6, -3.3, (x) => 0.34 * ((x + 4.7) / 1.4) + 0.03, k.metal, { rings: 8 });
    } },
    spike: { down: true, handle: grip(-2.4, 2), metal: (k) => { k.bar(2, 16, (x) => 0.62 * (1 - ((x - 2) / 14) ** 1.3) + 0.03, (x, a) => k.metal(x, a, { bright: step(0.8, 1, Math.abs(Math.cos(2 * a))) }), { rings: 40, sides: 12, power: 0.7 }); k.bar(1.8, 2.3, () => 1.25, k.metal, { rings: 5, sharp: 8 }); k.ball(-2.7, 0.6); } },
    "hunting-knife": { down: true, handle: (k) => k.bar(-3.2, 2.1, (x) => [0.6 + 0.12 * Math.cos(x * 1.7) + 0.16 * bump(x, -3, 0.7), 0.42], k.wood, { rings: 26 }), metal: (k) => { k.blade((t) => [2 + 12 * t, 0.15 * t], (t) => 1.25 * (1 + 0.25 * bump(t, 0.55, 0.3)) * Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.2) + 0.004, (t) => 0.75 * (1 - 1.05 * step(0.6, 0.98, t)) + 0.01, { thick: 0.32 }); k.bar(1.8, 2.3, () => [0.95, 0.5], k.metal, { rings: 5, sharp: 8 }); } },
    "samurai-short-blade": { handle: samuraiGrip(-3.2), metal: (k) => { k.blade(bent(2.8, 16.5, 0.9), ...single(0.85, 0.86), { thick: 0.34 }); tsuba(k, 1.25); cap(k, -3.3); } },
    // The plain ones.
    sword: { handle: grip(-2.6), metal: (k) => { k.blade(straight(2.3, 23), pointed(1.45, 0.22, 0.86), pointed(1.45, 0.22, 0.86), { thick: 0.4 }); guard(k, 2.3, 3.6, 0.44); k.ball(-3.2, 0.94); } },
    "two-handed-sword": { handle: grip(-7.4), metal: (k) => { k.blade(straight(2.4, 41), pointed(1.75, 0.22, 0.88), pointed(1.75, 0.22, 0.88), { thick: 0.46, rings: 90 }); guard(k, 2.4, 3.8, 0.5); k.ball(-8.3, 1.35); } },
    "knight-sword": { handle: grip(-2.6), metal: (k) => { k.blade(straight(2.3, 26), pointed(1.2, 0.3, 0.88), pointed(1.2, 0.3, 0.88), {}); guard(k, 2.3, 3.7); k.ball(-3.2, 0.85); } },
    "ranger-sword": { handle: grip(-2.8), metal: (k) => { k.blade(straight(2.3, 27), pointed(1, 0.72, 0.8, 1), pointed(1, 0.72, 0.8, 1), { till: 0.8 }); k.across(2.3, -2.9, 2.9, (y) => 0.38, k.metal, { bend: (y) => 0.12 * y * y }); k.bar(-3.7, -2.7, (x) => 0.45 + 0.25 * (-2.7 - x), k.metal, { rings: 8, sharp: 6 }); } },
    rapier: { handle: grip(-2.6, 2.4, "wrap", 0.38), metal: (k) => { k.blade(straight(2.3, 24), pointed(0.55, 0.45, 0.85, 1), pointed(0.55, 0.45, 0.85, 1), { thick: 0.34 }); guard(k, 2.2, 1.9, 0.32); k.bar(2.3, 2.9, () => 0.95, k.metal, { rings: 5, sharp: 6 }); k.ball(-3, 0.62); } },
    scimitar: { handle: grip(-2.8), metal: (k) => { k.blade(bent(2.3, 27.5, 9.5, 2), (t) => (0.85 + 0.65 * bump(t, 0.68, 0.24)) * Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 1.8) + 0.004, (t) => 0.5 * (1 - 0.95 * step(0.78, 1, t)), { thick: 0.36 }); k.across(2.3, -2.5, 2.5, () => 0.4, k.metal, { bend: (y) => 0.05 * y * Math.abs(y) }); k.across(-2.9, -0.4, 1.3, () => 0.5, k.metal, { rings: 10, sharp: 5 }); } },
    "broad-scimitar": { handle: grip(-2.8), metal: (k) => { k.blade(bent(2.3, 22.5, 2.6, 2), (t) => (1.1 + 1.5 * step(0.1, 0.72, t)) * Math.max(0, 1 - Math.max(0, (t - 0.74) / 0.26) ** 2.2) + 0.004, (t) => 0.75 * (1 - 0.98 * step(0.72, 1, t)), { thick: 0.42, till: 0.75 }); guard(k, 2.3, 2.3, 0.45); k.ball(-3.1, 0.8); } },
    // Its hook is an arc from the end of the handle at the back, over the top, to the point in front.
    sickle: { handle: (k) => k.bar(-5, 6, (x) => 0.55 + 0.12 * bump(x, -4.6, 0.8), k.wood, { rings: 30, sides: 12 }), metal: (k) => { k.blade((t) => { const a = 0.35 + 3.45 * t, r = 7.4 - 0.4 * t; return [12.8 - r * Math.cos(a), 2.5 - r * Math.sin(a)]; }, (t) => (0.5 + 0.8 * step(0, 0.2, t)) * (1 - t ** 3) ** 0.8 + 0.004, (t) => 0.35 * (1 - 0.95 * step(0.8, 1, t)), { thick: 0.34, rings: 90, groove: 0 }); k.bar(4.6, 6.8, () => 0.74, k.metal, { rings: 8, sharp: 8 }); } },
    "samurai-second-blade": { handle: samuraiGrip(-4.2), metal: (k) => { k.blade(bent(2.8, 22.5, 1.7), ...single(0.92, 0.9), { thick: 0.34 }); tsuba(k, 1.55); cap(k, -4.3); } },
    "ninja-straight-blade": { handle: samuraiGrip(-4), metal: (k) => { k.blade(straight(2.8, 22.5), ...single(0.85, 0.92, 1), { thick: 0.32 }); tsuba(k, 1.45, 0.3); cap(k, -4.1); } },
    axe: { handle: shaft(-7, 18.4), metal: (k) => { k.axeHead(15.4, 8.6, (t) => 1.1 + 4.7 * t ** 2.1, { round: 2.6, slope: -1.5, thick: 0.8 }); k.bar(13.6, 17.2, () => [1, 0.9], k.metal, { rings: 8, power: 0.6, sharp: 10 }); k.across(15.4, -5, -0.4, (y) => [1.05 * ((y + 5) / 4.6) ** 0.8 + 0.03, 0.6 * ((y + 5) / 4.6) ** 0.8 + 0.03], k.metal, { rings: 16, power: 0.7, bend: (y) => -0.05 * y * y }); k.bar(17, 21, (x) => 0.55 * (1 - (x - 17) / 4) + 0.03, k.metal, { rings: 12, power: 0.7 }); } },
    // One long, bent piece of iron: a point on one side and a narrow edge on the other.
    "miners-pickaxe": { handle: shaft(-7, 18.2, 0.6), metal: (k) => {
      const share = (y) => Math.min(1, Math.abs(y) / 9.6);
      k.across(16.2, -8.2, 9.6, (y) => (y > 0 ? [0.95 * (1 - share(y) ** 1.5) + 0.05, 0.85 * (1 - share(y) ** 1.4) + 0.05] : [0.95 - 0.75 * share(y) ** 1.6, 0.85 + 0.75 * share(y) ** 2]), (y, a) => k.metal(y, a * 2, { bright: step(0.8, 1, share(y)) }), { rings: 60, sides: 20, power: 0.65, bend: (y) => -0.034 * y * y });
      k.bar(14.6, 17.8, (x) => [1.35, 1.15], k.metal, { rings: 10, power: 0.55, sharp: 10 });
      k.bar(17.4, 18.7, () => [0.8, 0.7], k.metal, { rings: 5, power: 0.6, sharp: 8 });
    } },
    "double-axe": { handle: shaft(-7, 18.6), metal: (k) => { for (const s of [1, -1]) k.axeHead(15.2, 8.2, (t) => 1.3 + 5.3 * Math.sin((Math.PI / 2) * t) ** 1.7, { round: 4.1, s, thick: 0.8 }); k.bar(13.4, 17, () => [1, 0.9], k.metal, { rings: 8, power: 0.6, sharp: 10 }); k.bar(16.8, 19.6, (x) => 0.55 * (1 - (x - 16.8) / 2.8) + 0.03, k.metal, { rings: 10, power: 0.7 }); } },
    hammer: { handle: shaft(-7, 17.4), metal: (k) => { const near = (y) => step(3.3, 3.5, Math.abs(y)); k.across(15.2, -5.7, 5.7, (y) => [2.6 + 0.42 * near(y), 2.4 + 0.42 * near(y)], (y, a) => k.metal(y, a * 2, { bright: 0.6 * step(5.2, 5.6, Math.abs(y)), dark: bump(Math.abs(y), 3.35, 0.15) }), { rings: 40, sides: 32, power: 0.28, sharp: 24 }); k.bar(17.6, 18.6, () => 0.85, k.metal, { rings: 6, sharp: 6 }); } },
    mace: { handle: grip(-6, 5, "wrap", 0.48), metal: (k) => { k.bar(4.8, 13, () => 0.5, k.metal, { rings: 20, sides: 12 }); k.bar(4.6, 5.3, () => 0.85, k.metal, { rings: 6, sharp: 6 }); k.m.surface(30, 48, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), rib = 0.5 + 0.5 * Math.cos(6 * a), r = Math.sin(b) ** 0.75 * (2.75 + 0.75 * rib ** 3); return { at: k.at(15.6 - Math.cos(b) * 3.7, Math.cos(a) * r, Math.sin(a) * r), ...k.metal(t * 6, a * 2, { bright: 0.7 * rib ** 6, dark: 0.7 * (1 - rib) ** 2 }) }; }); k.bar(19, 20.6, (x) => 0.65 * (1 - (x - 19) / 1.7) + 0.05, k.metal, { rings: 8, sharp: 8 }); k.ball(-6.4, 0.75); } },
  };

  // ---- Staffs and wands ----
  const BELOW = NV.STAFF_BELOW;
  // Straight in the hand, and a little crooked elsewhere.
  const crooked = (much) => (x) => [much * Math.sin(x * 0.19 + 1) * (1 - bump(x, 0, 6)) * step(-BELOW, -20, x), much * 0.8 * Math.sin(x * 0.23) * (1 - bump(x, 0, 6)) * step(-BELOW, -20, x)];
  const ring = (k, x, r, thick) => k.wire((t) => [x - r * Math.cos(t * TAU), r * Math.sin(t * TAU), 0], () => thick, (d, a) => k.metal(d, a * 2, { bright: 0.5 * step(0.5, 1, Math.cos(a)) }), { rings: 60, closed: true });
  const rod = (k, from, to, r) => { k.bar(from, to, () => r, k.metal, { rings: 60, sides: 12 }); for (const x of [-3.4, 3.4]) k.bar(x - 0.4, x + 0.4, () => r + 0.26, k.metal, { rings: 5, sharp: 6 }); k.bar(from, from + 1.6, () => r + 0.2, k.metal, { rings: 6, sharp: 6 }); };
  // A lozenge: four sides that come to a point at both ends. Along the weapon it is long, and across it wide.
  const lozenge = (k, x, y, long, wide, thick) => k.m.surface(24, 32, (t, a) => {
    const h = 1 - Math.abs(t * 2 - 1), c = Math.cos(a), q = Math.sin(a), r = h / (Math.abs(c) + Math.abs(q));
    return { at: k.at(x + (t * 2 - 1) * long, y + c * r * wide, q * r * thick), ...k.metal(t * 4, a, { bright: 0.8 * step(0.9, 0.99, Math.max(Math.abs(c), Math.abs(q))), dark: 0.25 * bump(h, 0, 0.1) }) };
  });
  // A bone from one place to another [x, y, z], thicker at both ends.
  const bone = (k, a, b, r, thick = 1.45) => k.wire((t) => mix(a, b, Math.min(1.02, Math.max(-0.02, t))), (t) => r * (1 + (thick - 1) * (bump(t, 0.04, 0.12) + bump(t, 0.96, 0.12)) - 0.12 * bump(t, 0.5, 0.3)), (x, q) => ({ color: mix(mix(k.color, BLACK, 0.06 + 0.34 * cloud(x * 0.9 + 5, q)), BLACK, 0.1), shine: 0.25 }), { rings: 22, sides: 12 });
  // A smooth path through a few places.
  const through = (list) => (t) => [0, 1, 2].map((i) => NV.realMath.curve(list.map((p, j) => [j, p[i]]), Math.min(1, Math.max(0, t)) * (list.length - 1)));

  // ---- Two-handed ----
  // The other hand is 4 behind the first one.
  const longShaft = (from, to) => (k) => k.bar(from, to, (x) => 0.66 + 0.05 * Math.sin(x * 0.6) + 0.14 * bump(x, from, 1.4), k.wood, { rings: 70, sides: 14 });
  const collar = (k, from, to, r = 1.2) => k.bar(from, to, () => [r, r * 0.9], k.metal, { rings: 8, power: 0.6, sharp: 10 });
  const spikeUp = (k, from, to) => k.bar(from, to, (x) => 0.66 * (1 - (x - from) / (to - from)) + 0.03, k.metal, { rings: 12, power: 0.7 });
  NV.armShapes = { straight, bent, pointed, guard, grip, shaft, single, bone, through, lozenge, longShaft, collar, ends, pow, crooked, rod, BELOW };
  Object.assign(ARMS, {
    // Only one picture: wood with a gnarled root as its upper end, and a leather cord below it.
    staff: {
      metal: (k) => {
        for (let i = 0; i < 4; i++) k.bar(21.1 + i * 0.62, 21.7 + i * 0.62, (x) => 0.84 + 0.14 * Math.sin((Math.PI * (x - 21.1 - i * 0.62)) / 0.6), k.wrap, { rings: 5, sides: 12, sharp: 8, mid: crooked(0.5) });
        k.m.surface(110, 16, (t, a) => {
        const x = -BELOW + (BELOW + 29) * t, knot = [-23, -11.5, 9, 17.5].reduce((sum, q, i) => sum + bump(x, q, 0.8) * (0.5 + 0.5 * Math.cos(a - i * 2.1)), 0), root = 1.25 * bump(x, 26.4, 2.3) * (0.8 + 0.3 * Math.sin(a * 3 + x * 0.9)), r = (0.54 + 0.1 * t + 0.28 * knot + root) * ends(t, 60, 22), [y, z] = crooked(0.5)(x), look = k.wood(x, a);
        return { at: k.at(x, y + Math.cos(a) * r, z + Math.sin(a) * r), ...look, color: mix(look.color, BLACK, 0.3 * Math.min(1, knot + 0.4 * root)) };
        });
      },
    },
    // Four thorns around an empty seat for a gem.
    "staff-with-socket": {
      handle: (k) => k.bar(-BELOW, 24, (x) => 0.54 + 0.06 * Math.sin(x * 0.5) + [-22, -10, 11, 18].reduce((sum, q) => sum + 0.2 * bump(x, q, 0.8), 0), k.wood, { rings: 90, sides: 12, mid: crooked(0.5) }),
      metal: (k) => {
        k.bar(21.5, 24.6, (x) => 0.78 + 0.5 * step(22.8, 24.4, x) + 0.16 * bump(x, 21.9, 0.3), k.metal, { rings: 16, sharp: 12 });
        k.bar(24.2, 25.2, (x) => 1.45 - 0.2 * (x - 24.2), (x, a) => k.metal(x, a, { dark: 0.8 * step(24.9, 25.1, x) }), { rings: 8, sharp: 14 });
        for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4; k.wire((t) => { const w = 1.1 + 1.75 * Math.sin(Math.PI * (0.08 + 0.8 * t)) - 0.5 * t, b = a + 0.5 * t; return [24.3 + 7.6 * t, Math.cos(b) * w, Math.sin(b) * w]; }, (t) => 0.5 * (1 - t) ** 0.6 + 0.05, k.metal, { rings: 26, sides: 10 }); }
      },
    },
    // A rough stick, with rags around its upper end that are burnt at the top, and a wire around them. It never burns here:
    // fire is an effect of the game. Its metal is the picture of the rags.
    torch: { handle: (k) => k.bar(-6, 12, (x) => 0.52 + 0.014 * (x + 6) + 0.05 * Math.sin(x * 1.7) + 0.1 * bump(x, 6.4, 0.4) + 0.07 * bump(x, -2.6, 0.4), k.wood, { rings: 60, sides: 14, mid: (x) => [0.12 * Math.sin(x * 0.45), 0.08 * Math.sin(x * 0.7 + 1)] }),
      metal: (k) => {
        const thick = (x) => 1.02 + 0.5 * step(9.6, 11.6, x) - 0.5 * step(15, 16.9, x), burnt = (x, a) => step(12.6, 15.2, x + 0.7 * Math.sin(a * 3 + 1) + 0.4 * Math.sin(a * 5)), rag = (x, a, more = 0) => ({ color: mix(mix(k.color, BLACK, 0.12 + 0.35 * cloud(x * 1.3 + 4, a * 2) + more), [0.03, 0.027, 0.025], 0.93 * burnt(x, a)), shine: 0.02 });
        // Strips of cloth that go around it at a slant, each one over the one below.
        k.m.surface(110, 48, (t, a) => { const x = 9.3 + 7.6 * t, y = (((x * 0.82 + a / TAU + 0.16 * Math.sin(a * 2)) % 1) + 1) % 1, r = (thick(x) + 0.2 * (1 - y) + 0.07 * Math.sin(a * 4 + x * 3)) * ends(t, 30, 9); return { at: k.at(x, Math.cos(a) * r, Math.sin(a) * r), ...rag(x, a, 0.5 * step(0.86, 0.98, y)) }; });
        // Loose ends of the cloth.
        for (const [a, long] of [[0.6, 2.6], [3.4, 1.8]]) k.m.surface(16, 12, (t, q) => { const r = 1.15 + 0.35 * Math.sin(t * 2.4), w = 0.42 * (1 - 0.5 * t) * ends(t), A = a + (Math.cos(q) * w) / 1.2; return { at: k.at(10 - long * t, Math.cos(A) * (r + 0.1 * Math.sin(q)), Math.sin(A) * (r + 0.1 * Math.sin(q))), ...rag(6, a + t, 0.2) }; });
        // The wire has its own colour.
        const iron = () => ({ color: [0.2, 0.19, 0.19], shine: 0.7 });
        for (const x of [10.7, 13.9]) k.wire((t) => [x + 0.35 * Math.cos(t * TAU + x), Math.cos(t * TAU) * (thick(x) + 0.24), Math.sin(t * TAU) * (thick(x) + 0.24)], () => 0.15, iron, { closed: true });
        for (const a of [0.9, 3, 5.1]) k.wire((t) => { const x = 10.7 + 3.2 * t; return [x, Math.cos(a) * (thick(x) + 0.26), Math.sin(a) * (thick(x) + 0.26)]; }, () => 0.13, iron, { rings: 16, sides: 8 });
      } },
    "wooden-wand": { handle: (k) => k.bar(-3.4, 14.5, (x) => (x < 3 ? 0.62 + 0.1 * Math.cos(x * 1.9) : 0.56 - 0.024 * (x - 3)) + 0.2 * bump(x, 2.9, 0.45) + 0.14 * bump(x, 7.4, 0.5) + 0.1 * bump(x, 11, 0.4), k.wood, { rings: 60, sides: 12, mid: (x) => [(0.5 * Math.sin((x - 3) * 0.5) + 0.22 * Math.sin((x - 3) * 1.3)) * step(3, 6, x), 0.3 * Math.sin((x - 3) * 0.7) * step(3, 6, x)] }) },
    "metal-wand": { handle: grip(-3, 2.6, "wrap", 0.46), metal: (k) => { k.bar(2.4, 15, (x) => 0.6 - 0.026 * (x - 2.4) + (0.11 * Math.sin(x * 2.3) + 0.09 * Math.sin(x * 3.7 + 1)) * (1 - 0.4 * step(8, 15, x)), k.metal, { rings: 80, sides: 14, mid: (x) => [0.14 * Math.sin(x * 1.15), 0.14 * Math.sin(x * 1.45 + 1)] }); k.bar(2.2, 2.9, () => 0.92, k.metal, { rings: 5, sharp: 6 }); k.ball(-3.3, 0.72); } },
    // Three rings, one above the other, from small to large.
    "ring-staff": { handle: (k) => rod(k, -BELOW, 17.4, 0.5), metal: (k) => { k.bar(16.4, 17.8, (x) => 0.7 + 0.25 * bump(x, 17, 0.3), k.metal, { rings: 10, sharp: 8 }); ring(k, 19.3, 1.6, 0.42); ring(k, 23.7, 2.5, 0.48); ring(k, 30.3, 3.8, 0.56); for (const x of [21.05, 26.35]) k.ball(x, 0.68); k.ball(34.6, 0.7); } },
    "cross-staff": { handle: (k) => rod(k, -BELOW, 21, 0.52), metal: (k) => { k.bar(19.8, 22, (x) => 0.75 + 0.4 * bump(x, 20.9, 0.5), k.metal, { rings: 12, sharp: 8 }); const flare = (d) => 0.72 + 0.55 * step(0.62, 1, d) ** 1.5; k.bar(21.6, 34, (x) => [flare(Math.max(0, (x - 28.5) / 5.5, 0)), 0.6], k.metal, { rings: 40, sides: 20, power: 0.35, sharp: 30 }); k.across(28.8, -4.9, 4.9, (y) => [flare(Math.abs(y) / 4.9), 0.6], k.metal, { rings: 36, sides: 20, power: 0.35, sharp: 30 }); k.bar(27.8, 29.8, () => [1, 0.85], (x, a) => k.metal(x, a, { bright: 0.5 }), { rings: 8, sharp: 4 }); } },
    // A star with five points in a ring that touches all of them. One point is up.
    "pentagram-staff": { handle: (k) => rod(k, -BELOW, 19.6, 0.5), metal: (k) => {
        const X = 27.2, R = 5.1, point = (i) => { const a = (i * 2 * TAU) / 5; return [X + Math.cos(a) * R, Math.sin(a) * R, 0]; };
        k.bar(18.6, 22, (x) => 0.72 + 0.35 * bump(x, 19.3, 0.4) + 0.25 * bump(x, 21.4, 0.5), k.metal, { rings: 20, sharp: 10 }); ring(k, X, R, 0.52);
        for (let i = 0; i < 5; i++) k.wire((t) => mix(point(i), point(i + 1), t), () => 0.36, k.metal, { rings: 20 }); } },
    // The head of the Cross Staff, larger, with a lozenge at each of its three free ends.
    "great-cross-staff": { handle: (k) => rod(k, -BELOW, 21, 0.52), metal: (k) => { const flare = (d) => 0.82 + 0.5 * step(0.7, 1, d) ** 1.5, M = 30.1, H = 6.3, W = 5.6;
        k.bar(19.8, 22, (x) => 0.8 + 0.45 * bump(x, 20.9, 0.5), k.metal, { rings: 12, sharp: 8 });
        k.bar(21.6, M + H, (x) => [flare(Math.max(0, (x - M) / H)), 0.68], k.metal, { rings: 40, sides: 20, power: 0.35, sharp: 30 }); k.across(M, -W, W, (y) => [flare(Math.abs(y) / W), 0.68], k.metal, { rings: 36, sides: 20, power: 0.35, sharp: 30 });
        k.bar(M - 1.15, M + 1.15, () => [1.15, 0.95], (x, a) => k.metal(x, a, { bright: 0.5 }), { rings: 8, sharp: 4 });
        lozenge(k, M + H + 1.3, 0, 2.1, 1.7, 1); for (const s of [1, -1]) lozenge(k, M, s * (W + 1.2), 1.7, 2.1, 1); } },
    // Bones, one after the other, with a forearm and an open hand at the upper end. A little shorter than the other staffs.
    "bone-hand-staff": { handle: (k) => { const joints = [-29, -20, -11.4, -3.2, 5.2, 10.6]; for (let i = 0; i < joints.length - 1; i++) bone(k, [joints[i], 0, 0], [joints[i + 1], 0, 0], 0.62, 1.55); },
      metal: (k) => {
        bone(k, [10.4, -0.45, 0.1], [18.4, -0.7, 0], 0.5); bone(k, [10.4, 0.5, -0.1], [18.2, 0.65, 0], 0.44);
        for (const [x, y] of [[18.9, -0.95], [19.1, 0], [18.9, 0.95], [19.7, -0.45], [19.7, 0.5]]) k.m.surface(8, 12, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), r = Math.sin(b) * 0.55; return { at: k.at(x - Math.cos(b) * 0.55, y + Math.cos(a) * r, Math.sin(a) * r), color: mix(k.color, BLACK, 0.2), shine: 0.2 }; });
        // Four fingers and a thumb: [side at the wrist, at the knuckle, at the tip, length]. They are almost straight.
        for (const [from, knuckle, tip, long] of [[-1, -1.9, -3.1, 0.86], [-0.35, -0.7, -1.1, 1], [0.35, 0.55, 0.9, 0.96], [0.95, 1.75, 2.7, 0.78]]) {
          const at = (t) => [23.2 + 5.6 * long * t, knuckle + (tip - knuckle) * 0.55 * t, 0.25 * t * t];
          bone(k, [20, from, 0], [23, knuckle, 0], 0.36); for (const [a, b, r] of [[0, 0.44, 0.34], [0.46, 0.76, 0.3], [0.78, 1.02, 0.25]]) bone(k, at(a), at(b), r);
        }
        for (const [a, b, r] of [[[19.6, 1.2, 0.1], [21.4, 2.6, 0.5], 0.38], [[21.5, 2.7, 0.5], [23.3, 3.5, 0.65], 0.33], [[23.4, 3.55, 0.65], [25, 4.1, 0.75], 0.27]]) bone(k, a, b, r);
      } },
    // A small skull with the horns of a ram on a short seat. All of it is metal.
    "horned-skull-staff": { handle: (k) => rod(k, -BELOW, 20.4, 0.52), metal: (k) => {
        k.bar(19.6, 24.2, (x) => 0.75 + 0.35 * bump(x, 20.4, 0.4) + 1.0 * step(22, 24, x), k.metal, { rings: 26, sides: 20, sharp: 12 });
        // It looks to where the knuckles look.
        NV.hangingShapes.skull(k.m, (u, v, w) => k.at(24.1 + 5.6 - v, w * 1, u * 1), 0, "#" + k.color.map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join(""), 0.86);
        for (const s of [1, -1]) k.wire((x) => { const t = Math.min(1, Math.max(0, x)), a = -0.5 + x * TAU * 1.12, r = 2.35 * (1 - 0.52 * x); return [27.4 + r * Math.cos(a) * 1.05, -0.9 - r * Math.sin(a), s * (1.75 + 2.1 * t ** 0.8)]; }, (t) => 0.92 * (1 - t) ** 0.65 + 0.06, (x, a) => k.metal(x, a, { bright: 0.3 }), { rings: 90, sides: 14 });
      } },
    // Three roots that are turned around each other, and open into bent ends. Only one picture: all of it is wood.
    "twisted-root-staff": { handle: (k) => {
        for (let i = 0; i < 3; i++) { const own = (i * TAU) / 3, thick = 0.5 - 0.05 * i;
          k.wire((t) => { const x = -BELOW + (BELOW + 23) * t, a = own + x * 0.3 + 0.3 * Math.sin(x * 0.4 + i), r = 0.42 + 0.2 * step(8, 20, x) + 0.1 * Math.sin(x * 0.7 + i * 2), [y, z] = crooked(0.6)(x); return [x, y + Math.cos(a) * r, z + Math.sin(a) * r]; }, (t) => thick * (0.72 + 0.35 * t), k.wood, { rings: 170, sides: 12 }); }
        for (const [a, far, high, curl] of [[0.3, 2.6, 8.4, 1.5], [1.5, 2.2, 6.6, -1.3], [2.8, 3, 7.6, 1.6], [4.1, 2.1, 9.4, -1.2], [5.3, 2.7, 6, 1.2]]) { const c = Math.cos(a), q = Math.sin(a);
          k.wire(through([[21.4, c * 0.3, q * 0.3], [23.4, c * 0.9, q * 0.9], [21.6 + high * 0.55, c * far, q * far], [21.6 + high, c * far * 0.95 - q * curl * 0.5, q * far * 0.95 + c * curl * 0.5], [21.4 + high * 0.96, c * far * 0.45 - q * curl, q * far * 0.45 + c * curl]]), (t) => 0.56 * (1 - t) ** 0.55 + 0.06, k.wood, { rings: 50, sides: 10 }); }
      } },

    "two-handed-knight-sword": { two: true, handle: grip(-8.4, 2.6, "wrap", 0.46), metal: (k) => { k.blade(straight(2.5, 43), pointed(1.6, 0.35, 0.9), pointed(1.6, 0.35, 0.9), { thick: 0.42, rings: 80 }); guard(k, 2.5, 9.6, 0.55); for (const y of [-10.4, 10.4]) k.across(2.5, y - 1.9, y + 1.9, (v) => { const wide = Math.max(0.05, 1 - Math.abs(v - y) / 1.9); return [1.55 * wide, 0.75 * wide]; }, k.metal, { rings: 16, sides: 16, power: 0.9, sharp: 400 }); k.ball(-9.2, 1.05); } },
    "two-handed-ranger-sword": { two: true, handle: grip(-8.2, 2.6, "wrap", 0.44), metal: (k) => { k.blade(straight(2.5, 44), pointed(1.35, 0.72, 0.82, 1), pointed(1.35, 0.72, 0.82, 1), { thick: 0.42, till: 0.8, rings: 80 }); k.across(2.5, -4.8, 4.8, () => 0.46, k.metal, { bend: (y) => 0.075 * y * y }); k.bar(-9.6, -8, (x) => 0.5 + 0.28 * (-8 - x), k.metal, { rings: 8, sharp: 6 }); } },
    "giant-sword": { two: true, handle: grip(-9, 3, "wrap", 0.56), metal: (k) => { k.blade((t) => [3 + 45 * t, 0], pointed(3.1, 0.05, 0.9, 1.3), pointed(3.1, 0.05, 0.9, 1.3), { thick: 0.95, till: 0.8, rings: 90 }); k.across(3, -5.2, 5.2, () => [0.85, 0.95], k.metal, { power: 0.4, sides: 20 }); k.bar(-10.6, -8.8, () => 1.15, k.metal, { rings: 8, sharp: 5, power: 0.6 }); } },
    "two-handed-curved-sword": { two: true, handle: grip(-7.6, 2.6, "wrap", 0.46), metal: (k) => { k.blade(bent(2.5, 40, 7.5, 2), (t) => (1.15 + 0.35 * bump(t, 0.7, 0.25)) * Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 1.8) + 0.004, (t) => 0.55 * (1 - 0.95 * step(0.82, 1, t)), { thick: 0.42, till: 0.7, rings: 80 }); guard(k, 2.5, 3.2, 0.48); k.across(-8, -0.5, 1.5, () => 0.6, k.metal, { rings: 10, sharp: 5 }); } },
    "heavy-blade": { two: true, handle: grip(-8, 2.6, "wrap", 0.52), metal: (k) => { k.blade((t) => [2.8 + 32 * t, 1.1 * Math.sin(Math.PI * t) - 1.6 * step(0.8, 1, t)], (t) => (1.5 + 2.7 * step(0.05, 0.75, t)) * Math.max(0, 1 - Math.max(0, (t - 0.78) / 0.22) ** 2.4) + 0.004, (t) => 0.95 * (1 - 0.98 * step(0.86, 1, t)), { thick: 0.7, rings: 80 }); k.bar(2.2, 3, () => [1.9, 1.15], k.metal, { rings: 6, sharp: 8, sides: 22 }); k.wire((t) => [-9.6 - 1.35 * Math.cos(t * TAU), 1.35 * Math.sin(t * TAU), 0], () => 0.36, k.metal, { rings: 30, closed: true }); } },
    "samurai-long-blade": { two: true, handle: samuraiGrip(-9), metal: (k) => { k.blade(bent(2.8, 41, 4.4), ...single(1.12, 0.93), { thick: 0.4, rings: 80 }); tsuba(k, 1.85); cap(k, -9.1); } },
    "two-handed-axe": { two: true, handle: longShaft(-11, 29), metal: (k) => { k.axeHead(25, 11.5, (t) => 1.4 + 6.4 * t ** 2, { round: 3.4, slope: -1.8, thick: 1 }); collar(k, 22.6, 27.4); k.across(25, -5.5, -0.4, (y) => [1.3 * ((y + 5.5) / 5.1) ** 0.8 + 0.03, 0.75 * ((y + 5.5) / 5.1) ** 0.8 + 0.03], k.metal, { rings: 16, power: 0.7, bend: (y) => -0.04 * y * y }); spikeUp(k, 27.2, 32.5); } },
    "giant-axe": { two: true, handle: longShaft(-11, 29), metal: (k) => { for (const s of [1, -1]) k.axeHead(24.5, 11.6, (t) => 1.8 + 8 * Math.sin((Math.PI / 2) * t) ** 1.55, { round: 6.6, s, thick: 1.05 }); collar(k, 21.8, 27.2, 1.3); spikeUp(k, 27, 31); } },
    "square-hammer": { two: true, handle: longShaft(-11, 27), metal: (k) => { const near = (y) => step(4.9, 5.2, Math.abs(y)); k.across(24.5, -8, 8, (y) => [3.9 + 0.55 * near(y), 3.5 + 0.55 * near(y)], (y, a) => k.metal(y, a * 3, { bright: 0.6 * step(7.4, 7.9, Math.abs(y)), dark: bump(Math.abs(y), 5, 0.2) }), { rings: 48, sides: 36, power: 0.26, sharp: 26 }); k.bar(28, 29.4, () => 1.1, k.metal, { rings: 6, sharp: 6 }); collar(k, 19.2, 21.2, 1.05); } },
    scythe: { two: true, handle: longShaft(-13, 32), metal: (k) => { k.blade((t) => [31 + 3.2 * Math.sin(Math.PI * Math.min(1, t * 1.15) * 0.62) - 9.5 * t ** 2.2, -0.8 + 21 * t], (t) => (1.7 - 0.5 * t) * (1 - t ** 3.2) + 0.004, (t) => 0.7 * (1 - 0.9 * step(0.6, 1, t)), { thick: 0.42, rings: 80, groove: 0 }); collar(k, 28.8, 32.8, 1.05); } },
  });

  // ---- Gems for the Staff with a Socket ----
  // They lie on the seat at 25.2 and just touch its four thorns, which are about 2.2 away from the middle.
  const GEMS = {
    // A cut crystal. Every face has one tone, so its edges are sharp.
    "crystal-gem": (k) => { const rows = [[25, 0.95], [26.7, 2.05], [28.7, 2.1], [32.9, 0.01]], N = 6;
      k.m.surface(60, 96, (t, a) => { const x = Math.min(2.999, t * 3), i = Math.floor(x), [far, r] = mix(rows[i], rows[i + 1], x - i), n = Math.floor((a / TAU) * N), b = ((a / TAU) * N - n - 0.5) * (TAU / N), R = Math.max(0.01, (r * Math.cos(Math.PI / N)) / Math.cos(b));
        const light = 0.5 + 0.5 * Math.sin(n * 2.4 + i * 1.9 + 0.6), edge = Math.max(step(0.42, 0.5, Math.abs(b) / (TAU / N)), i < 2 ? step(0.93, 1, x - i) : 0), glint = step(0.16, 0.05, Math.abs(b / (TAU / N) + 0.25 - 0.3 * (x - i))) * (n % 2 ? 1 : 0) * (i ? 1 : 0);
        return { at: k.at(far, Math.cos(a) * R, Math.sin(a) * R), color: mix(mix(k.color, BLACK, 0.55 * (1 - light)), [1, 1, 1], Math.min(0.85, 0.5 * edge + 0.45 * glint + 0.12 * light)), shine: 1.4 }; }); },
    // A polished ball: dark at the side of the light, with a small bright spot, and light that shines through to its other side.
    "orb-gem": (k) => k.m.surface(48, 64, (t, a) => { const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), R = 2.15, up = -Math.cos(b), q = Math.sin(b);
      const deep = step(0.1, -0.9, up), spot = step(0.3, 0.12, Math.hypot(up - 0.55, 0.9 * Math.sin(a * 2 + 0.5) * q)), veil = 0.3 * cloud(a * 1.2 + 4, up * 2.2);
      return { at: k.at(27.35 + up * R, Math.cos(a) * q * R, Math.sin(a) * q * R), color: mix(mix(k.color, BLACK, 0.3 + veil - 0.25 * deep), [1, 1, 1], 0.75 * spot + 0.12 * deep), shine: 1.6 }; }),
    // A small skull. It looks to where the knuckles look, and a little up.
    "skull-gem": (k) => NV.hangingShapes.skull(k.m, (u, v, w) => { const T = 0.4, x = v - 2.3; return k.at(27.5 - x * Math.cos(T) + w * Math.sin(T), w * Math.cos(T) + x * Math.sin(T), u); }, 0, "#" + k.color.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join(""), 0.74),
  };
  for (const [name, gem] of Object.entries(GEMS)) NV.REAL_ART[name] = (m, tint, slot) => { const s = slot === "offHand" ? -1 : 1; if (!m.palms[s].way) return; m.fine = true; gem(tools(m, s, tint)); m.fine = false; };

  const draw = (name, part) => (m, tint, slot) => {
    const arm = ARMS[name], s = slot === "offHand" ? -1 : 1;
    if (!m.palms[s].way || !arm[part]) return;
    m.fine = true;
    arm[part](tools(m, s, tint, arm.down));
    m.fine = false;
  };
  for (const name in ARMS) {
    NV.REAL_ART[name] = draw(name, "metal");
    if (ARMS[name].handle) NV.REAL_ART[`${name}-handle`] = draw(name, "handle");
  }
  NV.ARMS = ARMS;
})((globalThis.NV ??= {}));