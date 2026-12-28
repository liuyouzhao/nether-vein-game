// How the Greybox adapter draws each art. Every entry adds its parts to a
// GreyboxFigure. m is the figure, tint the colour of the item, and n the number
// of its Layer, which decides what covers what on the same limb.
((NV) => {
  const TAU = Math.PI * 2, DARK = NV.GREYBOX_DARK;
  const STEEL = "#b9bec6", STEEL_LIT = "#e6ebf0", MAIL = "#555c69", MAIL_LIT = "#98a1ae", GOLD = "#e7b45c", LINEN = "#efe8da";
  const SIDES = [1, -1];

  function shade(hex, amount) {
    const to = amount > 0 ? 255 : 0, k = Math.abs(amount);
    return "#" + [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return Math.round(v + (to - v) * k).toString(16).padStart(2, "0");
    }).join("");
  }
  const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  // Rings of the chest, from the hip to the neck. grow makes an outer Layer wider.
  function chest(m, grow = 0) {
    const w = m.female ? -0.9 : 0;
    return [
      [5 + grow, 7 + grow + (m.female ? 0.3 : 0), 18],
      [4.6 + grow, 6.6 + grow + w, 25],
      [5.6 + grow, 8.4 + grow + w, 33],
      [3.4 + grow, 5.4 + grow, 37],
    ];
  }
  const lean = (m) => (p) => m.lean(p);
  const nod = (m) => (p) => m.nod(p);

  function sleeves(m, n, color, width, until, mail) {
    for (const s of SIDES) {
      const { shoulder, elbow, hand } = m.arms[s];
      const path = until <= 1 ? [shoulder, between(shoulder, elbow, until)] : [shoulder, elbow, between(elbow, hand, until - 1)];
      m.add(m.armGroup(s), m.armDepth(s), n, () => m.limb(path, color, width, mail));
    }
  }
  function trousers(m, n, color, width, until, mail) {
    for (const s of SIDES) {
      const { hip, knee, ankle } = m.legs[s];
      const path = until <= 1 ? [hip, between(hip, knee, until)] : [hip, knee, between(knee, ankle, until - 1)];
      m.add("legs", m.legDepth(s), n, () => m.limb(path, color, width, mail));
    }
  }
  function feet(m, n, color, size) {
    for (const s of SIDES) {
      const [f, r, z] = m.legs[s].ankle;
      m.add("legs", m.legDepth(s), n, () => m.limb([[f - 0.8, r, z - 0.4], [f + 4, r + 0.5 * s, z - 0.8]], color, size));
    }
  }
  function mailRows(m, grow, low, high) {
    for (let z = low; z <= high; z += 1.9) {
      const w = m.female ? -0.9 : 0, k = Math.abs(z - 25) / 9;
      m.ringLine(lean(m), [4.8 + grow + k, 6.9 + grow + w + k * 1.3, z], MAIL_LIT, 0.9, { dash: [0.8, 1.2] });
    }
  }

  const ART = {
    body(m, tint, n) {
      const shadow = shade(tint, -0.18);
      trousers(m, n, tint, 5, 2);
      feet(m, n, tint, 3.4);
      m.add("torso", 0, n, () => {
        m.hull(lean(m), chest(m), tint);
        // Underwear is part of the body.
        const [hip, waist, breast] = chest(m, 0.15);
        m.band(lean(m), hip, [5, 7.1, 22], LINEN);
        if (m.female) m.band(lean(m), [5.4, 7.2, 28.5], [5.8, 7.8, 32.5], LINEN);
        else {
          m.band(lean(m), [waist[0], waist[1], 22], [breast[0], breast[1], 32], LINEN);
          for (const s of SIDES) m.line([m.lean([3.5, 4 * s, 32]), m.lean([1, 4.6 * s, 36.6])], LINEN, 1.8);
        }
      });
      for (const s of SIDES) {
        const { shoulder, elbow, hand } = m.arms[s];
        m.add(m.armGroup(s), m.armDepth(s), n, () => m.limb([shoulder, elbow, hand], tint, 4.2));
        // A fist closes in front of what it holds, but a shield covers it.
        const group = m.held[s] === "shield" ? null : { front: "fist", arm: "farFist" }[m.heldPlace[s]];
        m.add(group ?? m.armGroup(s), m.armDepth(s), 90, () => m.ball(hand, 2.6, 2.6, tint, DARK, 1.2));
      }
      m.add("head", 0, n, () => {
        m.line([m.lean([0, 0, 36]), m.nod([0, 0, 40])], shadow, 5);
        m.ball(m.nod([0.4, 0, 45.5]), 7, 7.8, tint);
        for (const s of SIDES) {
          const ear = [0, 7 * s, 45], eye = [6.5, 2.9 * s, 45.6];
          if (m.faces(m.nod([0, 0, 45]), m.nod(ear))) m.ball(m.nod(ear), 1.4, 2, tint, DARK, 0.9);
          if (!m.faces(m.nod([0, 0, 45.6]), m.nod([6.5, 3.4 * s, 44]))) continue;
          if (m.figure.animation === "death" && m.figure.frame > 7) m.line([m.nod([6.5, 2 * s, 45]), m.nod([6.2, 4 * s, 45])], "#2a1c26", 1);
          else m.ball(m.nod(eye), 1, 1.6, "#2a1c26", null);
          m.line([m.nod([6.6, 1.8 * s, 48.2]), m.nod([6, 4.4 * s, 48.4])], shade(tint, -0.55), 0.9);
        }
        if (m.faces(m.nod([0, 0, 42]), m.nod([6, 0, 40]))) m.line([m.nod([6.6, -1.4, 41.4]), m.nod([6.6, 1.4, 41.4])], shade(tint, -0.4), 0.9);
      });
    },

    "short-hair"(m, tint, n) {
      m.add("head", 0, n, () => {
        m.band(nod(m), [7.4, 7.3, 41.5], [7.6, 7.5, 50], tint, { from: 1.15, to: TAU - 1.15 });
        m.hull(nod(m), [[7.4, 7.4, 49], [6, 6, 53], [2.5, 2.5, 55]], tint, DARK, 0.7);
        m.band(nod(m), [7.9, 7.6, 48.6], [7.4, 7.4, 51], tint, { from: -1.3, to: 1.3 });
        m.ringLine(nod(m), [5.6, 5.6, 53], shade(tint, 0.3), 1, { from: -1, to: 1 });
      });
    },
    "long-hair"(m, tint, n) {
      m.add("head", 0, n, () => {
        const back = m.faces([0, 0, 40], [-1, 0, 40]);
        if (back) m.hull(nod(m), [[4, 7.6, 46, -3], [3.2, 7.4, 34, -5], [2, 4, 28, -5.5]], tint, DARK, 0.7);
        m.band(nod(m), [7.6, 7.6, 36], [7.7, 7.6, 50], tint, { from: 1.05, to: TAU - 1.05 });
        m.hull(nod(m), [[7.6, 7.6, 49], [6.2, 6.2, 53], [2.5, 2.5, 55]], tint, DARK, 0.7);
        m.band(nod(m), [8, 7.7, 48.4], [7.6, 7.6, 51], tint, { from: -1.3, to: 1.3 });
        for (const a of [1.7, 2.6, 3.7, 4.6]) {
          const p = (z) => m.nod(m.ringPoint([7.8, 7.7, z], a));
          if (m.faces(m.nod([0, 0, 44]), p(44))) m.line([p(37), p(49)], shade(tint, -0.25), 0.8);
        }
      });
    },
    "full-helmet"(m, tint, n) {
      m.add("head", 0, n, () => {
        const place = nod(m);
        const drawPlume = () => {
          const plume = [[2, 0, 55], [-3, 0, 59], [-9, 0, 58], [-13, 0, 51], [-13.5 - m.pose.sway * 0.4, 0, 45]].map(place);
          m.line(plume, DARK, 7.4);
          m.line(plume, tint, 5);
          m.line(plume.slice(0, 4), shade(tint, 0.35), 1.4);
        };
        // Lying on its back, the figure covers the plume.
        const lying = m.pose.fall > 0.8;
        if (lying) drawPlume();
        m.hull(place, [[7.6, 7, 37.5], [8.2, 8, 42], [8.2, 8, 49], [5.5, 5.5, 54], [1.5, 1.5, 55.6]], STEEL);
        m.band(place, [8.4, 8, 39], [8.5, 8.1, 47.5], DARK, { from: -0.85, to: 0.85 });
        for (const s of SIDES) {
          const eye = m.nod([7.6, 3 * s, 45.2]);
          if (m.faces(m.nod([0, 0, 45.2]), m.nod([7, 3.4 * s, 44]))) m.line([eye, m.nod([7, 4.6 * s, 45.6])], "#ffe9b0", 1.5);
        }
        m.ringLine(place, [8.5, 8.2, 48], GOLD, 1.5, { from: -1.6, to: 1.6 });
        m.ringLine(place, [8, 7.4, 38], STEEL_LIT, 1);
        if (m.seesFront()) m.line([m.nod([8.8, 0, 50]), m.nod([8.9, 0, 38.5])], GOLD, 1.6);
        if (!lying) drawPlume();
      });
    },
    "wizard-hat"(m, tint, n) {
      m.add("head", 0, n, () => {
        const place = nod(m);
        m.hull(place, [[13, 13, 49.4], [12.6, 12.6, 50.2]], shade(tint, -0.2), GOLD, 0.7);
        m.hull(place, [[8, 8, 50.5], [5, 5, 60, -1], [2.4, 2.4, 67, -4], [0.6, 0.6, 71, -9]], tint);
        m.band(place, [8.1, 8.1, 51], [7.5, 7.5, 53.6], GOLD);
        if (m.seesFront()) m.ball(m.nod([8.4, 0, 52.4]), 1.7, 1.7, "#8fd4ff", DARK, 0.9);
      });
    },

    shirt(m, tint, n) {
      m.add("torso", 0, n, () => {
        m.hull(lean(m), [[5.6, 7.6, 16.5], ...chest(m, 0.5).slice(1)], tint);
        if (m.seesFront()) m.line([m.lean([5.9, 0, 35]), m.lean([5.6, 0, 27])], shade(tint, -0.35), 1);
      });
      sleeves(m, n, tint, 5.2, 1.35);
    },
    "mail-shirt"(m, tint, n) {
      m.add("torso", 0, n, () => {
        m.hull(lean(m), [[6.4, 8.4, 15.4], ...chest(m, 1).slice(1)], MAIL);
        mailRows(m, 1.1, 16.6, 36);
        m.band(lean(m), [6, 8, 19.6], [5.9, 7.9, 21.6], "#7a5233");
      });
      sleeves(m, n, MAIL, 5.4, 1.8, MAIL_LIT);
    },
    "plate-armour"(m, tint, n) {
      m.add("torso", 0, n, () => {
        const place = lean(m), [, waist, breast, neck] = chest(m, 1.8);
        m.hull(place, [[waist[0], waist[1], 22.5], breast, neck], STEEL);
        m.band(place, [7.4, 9.2, 18.2], [6.6, 8.6, 22.5], STEEL, { edge: DARK });
        m.ringLine(place, [7.1, 8.9, 20.2], shade(STEEL, -0.3), 1);
        m.band(place, [6.7, 8.7, 21.6], [6.6, 8.6, 23.6], "#7a5233", { edge: DARK, width: 0.8 });
        if (m.seesFront()) {
          m.line([m.lean([7.7, 0, 34.5]), m.lean([6.7, 0, 24])], STEEL_LIT, 1.4);
          m.plate([[7.8, 0, 33.5], [7.6, 2.4, 30.8], [7.2, 0, 28], [7.6, -2.4, 30.8]].map((p) => m.lean(p)), tint, GOLD, 0.9);
        }
        m.ringLine(place, [5.4, 7.4, 36.8], GOLD, 1.3);
      });
      // Shoulder plates. The mail stays visible on the arms.
      for (const s of SIDES)
        m.add(m.armGroup(s), m.armDepth(s), n, () => {
          const { shoulder, elbow } = m.arms[s];
          m.ball(between(shoulder, elbow, 0.12), 5.2, 4.6, STEEL);
          m.ball(between(shoulder, elbow, 0.02), 4, 2.6, STEEL_LIT, tint, 1.3);
        });
    },
    robe(m, tint, n) {
      const sway = m.pose.sway * 0.4;
      m.add("torso", 0, n, () => {
        const place = lean(m), lit = shade(tint, 0.3);
        // The skirt ends above the feet, so a part of the legs stays visible.
        const stride = Math.max(Math.abs(m.pose.feet[1][0]), Math.abs(m.pose.feet[-1][0])) * 0.5;
        const hem = [9 + stride, 11.2, 11.5, -sway];
        m.hull(place, [hem, [6.2, 8.2, 22], ...chest(m, 1.6).slice(2)], tint);
        m.band(place, hem, [hem[0] - 0.3, 10.9, 13.4, -sway], GOLD);
        for (const a of [0.5, -0.5, 1.6, -1.6, 2.7, -2.7]) {
          const low = m.lean(m.ringPoint(hem, a)), high = m.lean(m.ringPoint([6.2, 8.2, 21], a));
          if (m.faces(m.lean([0, 0, 15]), m.lean(m.ringPoint([8, 10, 13], a)))) m.line([between(low, high, 0.2), between(low, high, 0.9)], shade(tint, -0.25), 1);
        }
        if (m.seesFront()) m.line([m.lean([7.4, 0, 34]), m.lean([6.5, 0, 22]), between(m.lean(m.ringPoint(hem, 0)), m.lean([6.4, 0, 22]), 0.15)], lit, 2.4);
        m.band(place, [6.5, 8.5, 20], [6.4, 8.4, 23], shade(tint, -0.45));
        m.band(place, [6.7, 8.7, 20], [6.6, 8.6, 23], GOLD, { from: -0.28, to: 0.28 });
        m.ringLine(place, [5.2, 7.2, 36.8], lit, 2);
      });
      for (const s of SIDES) {
        const { shoulder, elbow, hand } = m.arms[s], cuff = between(elbow, hand, 0.8);
        m.add(m.armGroup(s), m.armDepth(s), n, () => {
          m.limb([shoulder, elbow], tint, 6);
          m.limb([elbow, cuff], tint, 7);
          m.limb([between(elbow, hand, 0.74), cuff], GOLD, 7);
        });
      }
    },

    shorts(m, tint, n) {
      trousers(m, n, tint, 6, 0.8);
      m.add("legs", 50, n, () => m.hull(lean(m), [[5.3, 7.4, 16.5], [5.2, 7.3, 21.5]], tint));
    },
    "mail-leggings"(m, tint, n) {
      trousers(m, n, MAIL, 6, 1.9, MAIL_LIT);
      m.add("legs", 50, n, () => m.hull(lean(m), [[5.5, 7.6, 16], [5.4, 7.5, 21.5]], MAIL));
    },
    "plate-leggings"(m, tint, n) {
      for (const s of SIDES) {
        const { hip, knee, ankle } = m.legs[s];
        m.add("legs", m.legDepth(s), n, () => {
          // Mail stays visible above and below the knee.
          m.limb([between(hip, knee, 0.25), between(hip, knee, 0.72)], STEEL, 6.6);
          m.limb([between(knee, ankle, 0.4), between(knee, ankle, 0.75)], STEEL, 6);
          m.line([between(knee, ankle, 0.42), between(knee, ankle, 0.72)].map(([f, r, z]) => [f + 2, r, z]), STEEL_LIT, 1.2);
          m.ball([knee[0] + 1.4, knee[1], knee[2]], 3.2, 3, STEEL_LIT, tint, 1.3);
        });
      }
    },
    boots(m, tint, n) {
      feet(m, n + 0.1, tint, 4.6);
      for (const s of SIDES) {
        const { knee, ankle } = m.legs[s];
        m.add("legs", m.legDepth(s), n, () => {
          m.limb([between(knee, ankle, 0.75), ankle], tint, 5.8);
          m.line([between(knee, ankle, 0.72), between(knee, ankle, 0.77)], shade(tint, 0.35), 6.4);
        });
      }
    },
    shoes(m, tint, n) {
      feet(m, n, tint, 4.2);
    },

    cloak(m, tint, n) {
      const front = m.figure.layers.findIndex((l) => l.art === "body") < n;
      m.add(front ? "back" : "behind", front ? 0 : 50, n, () => {
        const w = m.pose.sway, step = m.pose.feet[1][0] * 0.15;
        const top = (r) => m.lean([-5.2, r, 36.5]), low = (r, z) => m.lean([-9.5 - w, r + step, z]);
        m.plate([top(-8.5), m.lean([-7.5 - w * 0.4, -11, 22]), low(-12.5, 7), low(-6, 5), low(0, 6.5), low(6, 5), low(12.5, 7), m.lean([-7.5 - w * 0.4, 11, 22]), top(8.5)], tint);
        if (front) for (const r of [-6, 0, 6]) m.line([m.lean([-6.4, r * 0.7, 33]), low(r * 1.15, 9)], shade(tint, 0.3), 1.2);
        m.line([top(-8), top(8)], GOLD, 1.8);
      });
    },

    sword: (m, tint, n, slot) => blade(m, n, slot, { tip: 30, width: 4.2, color: "#eef1f5", guard: 5 }),
    rapier: (m, tint, n, slot) => blade(m, n, slot, { tip: 31, width: 1.6, color: "#e9edf5", guard: 3.6 }),
    staff(m, tint, n, slot) {
      item(m, n, slot, (at) => {
        m.limb([at(-22), at(27)], "#a9774a", 2.6);
        for (const k of [1, -1]) m.line([at(26, 0), at(30, 5 * k), at(35, 3.4 * k)], GOLD, 2);
        m.glow(at(31.5), 14 + m.pose.glow * 16, tint, 0.55 + m.pose.glow * 0.4);
        m.ball(at(31.5), 3.6, 3.6, tint, "#ffffff", 1);
      });
    },
    shield(m, tint, n, slot) {
      item(m, n, slot, () => {
        // Held in front of the forearm, and turned to the outside. Facing
        // south-east it is turned more to the front, and facing east to the
        // viewer, so that its front stays visible.
        const s = slot === "mainHand" ? 1 : -1, [f, r, z] = m.arms[s].hand, a = ({ 0: 0.3, 7: -0.95 }[m.figure.facing] ?? 0.75) * s;
        const nf = Math.cos(a), nr = Math.sin(a);
        const at = (side, up, out = 0) => [f + 2.5 * nf + out * nf - nr * side, r + 2.5 * nr + out * nr + nf * side, z + up];
        const front = m.faces([0, 0, 20], [nf, nr, 20]);
        m.plate([at(-8, 9), at(0, 11), at(8, 9), at(7.4, -3), at(0, -12.5), at(-7.4, -3)], front ? tint : "#5b4232", front ? GOLD : DARK, 2);
        if (front) {
          m.line([at(0, 8, 0.4), at(0, -8.5, 0.4)], GOLD, 2);
          m.line([at(-5.2, 2.5, 0.4), at(5.2, 2.5, 0.4)], GOLD, 2);
        } else m.line([at(-5, 1), at(5, 1)], "#9a7650", 2);
      });
    },
  };

  // Adds an item in a hand. at(along, side) is a position on the item.
  function item(m, n, slot, draw) {
    const s = slot === "mainHand" ? 1 : -1, [f, r, z] = m.arms[s].hand, tilt = m.pose.tilt[s] + m.pose.lean;
    const at = (along, side = 0) => [
      f + Math.sin(tilt) * along + Math.cos(tilt) * side,
      r + 0.14 * s * along,
      z + Math.cos(tilt) * along - Math.sin(tilt) * side,
    ];
    m.add({ front: "front", arm: "farHeld", behind: "behind" }[m.heldPlace[s]], 0, n, () => draw(at));
  }
  function blade(m, n, slot, { tip, width, color, guard }) {
    item(m, n, slot, (at) => {
      m.limb([at(3), at(tip)], color, width);
      if (width > 3) m.line([at(5), at(tip - 4)], "#ffffff", 1);
      m.limb([at(-4), at(2)], "#7a5233", 2);
      m.limb([at(3, -guard), at(3, guard)], GOLD, 1.8);
    });
  }

  Object.assign(NV, { GREYBOX_ART: ART });
})((globalThis.NV ??= {}));
