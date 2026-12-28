#include "rendering-layer/greybox/poses.h"

#include <algorithm>
#include <cmath>
#include <initializer_list>

namespace nv::greybox {
namespace {

struct Key {
  double time, value;
};

// Smooth value between the keys.
double at(double t, std::initializer_list<Key> list) {
  const Key* keys = list.begin();
  std::size_t i = 0;
  while (i + 2 < list.size() && t > keys[i + 1].time) i++;
  const Key a = keys[i], b = keys[i + 1];
  double s = std::clamp((t - a.time) / (b.time - a.time), 0.0, 1.0);
  s = s * s * (3 - 2 * s);
  return a.value + (b.value - a.value) * s;
}

struct PointKey {
  double time;
  Point value;
};
Point at(double t, std::initializer_list<PointKey> list) {
  const PointKey* keys = list.begin();
  std::size_t i = 0;
  while (i + 2 < list.size() && t > keys[i + 1].time) i++;
  const PointKey &a = keys[i], &b = keys[i + 1];
  const auto axis = [&](double Point::*v) { return at(t, {Key{a.time, a.value.*v}, Key{b.time, b.value.*v}}); };
  return {axis(&Point::f), axis(&Point::r), axis(&Point::z)};
}

// How items are held at rest. Positive values lean forward.
double restTilt(std::string_view item) {
  if (item == "sword") return 0.75;
  if (item == "rapier") return 1.2;
  if (item == "staff") return 0.05;
  return 0;
}
Point restHand(std::string_view item, int side) {
  if (item == "staff") return {6, 11.5 * side, 25};
  if (item == "shield") return {6, 11.0 * side, 22};
  return {4, 12.0 * side, 21};
}
bool heldStill(std::string_view item) { return item == "staff" || item == "shield"; }

class PoseBuilder {
 public:
  PoseBuilder(int frame, const Sides<std::string_view>& held, int attackSide)
      : held_(held), loop_(frame / 16.0), t_(frame / 15.0), wave_(std::sin(loop_ * kTau)), attack_(attackSide), other_(-attackSide) {
    for (int s : kSides) {
      p_.feet[s] = {0, 4.8 * s, 0};
      p_.hands[s] = restHand(held[s], s);
      p_.tilt[s] = restTilt(held[s]);
    }
  }

  Pose build(Animation animation) {
    switch (animation) {
      case Animation::Idle: idle(); break;
      case Animation::Walk: walk(); break;
      case Animation::Run: run(); break;
      case Animation::Melee: melee(); break;
      case Animation::Shoot: shoot(); break;
      case Animation::Cast: cast(); break;
      case Animation::Hit: hit(); break;
      case Animation::Death: death(); break;
    }
    return p_;
  }

 private:
  void step(double stride, double high, double swing) {
    for (int s : kSides) {
      const double a = loop_ * kTau + (s > 0 ? 0 : kPi);
      p_.feet[s] = {std::sin(a) * stride, 4.2 * s, std::max(0.0, std::cos(a)) * high};
      p_.hands[s].f -= std::sin(a) * swing * (heldStill(held_[s]) ? 0.35 : 1);
    }
  }
  void idle() {
    p_.drop = 0.5 + wave_ * 0.5;
    for (int s : kSides) p_.hands[s].z -= wave_ * 0.5;
    p_.sway = wave_ * 0.6;
  }
  void walk() {
    step(6.5, 3, 4);
    p_.drop = std::abs(wave_) * 1.1;
    p_.lean = 0.05;
    p_.sway = 2 + std::sin(loop_ * kTau * 2);
  }
  void run() {
    step(11, 7, 7);
    p_.lean = 0.24;
    p_.lift = std::abs(std::cos(loop_ * kTau)) * 2.5;
    p_.drop = 1.5;
    for (int s : kSides)
      if (!heldStill(held_[s])) p_.hands[s].z += 4;
    p_.sway = 6 + std::sin(loop_ * kTau * 2) * 1.5;
  }
  void melee() {
    const int s = attack_;
    const Point rest = p_.hands[s];
    const double tilt = p_.tilt[s];
    p_.hands[s] = at(t_, {PointKey{0, rest}, {0.32, {-5, 14.0 * s, 42}}, {0.6, {14, 4.0 * s, 27}}, {0.75, {12, 1.0 * s, 22}}, {1, rest}});
    p_.tilt[s] = at(t_, {Key{0, tilt}, {0.32, -0.7}, {0.6, 1.75}, {0.75, 2.1}, {1, tilt}});
    p_.lean = at(t_, {Key{0, 0}, {0.32, -0.12}, {0.6, 0.26}, {1, 0}});
    p_.feet[s] = {at(t_, {Key{0, 0}, {0.32, -3}, {0.6, 6}, {1, 0}}), 4.8 * s, 0};
    p_.feet[other_] = {at(t_, {Key{0, 0}, {0.6, -4}, {1, 0}}), 4.8 * other_, 0};
    p_.sway = at(t_, {Key{0, 0}, {0.6, 4}, {1, 0}});
  }
  void shoot() {
    const int s = attack_;
    const Point rest = p_.hands[s];
    const double tilt = p_.tilt[s];
    p_.hands[s] = at(t_, {PointKey{0, rest}, {0.35, {2, 12.0 * s, 32}}, {0.55, {14, 8.0 * s, 33}}, {1, rest}});
    p_.tilt[s] = at(t_, {Key{0, tilt}, {0.35, -0.25}, {0.55, 0.75}, {1, tilt}});
    p_.lean = at(t_, {Key{0, 0}, {0.35, -0.08}, {0.55, 0.16}, {1, 0}});
    p_.feet[other_] = {at(t_, {Key{0, 0}, {0.55, -4}, {1, 0}}), 4.8 * other_, 0};
    p_.glow = at(t_, {Key{0, 0}, {0.5, 1}, {1, 0}});
  }
  void cast() {
    for (int s : kSides) {
      const Point rest = p_.hands[s];
      const double tilt = p_.tilt[s];
      p_.hands[s] = at(t_, {PointKey{0, rest}, {0.4, {3, 14.0 * s, 48}}, {0.65, {12, 8.0 * s, 38}}, {1, rest}});
      p_.tilt[s] = at(t_, {Key{0, tilt}, {0.4, -0.1}, {0.65, 0.5}, {1, tilt}});
    }
    p_.lean = at(t_, {Key{0, 0}, {0.4, -0.14}, {0.65, 0.18}, {1, 0}});
    p_.nod = at(t_, {Key{0, 0}, {0.4, -0.2}, {1, 0}});
    p_.glow = at(t_, {Key{0, 0}, {0.55, 1}, {1, 0}});
  }
  void hit() {
    const double pain = at(t_, {Key{0, 0}, {0.3, 1}, {1, 0}});
    p_.lean = -0.32 * pain;
    p_.nod = 0.35 * pain;
    p_.drop = 2.5 * pain;
    for (int s : kSides) {
      p_.hands[s].f += 4 * pain;
      p_.hands[s].r += 2 * s * pain;
      p_.hands[s].z += 5 * pain;
    }
    p_.feet[other_] = {-5 * pain, 4.8 * other_, 0};
  }
  void death() {
    p_.drop = at(t_, {Key{0, 0}, {0.35, 7}, {0.8, 2}});
    p_.lean = at(t_, {Key{0, 0}, {0.3, 0.3}, {0.7, 0}});
    p_.nod = at(t_, {Key{0, 0}, {0.3, 0.4}, {0.7, 0}});
    p_.fall = at(t_, {Key{0.25, 0}, {0.8, 1.48}});
    for (int s : kSides) {
      p_.hands[s] = at(t_, {PointKey{0, p_.hands[s]}, {0.3, {7, 8.0 * s, 24}}, {0.85, {1, 17.0 * s, 29}}});
      p_.tilt[s] = at(t_, {Key{0, p_.tilt[s]}, {0.85, held_[s] == "shield" ? 0 : 0.2}});
    }
  }

  const Sides<std::string_view>& held_;
  double loop_, t_, wave_;  // Shares of the Animation: looping, and from start to end.
  int attack_, other_;
  Pose p_;
};

}  // namespace

Pose poseOf(Animation animation, int frame, const Sides<std::string_view>& held, int attackSide) {
  return PoseBuilder(frame, held, attackSide).build(animation);
}

}  // namespace nv::greybox
