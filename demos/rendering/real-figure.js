// The Real figure: a skeleton, and curved surfaces around it. How each art
// looks is in real-art.js, and light and pixels are in real-adapter.js.
((NV) => {
  const TAU = Math.PI * 2;

  // Smooth curve through [t, value] keys.
  function curve(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [a, from] = keys[i], [b, to] = keys[i + 1];
    if (t >= b) return to;
    const slope = (k) => {
      const before = keys[Math.max(0, k - 1)], after = keys[Math.min(keys.length - 1, k + 1)];
      return (after[1] - before[1]) / (after[0] - before[0]);
    };
    const w = b - a, x = (t - a) / w, x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * from + (x3 - 2 * x2 + x) * w * slope(i) + (3 * x2 - 2 * x3) * to + (x3 - x2) * w * slope(i + 1);
  }
  // A soft bump around a centre, and a soft step between two values.
  const bump = (x, centre, width) => Math.exp(-(((x - centre) / width) ** 2));
  const step = (from, to, x) => {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => add(a, b, -1);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  // Turns a position to the right, around the vertical axis.
  const turn = ([f, r, z], angle) => (angle ? [f * Math.cos(angle) - r * Math.sin(angle), r * Math.cos(angle) + f * Math.sin(angle), z] : [f, r, z]);

  // The middle joint of a limb. bend is the direction in which it points.
  function middleJoint(a, b, first, second, bend) {
    const d = sub(b, a), n = unit(d);
    const length = Math.min(Math.hypot(...d), first + second - 0.01);
    const along = (first * first - second * second + length * length) / (2 * length);
    const side = Math.sqrt(Math.max(0, first * first - along * along));
    const out = unit(add(bend, n, -dot(bend, n)));
    return { joint: add(add(a, n, along), out, side), end: add(a, n, length) };
  }

  // How the cloth of every cloak behaves:
  //   drag      how much the air moves it
  //   slowing   how fast it comes to rest
  //   folds     how much of its width is lost in folds
  //   stiff     how much it resists bending, from 0 to 1
  //   wider     how much wider it is at its lower edge
  //   thick     how far it stays away from the body
  //   low       how far below the shoulders it stays when it flies up, from 0 to 1
  const LINEN = { drag: 0.0125, slowing: 1.1, folds: 0.28, stiff: 0.25, wider: 0.42, thick: 0, low: 0.6 };
  const FUR = { drag: 0.007, slowing: 2.6, folds: 0.1, stiff: 0.6, wider: 0.36, thick: 0.5, low: 0.8 };
  const CLOAKS = { cloak: { long: true, ...LINEN }, "short-cloak": { long: false, ...LINEN }, "fur-cloak": { long: true, ...FUR } };

  class RealFigure {
    // With bare, only the skeleton is needed.
    constructor(figure, bare = false) {
      this.figure = figure;
      this.female = figure.bodyType === "female";
      this.size = NV.realBody(figure.bodyType, figure.build);
      // What each hand holds. Side 1 is right.
      this.held = {};
      for (const { slot, art } of figure.layers) if (slot === "mainHand" || slot === "offHand") this.held[slot === "mainHand" ? 1 : -1] = art;
      // A character with a cloak dies on its front, so that the cloak lies on top.
      const cloak = figure.layers.find((l) => l.slot === "back" && l.art in CLOAKS);
      this.pose = NV.realPose(figure.animation, figure.frame, figure.attackHand === "offHand" ? -1 : 1, this.size, this.held, cloak !== undefined);
      this.surfaces = [];
      this.fine = false;
      this.buildSkeleton();
      // The cloak comes first, because loose hair lies on it.
      if (cloak && !bare) this.cloth = NV.clothOf(figure);
    }

    buildSkeleton() {
      const { size, pose } = this;
      // Knees and elbows of a lying body bend along the ground.
      const bend = (standing, lying) => standing.map((v, i) => v + (lying[i] - v) * pose.lying);
      this.legs = {};
      this.arms = {};
      this.palms = {};
      for (const s of [1, -1]) {
        const hip = [pose.shift[0], size.hipWidth * s + pose.shift[1], size.hip - pose.drop + pose.lift], foot = add(pose.feet[s], [0, 0, pose.lift]);
        const leg = middleJoint(hip, foot, size.thigh, size.shin, bend([1, 0.12 * s, 0], [0.1, s, 0]));
        this.legs[s] = { hip, knee: leg.joint, ankle: leg.end };
        this.reachFor(s, this.lean(pose.hands[s], 1), bend(turn(pose.elbows[s], pose.twist), [0.45 * pose.ground, 0.75 * s, -0.5]));
      }
      this.takeWithBothHands();
      this.keepOverGround();
    }
    // Places an arm and its hand, with the wrist at a position.
    reachFor(s, wrist, bend) {
      const { size } = this, shoulder = this.lean([0, size.shoulderWidth * s, size.shoulder]);
      const arm = middleJoint(shoulder, wrist, size.upperArm, size.forearm, bend);
      this.arms[s] = { shoulder, elbow: arm.joint, wrist: arm.end, bend };
      this.palms[s] = this.palmOf(s);
    }

    // ---- Hands ----
    // A hand: along points to the fingers, palm out of the palm, and thumb to the
    // thumb. A hand that holds something also has way, the direction of the thing,
    // and grip, the middle of the fist.
    palmOf(s) {
      const { pose, held } = this, { elbow, wrist } = this.arms[s], forearm = unit(sub(wrist, elbow));
      const key = pose.ways[s], both = s < 0 && held[1] === "two-handed-sword" ? pose.bothHands : 0;
      let along = forearm, thumb, palm, way = null;
      if (held[s] && held[s] !== "shield") {
        way = this.restingWay(forearm, s);
        if (key) way = unit(add(add([0, 0, 0], way, 1 - key.share), this.direction(key.way), key.share));
        if (pose.ground > 0 && pose.fall) way = this.onGround(way, wrist);
      } else if (both > 0.5) way = this.palms[1].way;
      if (way) {
        // The wrist bends, so that the thing lies across the fist as far as possible.
        const wanted = unit(add(forearm, way, -dot(forearm, way))), MOST = 0.75;
        const angle = Math.acos(Math.min(1, Math.max(-1, dot(forearm, wanted)))), part = Math.min(1, MOST / Math.max(angle, 1e-6));
        along = unit(add(add([0, 0, 0], forearm, 1 - part), wanted, part));
        thumb = unit(add(way, along, -dot(way, along)));
        palm = cross(along, thumb).map((v) => v * s);
      } else {
        const inside = [pose.lying * pose.ground, -s * (1 - pose.lying), 0];
        palm = unit(add(inside, along, -dot(inside, along)));
        thumb = cross(palm, along).map((v) => v * s);
      }
      const h = this.size.height * (this.female ? 0.88 : 1);
      return { along, palm, thumb, way, grip: add(add(wrist, along, 0.035 * h), palm, 0.0145 * h) };
    }
    // A direction in the space of the shoulders.
    direction(way) {
      return unit(sub(this.lean(way, 1), this.lean([0, 0, 0], 1)));
    }
    // Where a thing points if the Animation does not say it: to the front of the
    // forearm and a little down. On the ground it lies beside the arm.
    restingWay(forearm, s) {
      const { lying } = this.pose, [f, , z] = forearm, front = unit([-z, 0.2 * s, f]), way = unit(add(front, forearm, 0.6));
      // Below a body that fell on its front, a staff must not cross the other arm.
      const beside = this.held[s] === "staff" && this.pose.ground > 0 ? [0.03, 0.15 * s, -0.98] : [0.03, 0.75 * s, -0.65];
      return unit(way.map((v, i) => v + (beside[i] - v) * lying));
    }
    // A body that falls on its front has its weapon below it. The weapon turns, so that
    // no end of it goes into the ground.
    onGround(way, wrist) {
      const a = this.pose.fall, up = [Math.sin(a), 0, Math.cos(a)], LONGEST = 0.7 * this.size.height;
      const most = Math.min(1, Math.max(0, this.fall(wrist)[2] - 1.2) / LONGEST), steep = dot(way, up);
      if (Math.abs(steep) <= most) return way;
      const level = unit(add(way, up, -steep));
      return add(level.map((v) => v * Math.sqrt(1 - most * most)), up, Math.sign(steep) * most);
    }
    // The left hand takes the grip of a two-handed sword below the right one.
    takeWithBothHands() {
      const share = this.pose.bothHands;
      if (this.held[1] !== "two-handed-sword" || !share) return;
      const { way, grip } = this.palms[1], target = add(grip, way, -0.062 * this.size.height), free = this.arms[-1].wrist, { bend } = this.arms[-1];
      // The arm turns the hand, so the place of the wrist is found step by step.
      for (let i = 0; i < 6; i++) {
        const wrist = add(this.arms[-1].wrist, sub(target, this.palms[-1].grip));
        this.reachFor(-1, share < 1 ? add(free, sub(wrist, free), share) : wrist, bend);
      }
    }
    // The lower end of a staff never goes into the ground.
    keepOverGround() {
      if (this.held[1] !== "staff" || this.pose.fall) return;
      for (let i = 0; i < 3; i++) {
        const { way, grip } = this.palms[1], { wrist, bend } = this.arms[1], deep = 0.4 - (grip[2] - NV.STAFF_BELOW * way[2]);
        if (deep > 0) this.reachFor(1, add(wrist, [0, 0, deep]), bend);
      }
    }

    // ---- Positions ----
    // Upper body: turns around the spine, leans to the side and to the front at
    // the hip, and moves with the hip. turned is the share of the turn: 0 at the
    // hip and 1 at the shoulders. The hands always turn with the shoulders.
    lean([f, r, z], turned = step(0.1, 0.9, (z - this.size.hip) / (this.size.shoulder - this.size.hip))) {
      const { lean, side, twist, shift, drop, lift } = this.pose, { hip } = this.size;
      const [front, right] = turn([f, r, 0], twist * turned), h = z - hip;
      const across = right * Math.cos(side) + h * Math.sin(side), up = h * Math.cos(side) - right * Math.sin(side);
      return [front * Math.cos(lean) + up * Math.sin(lean) + shift[0], across + shift[1], hip + up * Math.cos(lean) - front * Math.sin(lean) - drop + lift];
    }
    // The opposite of lean, for positions near the hip.
    unlean(p) {
      const { lean, side, shift, drop, lift } = this.pose, { hip } = this.size;
      const f = p[0] - shift[0], across = p[1] - shift[1], h = p[2] - hip + drop - lift;
      const front = f * Math.cos(lean) - h * Math.sin(lean), up = f * Math.sin(lean) + h * Math.cos(lean);
      return [front, across * Math.cos(side) - up * Math.sin(side), hip + up * Math.cos(side) + across * Math.sin(side)];
    }
    // Head: also nods at the neck, and looks ahead while the shoulders turn.
    nod(p) {
      const { nod, twist } = this.pose, { neck } = this.size, [f, r, z] = turn(p, twist * -0.75 + this.pose.headTurn), h = z - neck;
      return this.lean([f * Math.cos(nod) + h * Math.sin(nod), r, neck + h * Math.cos(nod) - f * Math.sin(nod)]);
    }
    // The whole figure falls when it dies: on its back, or on its front when fall is
    // negative.
    fall([f, r, z]) {
      const a = this.pose.fall;
      return a ? [f * Math.cos(a) - z * Math.sin(a), r, Math.max(0.3, z * Math.cos(a) + f * Math.sin(a) + 4 * Math.abs(Math.sin(a)))] : [f, r, z];
    }

    // The opposite of fall.
    unfall([f, r, z]) {
      const a = this.pose.fall;
      if (!a) return [f, r, z];
      const h = z - 4 * Math.abs(Math.sin(a));
      return [f * Math.cos(a) + h * Math.sin(a), r, h * Math.cos(a) - f * Math.sin(a)];
    }
    // The closest place of the cloak, if there is one within reach: which way is out, and
    // how far q is outside. q is a position after the fall.
    nearCloth(q, reach) {
      const { points, columns, rows } = this.cloth;
      let best = reach * reach, at = -1;
      for (let j = 1; j < rows - 1; j++)
        for (let i = 1; i < columns - 1; i++) {
          const o = (j * columns + i) * 3, d = (points[o] - q[0]) ** 2 + (points[o + 1] - q[1]) ** 2 + (points[o + 2] - q[2]) ** 2;
          if (d < best) [best, at] = [d, o];
        }
      if (at < 0) return null;
      const get = (o) => [points[o], points[o + 1], points[o + 2]], out = unit(cross(sub(get(at + 3), get(at - 3)), sub(get(at + columns * 3), get(at - columns * 3))));
      const outside = dot(sub(q, get(at)), out);
      return { out, outside, beside: Math.sqrt(Math.max(0, best - outside * outside)) };
    }
    // Moves a position to the outer side of the cloak, if it is close to it.
    overCloth(p, gap) {
      const q = this.fall(p), near = this.nearCloth(q, 3.5), missing = near ? gap - near.outside : 0;
      return missing > 0 ? this.unfall(add(q, near.out, missing)) : p;
    }
    // The cloak lies on the clothes and presses them to the body. What is a little outside
    // of it moves to its inner side. What is far outside, as a raised arm, stays there, and
    // also what is beside the edge of the cloak. The clothes never go into the skin: most
    // is how far they can move. from is the first surface of the clothes.
    pressClothes(from, gap = 0.15, reach = 2.5, most = 1.2) {
      if (!this.cloth) return;
      for (const { points } of this.surfaces.slice(from))
        points.forEach((q, i) => {
          const near = this.nearCloth(q, reach);
          if (near && near.beside < 1.5 && near.outside > -gap) points[i] = add(q, near.out, -Math.min(most, gap + near.outside));
        });
    }

    // ---- Surfaces ----
    // A closed tube. point(t, angle) gives { at, color, shine }, with t from 0
    // to 1 along the tube. Its first and last ring should be very small. Between
    // surfaces made with fine = true, edges stay visible, as between fingers.
    surface(rings, sides, point) {
      const points = [], colors = [], shines = [], normals = [];
      for (let i = 0; i <= rings; i++)
        for (let k = 0; k < sides; k++) {
          const { at, color, shine = 0 } = point(i / rings, (k * TAU) / sides);
          points.push(this.fall(at));
          colors.push(color);
          shines.push(shine);
        }
      const index = (i, k) => i * sides + ((k + sides) % sides);
      let outside = 0;
      for (let i = 0; i <= rings; i++) {
        let centre = [0, 0, 0];
        for (let k = 0; k < sides; k++) centre = add(centre, points[index(i, k)], 1 / sides);
        for (let k = 0; k < sides; k++) {
          const along = sub(points[index(Math.min(rings, i + 1), k)], points[index(Math.max(0, i - 1), k)]);
          const around = sub(points[index(i, k + 1)], points[index(i, k - 1)]);
          const n = unit(cross(around, along));
          normals.push(n);
          outside += dot(n, sub(points[index(i, k)], centre));
        }
      }
      if (outside < 0) for (const n of normals) for (const axis of [0, 1, 2]) n[axis] = -n[axis];
      this.surfaces.push({ points, normals, colors, shines, rings, sides, fine: this.fine });
    }
    // A limb over a middle joint. radius(t) gives [to the front, to the side],
    // and t is 1 at the joint and 2 at the end. The joint is a little round.
    // moved(t, at, out) may move a finished point. out is the way to the outside.
    // Only the part between the two places in range is made.
    limb([a, b, c], front, radius, look, moved = null, sides = 16, rings = 28, range = [0, 2]) {
      const ROUND = 0.22, first = sub(b, a), second = sub(c, b);
      const centre = (t) => {
        if (Math.abs(t - 1) >= ROUND) return t < 1 ? add(a, first, t) : add(b, second, t - 1);
        const from = add(b, first, -ROUND), to = add(b, second, ROUND), x = (t - 1 + ROUND) / (2 * ROUND);
        return add(add(add([0, 0, 0], from, (1 - x) ** 2), b, 2 * x * (1 - x)), to, x * x);
      };
      this.surface(rings, sides, (share, angle) => {
        const t = range[0] + share * (range[1] - range[0]), bent = step(1 - ROUND, 1 + ROUND, t);
        const along = unit(add(add([0, 0, 0], unit(first), 1 - bent), unit(second), bent));
        const u = unit(add(front, along, -dot(front, along))), v = cross(along, u), [rf, rs] = radius(t, angle);
        const at = add(add(centre(t), u, Math.cos(angle) * rf), v, Math.sin(angle) * rs);
        return { at: moved ? moved(t, at, unit(sub(at, centre(t)))) : at, ...look(t, angle) };
      });
    }
  }

  Object.assign(NV, { CLOAKS, RealFigure, realMath: { curve, bump, step, add, sub, unit, cross, dot } });
})((globalThis.NV ??= {}));
