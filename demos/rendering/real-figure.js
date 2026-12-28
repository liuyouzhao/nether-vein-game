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

  class RealFigure {
    constructor(figure) {
      this.figure = figure;
      this.female = figure.bodyType === "female";
      this.size = NV.realBody(figure.bodyType, figure.build);
      this.pose = NV.realPose(figure.animation, figure.frame, figure.attackHand === "offHand" ? -1 : 1, this.size);
      this.surfaces = [];
      this.fine = false;
      this.buildSkeleton();
    }

    buildSkeleton() {
      const { size, pose } = this;
      // Knees and elbows of a lying body bend along the ground.
      const bend = (standing, lying) => standing.map((v, i) => v + (lying[i] - v) * pose.lying);
      this.legs = {};
      this.arms = {};
      for (const s of [1, -1]) {
        const hip = [pose.shift[0], size.hipWidth * s + pose.shift[1], size.hip - pose.drop + pose.lift], foot = add(pose.feet[s], [0, 0, pose.lift]);
        const leg = middleJoint(hip, foot, size.thigh, size.shin, bend([1, 0.12 * s, 0], [0.1, s, 0]));
        this.legs[s] = { hip, knee: leg.joint, ankle: leg.end };
        const shoulder = this.lean([0, size.shoulderWidth * s, size.shoulder]), hand = this.lean(pose.hands[s], 1);
        const arm = middleJoint(shoulder, hand, size.upperArm, size.forearm, bend(turn(pose.elbows[s], pose.twist), [-0.45, 0.75 * s, -0.5]));
        this.arms[s] = { shoulder, elbow: arm.joint, wrist: arm.end };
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
      const { nod, twist } = this.pose, { neck } = this.size, [f, r, z] = turn(p, twist * -0.75), h = z - neck;
      return this.lean([f * Math.cos(nod) + h * Math.sin(nod), r, neck + h * Math.cos(nod) - f * Math.sin(nod)]);
    }
    // The whole figure falls on its back when it dies.
    fall([f, r, z]) {
      const a = this.pose.fall;
      return a ? [f * Math.cos(a) - z * Math.sin(a), r, Math.max(0.3, z * Math.cos(a) + f * Math.sin(a) + 4 * Math.sin(a))] : [f, r, z];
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
    limb([a, b, c], front, radius, look, moved = null, sides = 16, rings = 28) {
      const ROUND = 0.22, first = sub(b, a), second = sub(c, b);
      const centre = (t) => {
        if (Math.abs(t - 1) >= ROUND) return t < 1 ? add(a, first, t) : add(b, second, t - 1);
        const from = add(b, first, -ROUND), to = add(b, second, ROUND), x = (t - 1 + ROUND) / (2 * ROUND);
        return add(add(add([0, 0, 0], from, (1 - x) ** 2), b, 2 * x * (1 - x)), to, x * x);
      };
      this.surface(rings, sides, (share, angle) => {
        const t = share * 2, bent = step(1 - ROUND, 1 + ROUND, t);
        const along = unit(add(add([0, 0, 0], unit(first), 1 - bent), unit(second), bent));
        const u = unit(add(front, along, -dot(front, along))), v = cross(along, u), [rf, rs] = radius(t, angle);
        const at = add(add(centre(t), u, Math.cos(angle) * rf), v, Math.sin(angle) * rs);
        return { at: moved ? moved(t, at, unit(sub(at, centre(t)))) : at, ...look(t, angle) };
      });
    }
  }

  Object.assign(NV, { RealFigure, realMath: { curve, bump, step, add, sub, unit, cross, dot } });
})((globalThis.NV ??= {}));
