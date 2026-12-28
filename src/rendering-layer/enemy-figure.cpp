#include "rendering-layer/enemy-figure.h"

#include <functional>

namespace nv {
namespace {

const ::Color kDark = hex("#14111e");

struct Palette {
  ::Color cloth, lit, metal, edge, eyes, blade;
};

const Palette& paletteOf(EnemyLook look) {
  static const Palette skeleton{hex("#675750"), hex("#dac9ae"), hex("#dbcbac"), hex("#e8d5b6"), hex("#fc784b"), hex("#baa891")};
  static const Palette brute{hex("#513545"), hex("#ff743e"), hex("#817579"), hex("#b7a297"), hex("#ff621a"), kNone};
  static const Palette king{hex("#a43e2c"), hex("#ff743e"), hex("#c6925c"), hex("#ffda83"), hex("#ff621a"), kNone};
  switch (look) {
    case EnemyLook::Skeleton: return skeleton;
    case EnemyLook::Brute: return brute;
    default: return king;
  }
}

// A point of the character model, in pixels: forward, right and up.
struct Point {
  double f = 0, r = 0, z = 0;
};
using Points = std::vector<Point>;

// The front half of an upright oval at one height.
struct Oval {
  double f = 0, r = 0, z = 0;
};

// Each enemy is a small 3D model of its parts. Turning the model and
// sorting the parts by depth gives real facings, so an item stays in its hand.
class EnemyModel {
 public:
  EnemyModel(Canvas& canvas, const EnemyPose& pose)
      : c_(canvas),
        pose_(pose),
        p_(paletteOf(pose.look)),
        cos_(std::cos(pose.facing * kPi / 4)),
        sin_(std::sin(pose.facing * kPi / 4)),
        step_(std::sin(pose.walkPhase) * 5) {}

  void draw() {
    addLegs();
    if (!skeleton()) addCape();
    add(0, [this] { drawBody(); });
    if (!skeleton()) addShoulders();
    add(kHeadDepth, [this] { drawHead(); });
    addArm(Hand::Main);
    addArm(Hand::Off);
    if (pose_.shield) addShield();

    c_.push();
    c_.translate(0, -std::abs(std::sin(pose_.walkPhase)) * 1.6 - std::sin(pose_.idleClock) * 0.8);
    flush(parts_);
    c_.pop();
  }

 private:
  struct Part {
    double depth;
    std::function<void()> draw;
  };
  // The head is above the body, so it is drawn after every body part.
  static constexpr double kHeadDepth = 40;

  bool skeleton() const { return pose_.look == EnemyLook::Skeleton; }

  void add(double depth, std::function<void()> draw) { parts_.push_back({depth, std::move(draw)}); }
  static void flush(std::vector<Part>& parts) {
    std::stable_sort(parts.begin(), parts.end(), [](const Part& a, const Part& b) { return a.depth < b.depth; });
    for (const Part& p : parts) p.draw();
  }

  // Projection. A larger depth is closer to the viewer.
  double depth(double f, double r) const { return (f * (cos_ + sin_) + r * (cos_ - sin_)) * kHalfRoot; }
  Vec2 at(const Point& p) const {
    return {(p.f * (cos_ - sin_) - p.r * (sin_ + cos_)) * kHalfRoot, depth(p.f, p.r) * 0.53 - p.z};
  }
  std::vector<Vec2> flat(const Points& points) const {
    std::vector<Vec2> out;
    for (const Point& p : points) out.push_back(at(p));
    return out;
  }

  // Shapes.
  void stroke(::Color color, double width, const Points& points) {
    const auto p = flat(points);
    c_.line(color, width, p);
    if (width < 2.5) return;
    for (Vec2 v : p) c_.circle(v, width / 2, color);  // Round ends and joints.
  }
  void plate(::Color fill, const Points& points, ::Color edge, double width) { c_.poly(fill, flat(points), edge, width); }
  void ball(const Point& p, double rx, double ry, ::Color fill, ::Color edge = kNone, double width = 1) {
    const Vec2 v = at(p);
    c_.oval(v.x, v.y, rx, ry, fill, edge, width);
  }
  // The visible points of an arc around the body axis, from left to right.
  // Angle 0 is straight ahead.
  Points arc(double rf, double rr, double z, double from, double to) const {
    constexpr int n = 14;
    Points out;
    for (int i = 0; i <= n; i++) {
      const double a = from + (to - from) * i / n;
      const Point p{std::cos(a) * rf, std::sin(a) * rr, z};
      if (depth(p.f, p.r) > -0.4) out.push_back(p);
    }
    std::sort(out.begin(), out.end(), [this](const Point& a, const Point& b) { return at(a).x < at(b).x; });
    return out;
  }
  void band(::Color fill, double rf, double rr, double z0, double z1, double from, double to, ::Color edge = kNone) {
    Points outline = arc(rf, rr, z0, from, to);
    if (outline.size() < 2) return;
    for (std::size_t i = outline.size(); i-- > 0;) outline.push_back({outline[i].f, outline[i].r, z1});
    plate(fill, outline, edge, 1.2);
  }
  // Half the width of an upright oval column, seen by the viewer.
  double halfWidth(double rf, double rr) const {
    return std::hypot(rf * (cos_ - sin_), rr * (cos_ + sin_)) * kHalfRoot;
  }
  void column(::Color fill, const Oval& top, const Oval& bottom) {
    const double a = halfWidth(top.f, top.r), b = halfWidth(bottom.f, bottom.r);
    constexpr int n = 10;
    std::vector<Vec2> outline;
    for (int i = 0; i <= n; i++) {
      const double t = kPi - kPi * i / n;
      outline.push_back({std::cos(t) * b, -bottom.z + std::sin(t) * b * 0.4});
    }
    for (int i = 0; i <= n; i++) {
      const double t = -kPi * i / n;
      outline.push_back({std::cos(t) * a, -top.z + std::sin(t) * a * 0.35});
    }
    c_.poly(fill, outline, kDark, 1.8);
  }

  // Body parts.
  void addLegs() {
    for (int side : {-1, 1}) {
      const double s = side, x = step_ * s;
      add(depth(x * 0.5, 5 * s) - 4, [this, s, x] {
        stroke(kDark, 8, {{0, 5 * s, 18}, {x, 6 * s, 2}});
        stroke(hex(skeleton() ? "#dac9ae" : "#605669"), 3.4, {{0, 5 * s, 17}, {x, 6 * s, 4}});
        stroke(kDark, 5, {{x - 1, 6 * s, 2}, {x + 4, 6 * s, 1}});
      });
    }
  }
  void addCape() {
    add(depth(-8, 0), [this] {
      const double sway = std::sin(pose_.walkPhase * 0.5) * 2;
      plate(p_.cloth, {{-5, -10, 35}, {-10 - std::abs(step_) * 0.4, -13 + sway, 8}, {-12, -5 + sway, 5},
                       {-11, 4 + sway, 8}, {-10, 13 + sway, 5}, {-5, 10, 35}}, kDark, 1.6);
      if (depth(-1, 0) <= 0.2) return;
      for (double r : {-5.0, 1.0, 6.0}) stroke(fade(p_.lit, 0.53), 1.4, {{-7, r * 0.8, 31}, {-12, r + sway, 9}});
    });
  }
  void addShoulders() {
    for (int side : {-1, 1}) {
      const double s = side;
      add(depth(0, 13 * s) + 0.5, [this, s] {
        ball({0, 12 * s, 31}, 6.4, 5.6, p_.metal, kDark, 1.6);
        stroke(p_.edge, 1.6, {{-3, 13 * s, 34}, {2, 15 * s, 33}});
      });
    }
  }
  void drawBody() {
    const bool front = depth(1, 0) > 0;
    if (skeleton()) {
      column(hex("#3b3033"), {4, 8, 33}, {3.5, 6, 14});
      for (double z : {31.0, 27.0, 23.0}) stroke(p_.edge, 2, arc(5.5, 9, z, -2.6, 2.6));
      stroke(p_.lit, 3, {{front ? 5.0 : -5.0, 0, 33}, {front ? 4.0 : -4.0, 0, 14}});
    } else {
      column(hex("#474052"), {7, 11, 34}, {6, 8, 13});
      band(p_.metal, 7, 10.6, 21, 33, -1.35, 1.35, kDark);
      band(p_.metal, 7, 10.6, 24, 33, kPi - 1.2, kPi + 1.2, kDark);
      if (front) stroke(p_.edge, 1.4, {{7, 0, 32}, {7, 0, 21}});
      band(hex("#ae7940"), 6.4, 8.6, 13, 16, -kPi, kPi);
      band(p_.cloth, 6.6, 9, 5, 13, -0.5, 0.5, kDark);
    }
  }

  void drawHead() {
    if (skeleton()) drawSkull();
    else drawHelmet();
  }
  void drawEyes(double angle, double r, double z, double rx, double ry, ::Color color) {
    for (int side : {-1, 1}) {
      const double f = std::cos(angle), s = std::sin(angle) * side;
      if (depth(f, s) > 0.15) ball({r * f, r * s, z}, rx, ry, color);
    }
  }
  void drawSkull() {
    const ::Color bone = hex("#dec9a7");
    c_.oval(0, -41, halfWidth(8, 7.4), 7.6, bone, kDark, 1.8);
    band(bone, 6.5, 5, 31, 37, -1, 1, kDark);
    drawEyes(0.5, 7, 40, 2.3, 2.8, kDark);
    stroke(p_.eyes, 1.3, arc(8, 7, 40, -0.75, 0.75));
  }
  void drawHelmet() {
    std::vector<Part> parts;
    parts.push_back({0, [this] {
      column(p_.metal, {7.5, 7.5, 45}, {7.5, 7, 33});
      c_.oval(0, -45, halfWidth(7.6, 7.6), 6, p_.metal);
      band(kDark, 7.8, 7.6, 34, 42, -0.95, 0.95);
      stroke(p_.eyes, 2, arc(8.4, 8, 39, -0.6, 0.6));
      stroke(p_.edge, 1.6, arc(8, 7.8, 43, -1.5, 1.5));
      if (depth(1, 0) > 0) stroke(p_.edge, 1.8, {{8, 0, 48}, {8.8, 0, 35}});
      stroke(p_.edge, 1.2, arc(8, 7.8, 35, kPi - 1.2, kPi + 1.2));
    }});
    for (int side : {-1, 1}) {
      const double s = side;
      parts.push_back({depth(0, 9 * s), [this, s] {
        const Points horn{{0, 7 * s, 43}, {0, 14 * s, 46}, {1, 17 * s, 57}};
        stroke(kDark, 7, horn);
        stroke(p_.edge, 4.4, horn);
      }});
    }
    if (pose_.look == EnemyLook::King) parts.push_back({2, [this] { drawCrown(); }});
    flush(parts);
  }
  void drawCrown() {
    Points outline = arc(8, 8, 47, -kPi, kPi - 0.001);
    for (std::size_t i = outline.size(); i-- > 0;)
      outline.push_back({outline[i].f, outline[i].r, i % 4 == 2 ? 59.0 : 51.0});
    plate(hex("#f4b55e"), outline, kDark, 1.2);
  }

  // Arms and items. An arm is sorted with its item, in front of the shoulder.
  void addArm(Hand hand) {
    const double s = hand == Hand::Main ? 1 : -1;
    const bool active = pose_.swing > 0 && pose_.swingHand == hand;
    const bool armed = hand == Hand::Main;
    const double progress = 1 - pose_.swing;
    const Point palm{active ? 13 : 7 - step_ * 0.25 * s, 13.5 * s, 18};
    // Forward lean of the weapon, in radians.
    const double tilt = !armed ? 0 : active ? -0.5 + progress * 2.3 : 0.55;
    const Grip grip{palm, std::sin(tilt), std::cos(tilt), active ? 0 : 0.18 * s};
    add(depth(palm.f + 3, palm.r) + 1, [this, s, armed, palm, grip] {
      stroke(kDark, 6, {{1, 12 * s, 29}, palm});
      stroke(p_.metal, 3.6, {{1, 12 * s, 29}, palm});
      if (armed) drawWeapon(grip);
      ball(palm, 2.8, 2.8, skeleton() ? p_.metal : hex("#5a4a50"), kDark, 1);
    });
  }
  // Maps a position along an item, and to its side, to the model.
  struct Grip {
    Point palm;
    double forward, up, outward;
    Point operator()(double along, double side = 0) const {
      return {palm.f + forward * along + up * side, palm.r + outward * along, palm.z + up * along - forward * side};
    }
  };
  void drawWeapon(const Grip& g) {
    if (pose_.weapon == WeaponType::Axe) {
      stroke(kDark, 5, {g(-9), g(29)});
      stroke(hex("#a07045"), 2.6, {g(-9), g(29)});
      plate(hex("#a79c97"), {g(29, -2), g(33, 11), g(17, 11), g(20, 0), g(17, -11), g(33, -11)}, kDark, 1.5);
      stroke(hex("#fa8251"), 2, {g(32, 11), g(18, 11)});
      return;
    }
    stroke(kDark, 7.4, {g(3), g(33)});
    stroke(p_.blade, 4.8, {g(3), g(32)});
    stroke(WHITE, 1, {g(5), g(28)});
    stroke(hex("#efb553"), 3, {g(3, -5), g(3, 5)});
    stroke(hex("#8a5a35"), 3, {g(-5), g(3)});
  }
  void addShield() {
    add(depth(9, -17) + 1.5, [this] {
      // The plate faces the front left. Its inside shows from behind.
      const double nf = std::cos(-0.75), nr = std::sin(-0.75);
      const auto p = [&](double side, double z) { return Point{6 - nr * side, -14 + nf * side, 19 + z}; };
      const bool front = depth(nf, nr) > 0;
      plate(front ? p_.cloth : hex("#4a3a35"), {p(-8, 8), p(0, 10), p(8, 8), p(7, -4), p(0, -12), p(-7, -4)},
            front ? p_.edge : kDark, 1.8);
      if (front) {
        stroke(p_.edge, 2, {p(0, 7), p(0, -7)});
        stroke(p_.edge, 1.6, {p(-5, 2), p(5, 2)});
      } else {
        stroke(hex("#9a7650"), 2, {p(-5, 1), p(5, 1)});
      }
    });
  }

  static constexpr double kHalfRoot = 0.70710678118654752;

  Canvas& c_;
  const EnemyPose& pose_;
  const Palette& p_;
  double cos_, sin_, step_;
  std::vector<Part> parts_;
};

}  // namespace

double enemyScale(EnemyLook look) {
  switch (look) {
    case EnemyLook::King: return 1.78;
    case EnemyLook::Brute: return 1.24;
    default: return 1;
  }
}

void drawEnemy(Canvas& c, double x, double y, const EnemyPose& pose) {
  const double scale = enemyScale(pose.look);
  c.push();
  c.translate(x, y);
  c.scale(scale, scale);
  EnemyModel(c, pose).draw();
  c.pop();
}

}  // namespace nv
