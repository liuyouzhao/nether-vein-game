#include "rendering-layer/greybox/art.h"

#include <cmath>
#include <map>
#include <stdexcept>

namespace nv::greybox {
namespace {

const ::Color kSteel = hex("#b9bec6"), kSteelLit = hex("#e6ebf0"), kMail = hex("#555c69"), kMailLit = hex("#98a1ae");
const ::Color kGold = hex("#e7b45c"), kLinen = hex("#efe8da"), kLeather = hex("#7a5233"), kEye = hex("#2a1c26");

using M = GreyboxFigure;
using Art = void (*)(M& m, ::Color tint, int n, const FigureLayer& layer);

// ---- Shared shapes ----

// Rings of the chest, from the hip to the neck. grow makes an outer Layer wider.
struct Chest {
  Ring hip, waist, breast, neck;
};
Chest chest(const M& m, double grow = 0) {
  const double w = m.female() ? -0.9 : 0;
  return {{5 + grow, 7 + grow + (m.female() ? 0.3 : 0), 18},
          {4.6 + grow, 6.6 + grow + w, 25},
          {5.6 + grow, 8.4 + grow + w, 33},
          {3.4 + grow, 5.4 + grow, 37}};
}

// A part of a limb with two bones. until is 1 at the middle joint and 2 at the end.
Points limbPath(const Point& a, const Point& b, const Point& c, double until) {
  if (until <= 1) return {a, between(a, b, until)};
  return {a, b, between(b, c, until - 1)};
}
void addSleeves(M& m, int n, ::Color color, double width, double until, ::Color mail = kNone) {
  for (int s : kSides)
    m.add(m.armGroup(s), m.armDepth(s), n, [=, &m] {
      m.limb(limbPath(m.arms[s].shoulder, m.arms[s].elbow, m.arms[s].hand, until), color, width, mail);
    });
}
void addTrousers(M& m, int n, ::Color color, double width, double until, ::Color mail = kNone) {
  for (int s : kSides)
    m.add(Group::Legs, m.legDepth(s), n, [=, &m] {
      m.limb(limbPath(m.legs[s].hip, m.legs[s].knee, m.legs[s].ankle, until), color, width, mail);
    });
}
void addFeet(M& m, int n, ::Color color, double size) {
  for (int s : kSides)
    m.add(Group::Legs, m.legDepth(s), n, [=, &m] {
      const Point& a = m.legs[s].ankle;
      m.limb({{a.f - 0.8, a.r, a.z - 0.4}, {a.f + 4, a.r + 0.5 * s, a.z - 0.8}}, color, size);
    });
}
constexpr double kHipDepth = 50;  // Shorts and mail around the hip cover both legs.

// ---- Body ----

void drawTrunk(M& m, ::Color skin) {
  const Chest naked = chest(m), linen = chest(m, 0.15);
  m.hull(Place::Body, {naked.hip, naked.waist, naked.breast, naked.neck}, skin);
  // Underwear is part of the body.
  m.band(Place::Body, linen.hip, {5, 7.1, 22}, kLinen);
  if (m.female()) return m.band(Place::Body, {5.4, 7.2, 28.5}, {5.8, 7.8, 32.5}, kLinen);
  m.band(Place::Body, {linen.waist.halfDepth, linen.waist.halfWidth, 22}, {linen.breast.halfDepth, linen.breast.halfWidth, 32}, kLinen);
  for (int s : kSides) m.line({m.body({3.5, 4.0 * s, 32}), m.body({1, 4.6 * s, 36.6})}, kLinen, 1.8);
}
void drawHead(M& m, ::Color skin) {
  m.line({m.body({0, 0, 36}), m.head({0, 0, 40})}, shade(skin, -0.18), 5);
  m.ball(m.head({0.4, 0, 45.5}), 7, 7.8, skin);
  const bool asleep = m.figure.animation == Animation::Death && m.figure.frame >= kFrameCount / 2;
  for (int s : kSides) {
    const Point ear = m.head({0, 7.0 * s, 45});
    if (m.faces(m.head({0, 0, 45}), ear)) m.ball(ear, 1.4, 2, skin, kDark, 0.9);
    if (!m.faces(m.head({0, 0, 45.6}), m.head({6.5, 3.4 * s, 44}))) continue;
    if (asleep) m.line({m.head({6.5, 2.0 * s, 45}), m.head({6.2, 4.0 * s, 45})}, kEye, 1);
    else m.ball(m.head({6.5, 2.9 * s, 45.6}), 1, 1.6, kEye, kNone);
    m.line({m.head({6.6, 1.8 * s, 48.2}), m.head({6, 4.4 * s, 48.4})}, shade(skin, -0.55), 0.9);
  }
  if (m.faces(m.head({0, 0, 42}), m.head({6, 0, 40})))
    m.line({m.head({6.6, -1.4, 41.4}), m.head({6.6, 1.4, 41.4})}, shade(skin, -0.4), 0.9);
}
// A fist closes in front of what it holds, but a shield covers it.
Group fistGroup(const M& m, int side) {
  const FigureLayer* item = m.held[side];
  if (!item || item->art == "shield" || item->place == HeldPlace::Behind) return m.armGroup(side);
  return item->place == HeldPlace::Front ? Group::Fist : Group::FarFist;
}
void addBody(M& m, ::Color skin, int n, const FigureLayer&) {
  addTrousers(m, n, skin, 5, 2);
  addFeet(m, n, skin, 3.4);
  m.add(Group::Torso, 0, n, [=, &m] { drawTrunk(m, skin); });
  addSleeves(m, n, skin, 4.2, 2);
  for (int s : kSides) m.add(fistGroup(m, s), m.armDepth(s), 90, [=, &m] { m.ball(m.arms[s].hand, 2.6, 2.6, skin, kDark, 1.2); });
  m.add(Group::Head, 0, n, [=, &m] { drawHead(m, skin); });
}

// ---- Head ----

void addShortHair(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Head, 0, n, [=, &m] {
    m.band(Place::Head, {7.4, 7.3, 41.5}, {7.6, 7.5, 50}, tint, {1.15, kTau - 1.15});
    m.hull(Place::Head, {{7.4, 7.4, 49}, {6, 6, 53}, {2.5, 2.5, 55}}, tint, kDark, 0.7);
    m.band(Place::Head, {7.9, 7.6, 48.6}, {7.4, 7.4, 51}, tint, {-1.3, 1.3});
    m.ringLine(Place::Head, {5.6, 5.6, 53}, shade(tint, 0.3), 1, {-1, 1});
  });
}
void addLongHair(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Head, 0, n, [=, &m] {
    if (m.faces({0, 0, 40}, {-1, 0, 40}))
      m.hull(Place::Head, {{4, 7.6, 46, -3}, {3.2, 7.4, 34, -5}, {2, 4, 28, -5.5}}, tint, kDark, 0.7);
    m.band(Place::Head, {7.6, 7.6, 36}, {7.7, 7.6, 50}, tint, {1.05, kTau - 1.05});
    m.hull(Place::Head, {{7.6, 7.6, 49}, {6.2, 6.2, 53}, {2.5, 2.5, 55}}, tint, kDark, 0.7);
    m.band(Place::Head, {8, 7.7, 48.4}, {7.6, 7.6, 51}, tint, {-1.3, 1.3});
    for (double a : {1.7, 2.6, 3.7, 4.6}) {
      const auto strand = [&](double z) { return m.head(Ring{7.8, 7.7, z}.point(a)); };
      if (m.faces(m.head({0, 0, 44}), strand(44))) m.line({strand(37), strand(49)}, shade(tint, -0.25), 0.8);
    }
  });
}
void drawPlume(M& m, ::Color tint) {
  const Points plume{m.head({2, 0, 55}), m.head({-3, 0, 59}), m.head({-9, 0, 58}), m.head({-13, 0, 51}),
                     m.head({-13.5 - m.pose.sway * 0.4, 0, 45})};
  m.line(plume, kDark, 7.4);
  m.line(plume, tint, 5);
  m.line({plume.begin(), plume.end() - 1}, shade(tint, 0.35), 1.4);
}
void addFullHelmet(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Head, 0, n, [=, &m] {
    // Lying on its back, the figure covers the plume.
    const bool lying = m.pose.fall > 0.8;
    if (lying) drawPlume(m, tint);
    m.hull(Place::Head, {{7.6, 7, 37.5}, {8.2, 8, 42}, {8.2, 8, 49}, {5.5, 5.5, 54}, {1.5, 1.5, 55.6}}, kSteel);
    m.band(Place::Head, {8.4, 8, 39}, {8.5, 8.1, 47.5}, kDark, {-0.85, 0.85});
    for (int s : kSides)
      if (m.faces(m.head({0, 0, 45.2}), m.head({7, 3.4 * s, 44})))
        m.line({m.head({7.6, 3.0 * s, 45.2}), m.head({7, 4.6 * s, 45.6})}, hex("#ffe9b0"), 1.5);
    m.ringLine(Place::Head, {8.5, 8.2, 48}, kGold, 1.5, {-1.6, 1.6});
    m.ringLine(Place::Head, {8, 7.4, 38}, kSteelLit, 1);
    if (m.seesFront()) m.line({m.head({8.8, 0, 50}), m.head({8.9, 0, 38.5})}, kGold, 1.6);
    if (!lying) drawPlume(m, tint);
  });
}
void addWizardHat(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Head, 0, n, [=, &m] {
    m.hull(Place::Head, {{13, 13, 49.4}, {12.6, 12.6, 50.2}}, shade(tint, -0.2), kGold, 0.7);
    m.hull(Place::Head, {{8, 8, 50.5}, {5, 5, 60, -1}, {2.4, 2.4, 67, -4}, {0.6, 0.6, 71, -9}}, tint);
    m.band(Place::Head, {8.1, 8.1, 51}, {7.5, 7.5, 53.6}, kGold);
    if (m.seesFront()) m.ball(m.head({8.4, 0, 52.4}), 1.7, 1.7, hex("#8fd4ff"), kDark, 0.9);
  });
}

// ---- Torso ----

void addShirt(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Torso, 0, n, [=, &m] {
    const Chest c = chest(m, 0.5);
    m.hull(Place::Body, {{5.6, 7.6, 16.5}, c.waist, c.breast, c.neck}, tint);
    if (m.seesFront()) m.line({m.body({5.9, 0, 35}), m.body({5.6, 0, 27})}, shade(tint, -0.35), 1);
  });
  addSleeves(m, n, tint, 5.2, 1.35);
}
void addMailShirt(M& m, ::Color, int n, const FigureLayer&) {
  m.add(Group::Torso, 0, n, [&m] {
    const Chest c = chest(m, 1);
    m.hull(Place::Body, {{6.4, 8.4, 15.4}, c.waist, c.breast, c.neck}, kMail);
    const double w = m.female() ? -0.9 : 0;
    for (double z = 16.6; z <= 36; z += 1.9) {
      const double k = std::abs(z - 25) / 9;
      m.ringLine(Place::Body, {5.9 + k, 8 + w + k * 1.3, z}, kMailLit, 0.9, {}, true);
    }
    m.band(Place::Body, {6, 8, 19.6}, {5.9, 7.9, 21.6}, kLeather);
  });
  addSleeves(m, n, kMail, 5.4, 1.8, kMailLit);
}
void addPlateArmour(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Torso, 0, n, [=, &m] {
    const Chest c = chest(m, 1.8);
    m.hull(Place::Body, {{c.waist.halfDepth, c.waist.halfWidth, 22.5}, c.breast, c.neck}, kSteel);
    m.band(Place::Body, {7.4, 9.2, 18.2}, {6.6, 8.6, 22.5}, kSteel, {}, kDark);
    m.ringLine(Place::Body, {7.1, 8.9, 20.2}, shade(kSteel, -0.3), 1);
    m.band(Place::Body, {6.7, 8.7, 21.6}, {6.6, 8.6, 23.6}, kLeather, {}, kDark, 0.8);
    if (m.seesFront()) {
      m.line({m.body({7.7, 0, 34.5}), m.body({6.7, 0, 24})}, kSteelLit, 1.4);
      m.plate({m.body({7.8, 0, 33.5}), m.body({7.6, 2.4, 30.8}), m.body({7.2, 0, 28}), m.body({7.6, -2.4, 30.8})}, tint, kGold, 0.9);
    }
    m.ringLine(Place::Body, {5.4, 7.4, 36.8}, kGold, 1.3);
  });
  // Shoulder plates. The mail stays visible on the arms.
  for (int s : kSides)
    m.add(m.armGroup(s), m.armDepth(s), n, [=, &m] {
      m.ball(between(m.arms[s].shoulder, m.arms[s].elbow, 0.12), 5.2, 4.6, kSteel);
      m.ball(between(m.arms[s].shoulder, m.arms[s].elbow, 0.02), 4, 2.6, kSteelLit, tint, 1.3);
    });
}
void drawRobe(M& m, ::Color tint) {
  const double sway = m.pose.sway * 0.4;
  const ::Color lit = shade(tint, 0.3);
  const Chest c = chest(m, 1.6);
  // The skirt ends above the feet, so a part of the legs stays visible.
  const double stride = std::max(std::abs(m.pose.feet.right.f), std::abs(m.pose.feet.left.f)) * 0.5;
  const Ring hem{9 + stride, 11.2, 11.5, -sway};
  m.hull(Place::Body, {hem, {6.2, 8.2, 22}, c.breast, c.neck}, tint);
  m.band(Place::Body, hem, {hem.halfDepth - 0.3, 10.9, 13.4, -sway}, kGold);
  for (double a : {0.5, -0.5, 1.6, -1.6, 2.7, -2.7}) {
    if (!m.faces(m.body({0, 0, 15}), m.body(Ring{8, 10, 13}.point(a)))) continue;
    const Point low = m.body(hem.point(a)), high = m.body(Ring{6.2, 8.2, 21}.point(a));
    m.line({between(low, high, 0.2), between(low, high, 0.9)}, shade(tint, -0.25), 1);
  }
  if (m.seesFront())
    m.line({m.body({7.4, 0, 34}), m.body({6.5, 0, 22}), between(m.body(hem.point(0)), m.body({6.4, 0, 22}), 0.15)}, lit, 2.4);
  m.band(Place::Body, {6.5, 8.5, 20}, {6.4, 8.4, 23}, shade(tint, -0.45));
  m.band(Place::Body, {6.7, 8.7, 20}, {6.6, 8.6, 23}, kGold, {-0.28, 0.28});
  m.ringLine(Place::Body, {5.2, 7.2, 36.8}, lit, 2);
}
void addRobe(M& m, ::Color tint, int n, const FigureLayer&) {
  m.add(Group::Torso, 0, n, [=, &m] { drawRobe(m, tint); });
  for (int s : kSides)
    m.add(m.armGroup(s), m.armDepth(s), n, [=, &m] {
      const Arm& arm = m.arms[s];
      const Point cuff = between(arm.elbow, arm.hand, 0.8);
      m.limb({arm.shoulder, arm.elbow}, tint, 6);
      m.limb({arm.elbow, cuff}, tint, 7);
      m.limb({between(arm.elbow, arm.hand, 0.74), cuff}, kGold, 7);
    });
}

// ---- Legs, feet and back ----

void addShorts(M& m, ::Color tint, int n, const FigureLayer&) {
  addTrousers(m, n, tint, 6, 0.8);
  m.add(Group::Legs, kHipDepth, n, [=, &m] { m.hull(Place::Body, {{5.3, 7.4, 16.5}, {5.2, 7.3, 21.5}}, tint); });
}
void addMailLeggings(M& m, ::Color, int n, const FigureLayer&) {
  addTrousers(m, n, kMail, 6, 1.9, kMailLit);
  m.add(Group::Legs, kHipDepth, n, [&m] { m.hull(Place::Body, {{5.5, 7.6, 16}, {5.4, 7.5, 21.5}}, kMail); });
}
void addPlateLeggings(M& m, ::Color tint, int n, const FigureLayer&) {
  for (int s : kSides)
    m.add(Group::Legs, m.legDepth(s), n, [=, &m] {
      const Leg& leg = m.legs[s];
      const auto shin = [&](double t) { return between(leg.knee, leg.ankle, t); };
      const auto front = [](Point p) { return Point{p.f + 2, p.r, p.z}; };
      // Mail stays visible above and below the knee.
      m.limb({between(leg.hip, leg.knee, 0.25), between(leg.hip, leg.knee, 0.72)}, kSteel, 6.6);
      m.limb({shin(0.4), shin(0.75)}, kSteel, 6);
      m.line({front(shin(0.42)), front(shin(0.72))}, kSteelLit, 1.2);
      m.ball({leg.knee.f + 1.4, leg.knee.r, leg.knee.z}, 3.2, 3, kSteelLit, tint, 1.3);
    });
}
void addBoots(M& m, ::Color tint, int n, const FigureLayer&) {
  for (int s : kSides)
    m.add(Group::Legs, m.legDepth(s), n, [=, &m] {
      const Leg& leg = m.legs[s];
      m.limb({between(leg.knee, leg.ankle, 0.75), leg.ankle}, tint, 5.8);
      m.line({between(leg.knee, leg.ankle, 0.72), between(leg.knee, leg.ankle, 0.77)}, shade(tint, 0.35), 6.4);
    });
  addFeet(m, n, tint, 4.6);
}
void addShoes(M& m, ::Color tint, int n, const FigureLayer&) { addFeet(m, n, tint, 4.2); }

void addCloak(M& m, ::Color tint, int n, const FigureLayer&) {
  // After the body in the figure, the cloak covers it.
  bool front = false;
  for (int i = 0; i < n; i++) front |= m.figure.layers[i].art == kBodyArt;
  m.add(front ? Group::Back : Group::Behind, front ? 0 : 50, n, [=, &m] {
    const double sway = m.pose.sway, step = m.pose.feet.right.f * 0.15;
    const auto top = [&](double r) { return m.body({-5.2, r, 36.5}); };
    const auto side = [&](double r) { return m.body({-7.5 - sway * 0.4, r, 22}); };
    const auto low = [&](double r, double z) { return m.body({-9.5 - sway, r + step, z}); };
    m.plate({top(-8.5), side(-11), low(-12.5, 7), low(-6, 5), low(0, 6.5), low(6, 5), low(12.5, 7), side(11), top(8.5)}, tint);
    if (front)
      for (double r : {-6.0, 0.0, 6.0}) m.line({m.body({-6.4, r * 0.7, 33}), low(r * 1.15, 9)}, shade(tint, 0.3), 1.2);
    m.line({top(-8), top(8)}, kGold, 1.8);
  });
}

// ---- Held items ----

// A position along an item, and to its side.
class Grip {
 public:
  Grip(const M& m, int side)
      : hand_(m.arms[side].hand), side_(side), sin_(std::sin(m.pose.tilt[side] + m.pose.lean)), cos_(std::cos(m.pose.tilt[side] + m.pose.lean)) {}
  Point operator()(double along, double side = 0) const {
    return {hand_.f + sin_ * along + cos_ * side, hand_.r + 0.14 * side_ * along, hand_.z + cos_ * along - sin_ * side};
  }

 private:
  Point hand_;
  double side_, sin_, cos_;
};
Group heldGroup(const FigureLayer& l) {
  switch (l.place) {
    case HeldPlace::Front: return Group::Front;
    case HeldPlace::Arm: return Group::FarHeld;
    default: return Group::Behind;
  }
}
struct Blade {
  double tip, width;
  ::Color color;
  double guard;
};
void addBlade(M& m, int n, const FigureLayer& l, const Blade& b) {
  m.add(heldGroup(l), 0, n, [=, &m, side = sideOf(*l.hand)] {
    const Grip at(m, side);
    m.limb({at(3), at(b.tip)}, b.color, b.width);
    if (b.width > 3) m.line({at(5), at(b.tip - 4)}, WHITE, 1);
    m.limb({at(-4), at(2)}, kLeather, 2);
    m.limb({at(3, -b.guard), at(3, b.guard)}, kGold, 1.8);
  });
}
void addSword(M& m, ::Color, int n, const FigureLayer& l) { addBlade(m, n, l, {30, 4.2, hex("#eef1f5"), 5}); }
void addRapier(M& m, ::Color, int n, const FigureLayer& l) { addBlade(m, n, l, {31, 1.6, hex("#e9edf5"), 3.6}); }
void addStaff(M& m, ::Color tint, int n, const FigureLayer& l) {
  m.add(heldGroup(l), 0, n, [=, &m, side = sideOf(*l.hand)] {
    const Grip at(m, side);
    m.limb({at(-22), at(27)}, hex("#a9774a"), 2.6);
    for (int k : kSides) m.line({at(26, 0), at(30, 5.0 * k), at(35, 3.4 * k)}, kGold, 2);
    m.glow(at(31.5), 14 + m.pose.glow * 16, fade(tint, 0.55 + m.pose.glow * 0.4));
    m.ball(at(31.5), 3.6, 3.6, tint, WHITE, 1);
  });
}
// How far the shield is turned to the outside. Facing south-east it is turned
// more to the front, and facing east to the viewer, so its front stays visible.
double shieldTurn(int facing) { return facing == 0 ? 0.3 : facing == 7 ? -0.95 : 0.75; }

void addShield(M& m, ::Color tint, int n, const FigureLayer& l) {
  m.add(heldGroup(l), 0, n, [=, &m, side = sideOf(*l.hand)] {
    const Point hand = m.arms[side].hand;
    const double turn = shieldTurn(m.figure.facing) * side, nf = std::cos(turn), nr = std::sin(turn);
    // Held in front of the forearm.
    const auto at = [&](double across, double up, double out = 0) {
      return Point{hand.f + (2.5 + out) * nf - nr * across, hand.r + (2.5 + out) * nr + nf * across, hand.z + up};
    };
    const bool front = m.faces({0, 0, 20}, {nf, nr, 20});
    m.plate({at(-8, 9), at(0, 11), at(8, 9), at(7.4, -3), at(0, -12.5), at(-7.4, -3)}, front ? tint : hex("#5b4232"),
            front ? kGold : kDark, 2);
    if (!front) return m.line({at(-5, 1), at(5, 1)}, hex("#9a7650"), 2);
    m.line({at(0, 8, 0.4), at(0, -8.5, 0.4)}, kGold, 2);
    m.line({at(-5.2, 2.5, 0.4), at(5.2, 2.5, 0.4)}, kGold, 2);
  });
}

}  // namespace

void addArt(GreyboxFigure& figure, const FigureLayer& layer, int n) {
  static const std::map<std::string_view, Art> arts{
      {kBodyArt, addBody},
      {"short-hair", addShortHair}, {"long-hair", addLongHair}, {"full-helmet", addFullHelmet}, {"wizard-hat", addWizardHat},
      {"shirt", addShirt}, {"mail-shirt", addMailShirt}, {"plate-armour", addPlateArmour}, {"robe", addRobe},
      {"shorts", addShorts}, {"mail-leggings", addMailLeggings}, {"plate-leggings", addPlateLeggings},
      {"boots", addBoots}, {"shoes", addShoes}, {"cloak", addCloak},
      {"sword", addSword}, {"rapier", addRapier}, {"staff", addStaff}, {"shield", addShield}};
  const auto art = arts.find(layer.art);
  if (art == arts.end()) throw std::invalid_argument("The Greybox adapter cannot draw " + std::string(layer.art));
  art->second(figure, rgb(layer.tint), n, layer);
}

}  // namespace nv::greybox
