#include "rendering-layer/greybox/greybox-figure.h"

#include <algorithm>
#include <cmath>
#include <tuple>

namespace nv::greybox {
namespace {

constexpr double kFlatten = 0.53;
constexpr double kHip = 21, kShoulder = 35, kNeck = 38;
constexpr double kThigh = 10.4, kShin = 10.6, kUpperArm = 8.8, kForearm = 9;

Point operator+(const Point& a, const Point& b) { return {a.f + b.f, a.r + b.r, a.z + b.z}; }
Point operator-(const Point& a, const Point& b) { return {a.f - b.f, a.r - b.r, a.z - b.z}; }
Point operator*(const Point& a, double k) { return {a.f * k, a.r * k, a.z * k}; }
double dot(const Point& a, const Point& b) { return a.f * b.f + a.r * b.r + a.z * b.z; }
double size(const Point& a) { return std::sqrt(dot(a, a)); }

struct Joint {
  Point middle, end;
};
// The middle joint of a limb. bend is the direction in which it points.
Joint middleJoint(const Point& a, const Point& b, double first, double second, const Point& bend) {
  const Point d = b - a;
  const double full = size(d), length = std::min(full, first + second - 0.01);
  const Point n = d * (1 / (full > 0 ? full : 1));
  const double along = (first * first - second * second + length * length) / (2 * length);
  const double side = std::sqrt(std::max(0.0, first * first - along * along));
  const Point up = bend - n * dot(bend, n);
  const double upSize = size(up);
  return {a + n * along + up * (side / (upSize > 0 ? upSize : 1)), a + n * length};
}

std::vector<Vec2> convexHull(std::vector<Vec2> p) {
  std::sort(p.begin(), p.end(), [](Vec2 a, Vec2 b) { return a.x != b.x ? a.x < b.x : a.y < b.y; });
  std::vector<Vec2> out;
  const auto addHalf = [&](auto from, auto to) {
    const std::size_t start = out.size();
    for (auto q = from; q != to; ++q) {
      while (out.size() > start + 1) {
        const Vec2 a = out[out.size() - 2], b = out.back();
        if ((b.x - a.x) * (q->y - a.y) - (b.y - a.y) * (q->x - a.x) > 0) break;
        out.pop_back();
      }
      out.push_back(*q);
    }
    out.pop_back();
  };
  addHalf(p.begin(), p.end());
  addHalf(p.rbegin(), p.rend());
  return out;
}

}  // namespace

::Color rgb(std::uint32_t c) {
  return {static_cast<unsigned char>(c >> 16), static_cast<unsigned char>(c >> 8), static_cast<unsigned char>(c), 255};
}
::Color shade(::Color c, double amount) {
  const double to = amount > 0 ? 255 : 0, k = std::abs(amount);
  const auto mix = [&](unsigned char v) { return static_cast<unsigned char>(std::lround(v + (to - v) * k)); };
  return {mix(c.r), mix(c.g), mix(c.b), c.a};
}
Point between(const Point& a, const Point& b, double t) { return a + (b - a) * t; }

Point Ring::point(double angle) const { return {shift + std::cos(angle) * halfDepth, std::sin(angle) * halfWidth, height}; }

GreyboxFigure::GreyboxFigure(Canvas& canvas, const Figure& f)
    : figure(f), canvas_(canvas), cos_(std::cos(f.facing * kPi / 4)), sin_(std::sin(f.facing * kPi / 4)) {
  Sides<std::string_view> arts;
  for (const FigureLayer& l : f.layers) {
    if (!l.hand) continue;
    held[sideOf(*l.hand)] = &l;
    arts[sideOf(*l.hand)] = l.art;
  }
  pose = poseOf(f.animation, f.frame, arts, sideOf(f.attackHand));
  buildSkeleton();
}

void GreyboxFigure::buildSkeleton() {
  const double width = female() ? 8 : 9.2, hip = kHip - pose.drop + pose.lift;
  for (int s : kSides) {
    const Point top{0, 4.2 * s, hip}, foot = pose.feet[s] + Point{0, 0, 2 + pose.lift};
    const Joint leg = middleJoint(top, foot, kThigh, kShin, {1, 0.1 * s, 0});
    legs[s] = {top, leg.middle, leg.end};
    const Point shoulder = body({0, width * s, kShoulder});
    const Joint arm = middleJoint(shoulder, body(pose.hands[s]), kUpperArm, kForearm, {-0.7, 0.5 * s, -0.5});
    arms[s] = {shoulder, arm.middle, arm.end};
  }
}

// ---- Positions ----

Point GreyboxFigure::put(Place place, const Point& p) const {
  Point q = p;
  if (place == Place::Head) {  // The head also nods at the neck.
    const double h = p.z - kNeck;
    q = {p.f * std::cos(pose.nod) + h * std::sin(pose.nod), p.r, kNeck + h * std::cos(pose.nod) - p.f * std::sin(pose.nod)};
  }
  const double h = q.z - kHip;  // The upper body leans at the hip and follows its height.
  return {q.f * std::cos(pose.lean) + h * std::sin(pose.lean), q.r,
          kHip + h * std::cos(pose.lean) - q.f * std::sin(pose.lean) - pose.drop + pose.lift};
}
Point GreyboxFigure::fallen(const Point& p) const {
  if (pose.fall == 0) return p;
  const double co = std::cos(pose.fall), si = std::sin(pose.fall);
  return {p.f * co - p.z * si, p.r, std::max(0.5, p.z * co + p.f * si + 5 * si)};
}
Vec2 GreyboxFigure::screen(const Point& p) const {
  const Point q = fallen(p);
  return {(q.f * (cos_ - sin_) - q.r * (sin_ + cos_)) * kHalfRoot, depthOf(q) * kFlatten - q.z};
}
bool GreyboxFigure::faces(const Point& from, const Point& to) const {
  const Point n = fallen(to) - fallen(from);
  return depthOf(n) * 0.85 + n.z * kFlatten > -0.02;
}
std::vector<Vec2> GreyboxFigure::flat(const Points& points) const {
  std::vector<Vec2> out;
  out.reserve(points.size());
  for (const Point& p : points) out.push_back(screen(p));
  return out;
}

// ---- Parts ----

void GreyboxFigure::add(Group group, double depth, int layer, std::function<void()> draw) {
  parts_.push_back({group, depth, layer, std::move(draw)});
}
void GreyboxFigure::draw() {
  std::stable_sort(parts_.begin(), parts_.end(), [](const Part& a, const Part& b) {
    return std::tie(a.group, a.depth, a.layer) < std::tie(b.group, b.depth, b.layer);
  });
  for (const Part& p : parts_) p.draw();
}
Group GreyboxFigure::armGroup(int side) const {
  return held[side] && held[side]->place == HeldPlace::Arm ? Group::FarArm : Group::Torso;
}
double GreyboxFigure::armDepth(int side) const { return depthOf((arms[side].shoulder + arms[side].hand) * 0.5); }

// ---- Shapes ----

void GreyboxFigure::plate(const Points& points, ::Color fill, ::Color edge, double width) {
  const auto p = flat(points);
  canvas_.poly(fill, p, edge, width);
  if (edge.a)
    for (Vec2 v : p) canvas_.circle(v, width / 2, edge);  // Round corners.
}
void GreyboxFigure::line(const Points& points, ::Color color, double width) {
  if (points.size() < 2) return;
  const auto p = flat(points);
  canvas_.line(color, width, p);
  if (width < 1.2) return;
  for (Vec2 v : p) canvas_.circle(v, width / 2, color);  // Round ends and joints.
}
void GreyboxFigure::dottedLine(const Points& points, ::Color color, double width) {
  constexpr double kDash = 0.8, kPeriod = 2;
  const auto p = flat(points);
  double start = 0;  // Of the next dash, from the current point.
  for (std::size_t i = 0; i + 1 < p.size(); i++) {
    const double length = distance(p[i], p[i + 1]);
    if (length < 1e-9) continue;
    const Vec2 u = (p[i + 1] - p[i]) * (1 / length);
    for (; start < length; start += kPeriod) {
      const Vec2 a = p[i] + u * (start - width / 2), b = p[i] + u * (start + kDash + width / 2);
      canvas_.line(color, width, {a.x, a.y, b.x, b.y});
    }
    start -= length;
  }
}
void GreyboxFigure::limb(const Points& points, ::Color color, double width, ::Color mail) {
  line(points, kDark, width + 2.4);
  line(points, color, width);
  if (mail.a) line(points, mail, width * 0.75);
}
void GreyboxFigure::ball(const Point& p, double rx, double ry, ::Color fill, ::Color edge, double width) {
  const Vec2 v = screen(p);
  canvas_.oval(v.x, v.y, rx, ry, fill, edge, width);
}
void GreyboxFigure::glow(const Point& p, double radius, ::Color color) {
  const Vec2 v = screen(p);
  canvas_.glow(v.x, v.y, radius, color);
}

void GreyboxFigure::hull(Place place, const std::vector<Ring>& rings, ::Color fill, ::Color edge, double width) {
  // Rings are joined in pairs, so the outline can be narrow in the middle.
  constexpr int n = 20;
  std::vector<std::vector<Vec2>> shapes;
  for (std::size_t i = 0; i + 1 < rings.size(); i++) {
    std::vector<Vec2> points;
    for (const Ring* ring : {&rings[i], &rings[i + 1]})
      for (int k = 0; k < n; k++) points.push_back(screen(put(place, ring->point(k * kTau / n))));
    shapes.push_back(convexHull(std::move(points)));
  }
  if (edge.a)
    for (const auto& s : shapes) canvas_.line(edge, width * 2, s, true);
  for (const auto& s : shapes) canvas_.poly(fill, s, fill, 0.3);
}

// The angles of the visible parts of an arc.
std::vector<std::vector<double>> GreyboxFigure::visibleRuns(Place place, const Ring& ring, Arc arc) const {
  constexpr int n = 32;
  const Point centre = put(place, {ring.shift, 0, ring.height});
  std::vector<std::vector<double>> runs;
  bool open = false, firstSeen = false, lastSeen = false;
  for (int i = 0; i <= n; i++) {
    const double a = arc.from + (arc.to - arc.from) * i / n;
    const bool seen = faces(centre, put(place, ring.point(a)));
    if (i == 0) firstSeen = seen;
    lastSeen = seen;
    if (seen && !open) runs.emplace_back();
    if (seen) runs.back().push_back(a);
    open = seen;
  }
  // On a full ring, the first and the last run are one.
  if (arc.to - arc.from > kTau - 0.01 && runs.size() > 1 && firstSeen && lastSeen) {
    std::vector<double> joined = std::move(runs.back());
    runs.pop_back();
    joined.insert(joined.end(), runs.front().begin() + 1, runs.front().end());
    runs.front() = std::move(joined);
  }
  std::erase_if(runs, [](const auto& r) { return r.size() < 2; });
  return runs;
}
void GreyboxFigure::band(Place place, const Ring& low, const Ring& high, ::Color fill, Arc arc, ::Color edge, double width) {
  for (const auto& run : visibleRuns(place, low, arc)) {
    Points outline, upper;
    for (double a : run) {
      outline.push_back(put(place, low.point(a)));
      upper.push_back(put(place, high.point(a)));
    }
    // Filled in pieces, because a band around the whole ring has a hole.
    for (std::size_t i = 0; i + 1 < run.size(); i++) canvas_.poly(fill, flat({outline[i], outline[i + 1], upper[i + 1], upper[i]}));
    outline.insert(outline.end(), upper.rbegin(), upper.rend());
    if (edge.a) plate(outline, kNone, edge, width);
  }
}
void GreyboxFigure::ringLine(Place place, const Ring& ring, ::Color color, double width, Arc arc, bool dotted) {
  for (const auto& run : visibleRuns(place, ring, arc)) {
    Points points;
    for (double a : run) points.push_back(put(place, ring.point(a)));
    if (dotted) dottedLine(points, color, width);
    else line(points, color, width);
  }
}

}  // namespace nv::greybox
