// The Greybox figure: a small 3D model of simple shapes, turned to a Facing.
// It has the skeleton and the shapes. How each art looks is in greybox-art.js.
((NV) => {
  const TAU = Math.PI * 2, HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53;
  const DARK = "#14111e";
  const HIP = 21, SHOULDER = 35, NECK = 38;
  const LIMB = { thigh: 10.4, shin: 10.6, upperArm: 8.8, forearm: 9 };

  // Groups from back to front. Inside a group, parts are sorted by depth and
  // then by Layer, so an outer Layer always covers an inner one on the same limb.
  const GROUP = { behind: 0, farArm: 1, farHeld: 2, farFist: 3, legs: 4, torso: 5, back: 6, head: 7, front: 8, fist: 9 };

  // The middle joint of a limb. bend is the direction in which it points.
  function middleJoint(a, b, first, second, bend) {
    const d = b.map((v, i) => v - a[i]);
    const length = Math.min(Math.hypot(...d), first + second - 0.01), n = d.map((v) => v / (Math.hypot(...d) || 1));
    const along = (first * first - second * second + length * length) / (2 * length);
    const side = Math.sqrt(Math.max(0, first * first - along * along));
    const dot = bend[0] * n[0] + bend[1] * n[1] + bend[2] * n[2];
    const up = bend.map((v, i) => v - dot * n[i]), size = Math.hypot(...up) || 1;
    return { joint: a.map((v, i) => v + n[i] * along + (up[i] / size) * side), end: a.map((v, i) => v + n[i] * length) };
  }

  class GreyboxFigure {
    constructor(ctx, figure) {
      this.ctx = ctx;
      this.figure = figure;
      this.female = figure.bodyType === "female";
      const angle = (figure.facing * Math.PI) / 4;
      this.cos = Math.cos(angle);
      this.sin = Math.sin(angle);
      this.parts = [];
      this.held = {};
      this.heldPlace = {};
      for (const l of figure.layers) {
        const s = { mainHand: 1, offHand: -1 }[l.slot];
        if (!s) continue;
        this.held[s] = l.art;
        this.heldPlace[s] = l.place;
      }
      this.pose = NV.greyboxPose(figure.animation, figure.frame, this.held, figure.attackHand === "offHand" ? -1 : 1);
      this.buildSkeleton();
    }

    buildSkeleton() {
      const p = this.pose, width = this.female ? 8 : 9.2;
      const hip = HIP - p.drop + p.lift;
      this.legs = {};
      this.arms = {};
      for (const s of [1, -1]) {
        const top = [0, 4.2 * s, hip], foot = [p.feet[s][0], p.feet[s][1], p.feet[s][2] + 2 + p.lift];
        const leg = middleJoint(top, foot, LIMB.thigh, LIMB.shin, [1, 0.1 * s, 0]);
        this.legs[s] = { hip: top, knee: leg.joint, ankle: leg.end };
        const shoulder = this.lean([0, width * s, SHOULDER]), hand = this.lean(p.hands[s]);
        const arm = middleJoint(shoulder, hand, LIMB.upperArm, LIMB.forearm, [-0.7, 0.5 * s, -0.5]);
        this.arms[s] = { shoulder, elbow: arm.joint, hand: arm.end };
      }
    }

    // ---- Positions ----
    // Upper body: leans at the hip and follows its height.
    lean([f, r, z]) {
      const { lean, drop, lift } = this.pose, h = z - HIP;
      return [f * Math.cos(lean) + h * Math.sin(lean), r, HIP + h * Math.cos(lean) - f * Math.sin(lean) - drop + lift];
    }
    // Head: also nods at the neck.
    nod([f, r, z]) {
      const { nod } = this.pose, h = z - NECK;
      return this.lean([f * Math.cos(nod) + h * Math.sin(nod), r, NECK + h * Math.cos(nod) - f * Math.sin(nod)]);
    }
    // The whole figure falls on its back when it dies.
    fall([f, r, z]) {
      const a = this.pose.fall;
      if (!a) return [f, r, z];
      return [f * Math.cos(a) - z * Math.sin(a), r, Math.max(0.5, z * Math.cos(a) + f * Math.sin(a) + 5 * Math.sin(a))];
    }
    depthOf([f, r]) {
      return (f * (this.cos + this.sin) + r * (this.cos - this.sin)) * HALF_ROOT;
    }
    screen(p) {
      const q = this.fall(p);
      return [(q[0] * (this.cos - this.sin) - q[1] * (this.sin + this.cos)) * HALF_ROOT, this.depthOf(q) * FLATTEN - q[2]];
    }
    // True when a surface with this direction can be seen.
    faces(from, to) {
      const a = this.fall(from), b = this.fall(to), n = b.map((v, i) => v - a[i]);
      return this.depthOf(n) * 0.85 + n[2] * FLATTEN > -0.02;
    }
    seesFront() {
      return this.faces([0, 0, 26], [1, 0, 26]);
    }

    // ---- Parts ----
    add(group, depth, layer, draw) {
      this.parts.push({ group: GROUP[group], depth, layer, draw });
    }
    // An arm behind the body is drawn first, so that its item can cover it.
    armGroup(s) {
      return this.heldPlace[s] === "arm" ? "farArm" : "torso";
    }
    armDepth(s) {
      const { shoulder, hand } = this.arms[s];
      return this.depthOf([(shoulder[0] + hand[0]) / 2, (shoulder[1] + hand[1]) / 2]);
    }
    legDepth(s) {
      return this.depthOf(this.legs[s].knee);
    }
    draw() {
      this.parts.sort((a, b) => a.group - b.group || a.depth - b.depth || a.layer - b.layer);
      for (const part of this.parts) part.draw();
    }

    // ---- Shapes ----
    path(points) {
      this.ctx.beginPath();
      points.forEach(([x, y], i) => (i ? this.ctx.lineTo(x, y) : this.ctx.moveTo(x, y)));
    }
    fill(points, color, edge = DARK, width = 1.4) {
      this.path(points);
      this.ctx.closePath();
      if (color) {
        this.ctx.fillStyle = color;
        this.ctx.fill();
      }
      if (edge) {
        this.ctx.strokeStyle = edge;
        this.ctx.lineWidth = width;
        this.ctx.stroke();
      }
    }
    plate(points, color, edge, width) {
      this.fill(points.map((p) => this.screen(p)), color, edge, width);
    }
    line(points, color, width, dash = []) {
      if (points.length < 2) return;
      this.path(points.map((p) => this.screen(p)));
      this.ctx.setLineDash(dash);
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = width;
      this.ctx.stroke();
      this.ctx.setLineDash([]);
    }
    // A round limb with an outline. mail adds rings of chain mail.
    limb(points, color, width, mail = null) {
      this.line(points, DARK, width + 2.4);
      this.line(points, color, width);
      if (mail) for (const w of [width * 0.75, width * 0.25]) this.line(points, mail, w, [0.7, 1.3]);
    }
    ball(p, rx, ry, color, edge = DARK, width = 1.4) {
      const [x, y] = this.screen(p);
      this.ctx.beginPath();
      this.ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      this.ctx.fillStyle = color;
      this.ctx.fill();
      if (edge) {
        this.ctx.strokeStyle = edge;
        this.ctx.lineWidth = width;
        this.ctx.stroke();
      }
    }
    glow(p, radius, color, strength) {
      const [x, y] = this.screen(p), g = this.ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color + Math.round(strength * 255).toString(16).padStart(2, "0"));
      g.addColorStop(1, color + "00");
      this.ctx.fillStyle = g;
      this.ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Upright rings: [half depth, half width, height, forward offset]. place is
    // lean() for the upper body and nod() for the head.
    ringPoint([rf, rr, z, f = 0], angle) {
      return [f + Math.cos(angle) * rf, Math.sin(angle) * rr, z];
    }
    // The outline around several rings, for example a chest or a skirt.
    hull(place, rings, color, edge = DARK, width = 1.4) {
      // Rings are joined in pairs, so the outline can be narrow in the middle.
      const shapes = [];
      for (let i = 0; i + 1 < rings.length; i++) {
        const points = [];
        for (const ring of [rings[i], rings[i + 1]])
          for (let k = 0; k < 20; k++) points.push(this.screen(place(this.ringPoint(ring, (k * TAU) / 20))));
        shapes.push(convexHull(points));
      }
      if (edge) for (const s of shapes) this.fill(s, null, edge, width * 2);
      for (const s of shapes) this.fill(s, color, color, 0.3);
    }
    // The visible runs of an arc on a ring. Angle 0 is the front.
    arcs(place, ring, from = -Math.PI, to = Math.PI) {
      const n = 32, full = to - from > TAU - 0.01, centre = place([ring[3] ?? 0, 0, ring[2]]);
      const angles = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
      const seen = angles.map((a) => this.faces(centre, place(this.ringPoint(ring, a))));
      const runs = [];
      let run = null;
      angles.forEach((a, i) => {
        if (!seen[i]) return (run = null);
        if (!run) runs.push((run = []));
        run.push(a);
      });
      // On a full ring, the first and the last run are one.
      if (full && runs.length > 1 && seen[0] && seen[n]) runs[0] = [...runs.pop(), ...runs[0].slice(1)];
      return runs.filter((r) => r.length > 1);
    }
    band(place, low, high, color, { from, to, edge = null, width = 1.2 } = {}) {
      for (const run of this.arcs(place, low, from, to))
        this.plate(
          [...run.map((a) => place(this.ringPoint(low, a))), ...[...run].reverse().map((a) => place(this.ringPoint(high, a)))],
          color,
          edge,
          width,
        );
    }
    ringLine(place, ring, color, width, { from, to, dash } = {}) {
      for (const run of this.arcs(place, ring, from, to)) this.line(run.map((a) => place(this.ringPoint(ring, a))), color, width, dash);
    }
  }

  function convexHull(points) {
    const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(q);
      }
      out.pop();
      return out;
    };
    return [...half(p), ...half(p.reverse())];
  }

  Object.assign(NV, { GreyboxFigure, GREYBOX_DARK: DARK });
})((globalThis.NV ??= {}));
