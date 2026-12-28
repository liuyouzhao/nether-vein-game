// The Greybox figure: a small 3D model of simple shapes, turned to a Facing.
// It has the skeleton and the shapes. How each art looks is in art.cpp.
#pragma once
#include <functional>

#include "rendering-layer/canvas.h"
#include "rendering-layer/greybox/poses.h"

namespace nv::greybox {

inline const ::Color kDark = hex("#14111e");
::Color rgb(std::uint32_t color);
::Color shade(::Color color, double amount);  // Lighter above 0, darker below 0.
Point between(const Point& a, const Point& b, double t);

using Points = std::vector<Point>;

// An upright oval ring around the body axis. shift moves it forward.
struct Ring {
  double halfDepth, halfWidth, height, shift = 0;
  Point point(double angle) const;  // Angle 0 is the front.
};
// Part of a ring, in radians.
struct Arc {
  double from = -kPi, to = kPi;
};

struct Leg {
  Point hip, knee, ankle;
};
struct Arm {
  Point shoulder, elbow, hand;
};

// Groups are drawn from back to front. Inside a group, parts are sorted by
// depth and then by Layer, so an outer Layer covers an inner one on a limb.
enum class Group { Behind, FarArm, FarHeld, FarFist, Legs, Torso, Back, Head, Front, Fist };

// What moves with the upper body, or also with the head.
enum class Place { Body, Head };

class GreyboxFigure {
 public:
  GreyboxFigure(Canvas& canvas, const Figure& figure);

  const Figure& figure;
  Pose pose;
  Sides<Leg> legs;
  Sides<Arm> arms;
  Sides<const FigureLayer*> held;  // Null for an empty hand.

  bool female() const { return figure.body == BodyType::Female; }

  // Parts. They are drawn together by draw(), in the right order.
  void add(Group group, double depth, int layer, std::function<void()> draw);
  void draw();
  // An arm behind the body is drawn first, so that its item can cover it.
  Group armGroup(int side) const;
  double armDepth(int side) const;
  double legDepth(int side) const { return depthOf(legs[side].knee); }

  // Positions.
  Point put(Place place, const Point& p) const;
  Point body(const Point& p) const { return put(Place::Body, p); }
  Point head(const Point& p) const { return put(Place::Head, p); }
  Vec2 screen(const Point& p) const;
  bool faces(const Point& from, const Point& to) const;  // Can this side be seen?
  bool seesFront() const { return faces({0, 0, 26}, {1, 0, 26}); }

  // Shapes.
  void plate(const Points& points, ::Color fill, ::Color edge = kDark, double width = 1.4);
  void line(const Points& points, ::Color color, double width);
  void dottedLine(const Points& points, ::Color color, double width);
  // A round limb with an outline. mail adds a lighter chain mail surface.
  void limb(const Points& points, ::Color color, double width, ::Color mail = kNone);
  void ball(const Point& p, double rx, double ry, ::Color fill, ::Color edge = kDark, double width = 1.4);
  void glow(const Point& p, double radius, ::Color color);
  // The outline around several rings, for example a chest or a skirt.
  void hull(Place place, const std::vector<Ring>& rings, ::Color fill, ::Color edge = kDark, double width = 1.4);
  // The surface between two rings, and a line on one. Only visible parts are drawn.
  void band(Place place, const Ring& low, const Ring& high, ::Color fill, Arc arc = {}, ::Color edge = kNone, double width = 1.2);
  void ringLine(Place place, const Ring& ring, ::Color color, double width, Arc arc = {}, bool dotted = false);

 private:
  struct Part {
    Group group;
    double depth;
    int layer;
    std::function<void()> draw;
  };
  void buildSkeleton();
  Point fallen(const Point& p) const;  // The whole figure falls when it dies.
  double depthOf(const Point& p) const { return (p.f * (cos_ + sin_) + p.r * (cos_ - sin_)) * kHalfRoot; }
  std::vector<Vec2> flat(const Points& points) const;
  std::vector<std::vector<double>> visibleRuns(Place place, const Ring& ring, Arc arc) const;

  static constexpr double kHalfRoot = 0.70710678118654752;
  Canvas& canvas_;
  double cos_, sin_;
  std::vector<Part> parts_;
};

}  // namespace nv::greybox
