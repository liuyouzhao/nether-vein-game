#include "rendering-layer/canvas.h"

#include <rlgl.h>

#include <sstream>

namespace nv {
namespace {

constexpr double kIsoHeight = 0.53;

int hexDigit(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return 0;
}

std::vector<Vec2> pairs(std::initializer_list<double> v) {
  std::vector<Vec2> out;
  for (auto it = v.begin(); it + 1 < v.end(); it += 2) out.push_back({it[0], it[1]});
  return out;
}

double cross(Vec2 a, Vec2 b, Vec2 c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

bool inTriangle(Vec2 p, Vec2 a, Vec2 b, Vec2 c) {
  return cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
}

}  // namespace

::Color hex(const char* s) {
  const auto byte = [&](int i) {
    return static_cast<unsigned char>(hexDigit(s[i]) * 16 + hexDigit(s[i + 1]));
  };
  ::Color c{byte(1), byte(3), byte(5), 255};
  if (s[7]) c.a = byte(7);
  return c;
}

::Color fade(::Color c, double alpha) {
  c.a = static_cast<unsigned char>(c.a * std::clamp(alpha, 0.0, 1.0));
  return c;
}

void Canvas::disableCulling() { rlDisableBackfaceCulling(); }

void Canvas::pop() {
  state_ = stack_.back();
  stack_.pop_back();
}
void Canvas::translate(double x, double y) {
  state_.tx += state_.a * x + state_.c * y;
  state_.ty += state_.b * x + state_.d * y;
}
void Canvas::scale(double x, double y) {
  state_.a *= x;
  state_.b *= x;
  state_.c *= y;
  state_.d *= y;
}
void Canvas::rotate(double t) {
  const State s = state_;
  const double co = std::cos(t), si = std::sin(t);
  state_.a = s.a * co + s.c * si;
  state_.b = s.b * co + s.d * si;
  state_.c = s.c * co - s.a * si;
  state_.d = s.d * co - s.b * si;
}
Vec2 Canvas::toScreen(Vec2 p) const {
  return {state_.a * p.x + state_.c * p.y + state_.tx, state_.b * p.x + state_.d * p.y + state_.ty};
}
double Canvas::scaleFactor() const {
  return std::sqrt(std::abs(state_.a * state_.d - state_.b * state_.c));
}
int Canvas::segmentsFor(double r) const {
  return std::clamp(static_cast<int>(6 + std::sqrt(r * scaleFactor()) * 4), 8, 96);
}

void Canvas::pushClip(const Rect& r) {
  Rect area = r;
  if (const Rect* outer = clip()) {
    area.x = std::max(r.x, outer->x);
    area.y = std::max(r.y, outer->y);
    area.w = std::max(0.0, std::min(r.x + r.w, outer->x + outer->w) - area.x);
    area.h = std::max(0.0, std::min(r.y + r.h, outer->y + outer->h) - area.y);
  }
  clips_.push_back(area);
  resumeClip();
}
void Canvas::popClip() {
  suspendClip();
  clips_.pop_back();
  resumeClip();
}
void Canvas::suspendClip() const {
  if (clip()) EndScissorMode();
}
void Canvas::resumeClip() const {
  if (const Rect* r = clip())
    BeginScissorMode(static_cast<int>(r->x), static_cast<int>(r->y), static_cast<int>(std::ceil(r->w)), static_cast<int>(std::ceil(r->h)));
}

void Canvas::triangle(Vec2 p, Vec2 q, Vec2 r, ::Color a, ::Color b, ::Color c) {
  rlBegin(RL_TRIANGLES);
  const Vec2 points[] = {toScreen(p), toScreen(q), toScreen(r)};
  const ::Color colours[] = {a, b, c};
  for (int i = 0; i < 3; i++) {
    low_ = {std::min(low_.x, points[i].x), std::min(low_.y, points[i].y)};
    high_ = {std::max(high_.x, points[i].x), std::max(high_.y, points[i].y)};
    const ::Color k = fade(colours[i], state_.alpha);
    rlColor4ub(k.r, k.g, k.b, k.a);
    rlVertex2f(static_cast<float>(points[i].x), static_cast<float>(points[i].y));
  }
  rlEnd();
}

// Ear clipping, because many of the shapes are concave.
void Canvas::fill(const std::vector<Vec2>& points, ::Color color) {
  if (points.size() < 3) return;
  double area = 0;
  for (std::size_t i = 0; i < points.size(); i++) {
    const Vec2 a = points[i], b = points[(i + 1) % points.size()];
    area += a.x * b.y - b.x * a.y;
  }
  std::vector<Vec2> p = points;
  if (area < 0) std::reverse(p.begin(), p.end());
  while (p.size() > 3) {
    bool clipped = false;
    for (std::size_t i = 0; i < p.size() && !clipped; i++) {
      const std::size_t before = (i + p.size() - 1) % p.size(), after = (i + 1) % p.size();
      const Vec2 a = p[before], b = p[i], c = p[after];
      if (cross(a, b, c) <= 0) continue;
      bool ear = true;
      for (std::size_t k = 0; k < p.size() && ear; k++)
        if (k != before && k != i && k != after && inTriangle(p[k], a, b, c)) ear = false;
      if (!ear) continue;
      triangle(a, b, c, color);
      p.erase(p.begin() + static_cast<std::ptrdiff_t>(i));
      clipped = true;
    }
    if (!clipped) break;  // Degenerate outline: draw what is left as a fan.
  }
  for (std::size_t i = 1; i + 1 < p.size(); i++) triangle(p[0], p[i], p[i + 1], color);
}

void Canvas::segment(Vec2 a, Vec2 b, double width, ::Color color) {
  const Vec2 d = b - a;
  const double len = length(d);
  if (len < 1e-9) return;
  const Vec2 n{-d.y / len * width / 2, d.x / len * width / 2};
  triangle(a + n, b + n, b - n, color);
  triangle(a + n, b - n, a - n, color);
}

void Canvas::poly(::Color f, std::initializer_list<double> points, ::Color edge, double w) {
  poly(f, pairs(points), edge, w);
}
void Canvas::poly(::Color f, const std::vector<Vec2>& points, ::Color edge, double w) {
  if (f.a) fill(points, f);
  if (edge.a) line(edge, w, points, true);
}
void Canvas::line(::Color color, double w, std::initializer_list<double> points) {
  line(color, w, pairs(points));
}
void Canvas::line(::Color color, double w, const std::vector<Vec2>& p, bool closed) {
  if (p.size() < 2) return;
  const std::size_t n = p.size(), count = closed ? n : n - 1;
  for (std::size_t i = 0; i < count; i++) {
    const Vec2 a = p[i], b = p[(i + 1) % n];
    segment(a, b, w, color);
    // Bevel the joint with the next segment.
    if (w * scaleFactor() < 1.5 || (!closed && i + 1 == count)) continue;
    const Vec2 c = p[(i + 2) % n];
    const double l1 = distance(a, b), l2 = distance(b, c);
    if (l1 < 1e-9 || l2 < 1e-9) continue;
    const double side = cross(a, b, c) > 0 ? -w / 2 : w / 2;
    const Vec2 n1{-(b.y - a.y) / l1 * side, (b.x - a.x) / l1 * side};
    const Vec2 n2{-(c.y - b.y) / l2 * side, (c.x - b.x) / l2 * side};
    triangle(b, b + n1, b + n2, color);
  }
}
void Canvas::dashedLine(::Color color, double w, Vec2 a, Vec2 b, double dash, double gap) {
  const double len = distance(a, b);
  if (len < 1e-9) return;
  const Vec2 u = (b - a) * (1 / len);
  for (double t = 0; t < len; t += dash + gap)
    segment(a + u * t, a + u * std::min(len, t + dash), w, color);
}
void Canvas::rect(const Rect& r, ::Color f, ::Color edge, double w) {
  poly(f, {r.x, r.y, r.x + r.w, r.y, r.x + r.w, r.y + r.h, r.x, r.y + r.h}, edge, w);
}
void Canvas::oval(double x, double y, double rx, double ry, ::Color f, ::Color edge, double w) {
  const int n = segmentsFor(std::max(rx, ry));
  std::vector<Vec2> p(n);
  for (int i = 0; i < n; i++)
    p[i] = {x + rx * std::cos(i * kTau / n), y + ry * std::sin(i * kTau / n)};
  if (f.a)
    for (int i = 0; i < n; i++) triangle({x, y}, p[i], p[(i + 1) % n], f);
  if (edge.a) line(edge, w, p, true);
}
void Canvas::arc(Vec2 c, double r, double from, double to, ::Color color, double w, bool dashed) {
  const int n = std::max(3, static_cast<int>(segmentsFor(r) * (dashed ? 2 : 1) * (to - from) / kTau));
  for (int i = 0; i < n; i++) {
    if (dashed && i % 2) continue;
    segment(polar(c, from + (to - from) * i / n, r), polar(c, from + (to - from) * (i + 1) / n, r), w,
            color);
  }
}
void Canvas::wedge(Vec2 c, double r, double from, double to, ::Color f) {
  const int n = std::max(3, static_cast<int>(segmentsFor(r) * (to - from) / kTau));
  for (int i = 0; i < n; i++)
    triangle(c, polar(c, from + (to - from) * i / n, r), polar(c, from + (to - from) * (i + 1) / n, r), f);
}
void Canvas::glow(double x, double y, double r, ::Color color, double squash) {
  const ::Color edge = fade(color, 0);
  const int n = segmentsFor(r);
  for (int i = 0; i < n; i++) {
    const double a = i * kTau / n, b = (i + 1) * kTau / n;
    triangle({x, y}, {x + r * std::cos(a), y + r * std::sin(a) * squash},
             {x + r * std::cos(b), y + r * std::sin(b) * squash}, color, edge, edge);
  }
}
void Canvas::ring(double x, double y, double r0, ::Color c0, double r1, ::Color c1) {
  constexpr int n = 72;
  for (int i = 0; i < n; i++) {
    const double a = i * kTau / n, b = (i + 1) * kTau / n;
    const Vec2 p0 = polar({x, y}, a, r0), p1 = polar({x, y}, b, r0);
    const Vec2 q0 = polar({x, y}, a, r1), q1 = polar({x, y}, b, r1);
    triangle(p0, q0, q1, c0, c1, c1);
    triangle(p0, q1, p1, c0, c1, c0);
  }
}
void Canvas::rectInCircle(const Rect& r, Vec2 c, double radius, ::Color f) {
  std::vector<Vec2> p{{r.x, r.y}, {r.x + r.w, r.y}, {r.x + r.w, r.y + r.h}, {r.x, r.y + r.h}};
  constexpr int n = 48;
  for (int i = 0; i < n && !p.empty(); i++) {
    // Clip against one side of the circle's outline at a time.
    const Vec2 a = polar(c, i * kTau / n, radius), b = polar(c, (i + 1) * kTau / n, radius);
    std::vector<Vec2> kept;
    for (std::size_t k = 0; k < p.size(); k++) {
      const Vec2 s = p[k], e = p[(k + 1) % p.size()];
      const double ds = cross(a, b, s), de = cross(a, b, e);
      if (ds >= 0) kept.push_back(s);
      if ((ds > 0 && de < 0) || (ds < 0 && de > 0)) kept.push_back(s + (e - s) * (ds / (ds - de)));
    }
    p = std::move(kept);
  }
  for (std::size_t i = 1; i + 1 < p.size(); i++) triangle(p[0], p[i], p[i + 1], f);
}

void Canvas::diamond(double x, double y, double r, ::Color f, ::Color edge, double w) {
  const double h = r * kIsoHeight;
  poly(f, {x - r, y, x, y - h, x + r, y, x, y + h}, edge, w);
}
void Canvas::cube(double x, double y, double r, double h, ::Color top, ::Color left, ::Color right,
                  ::Color border) {
  const double b = r * kIsoHeight;
  poly(left, {x - r, y, x, y + b, x, y + b - h, x - r, y - h}, border);
  poly(right, {x + r, y, x, y + b, x, y + b - h, x + r, y - h}, border);
  diamond(x, y - h, r, top, border);
  line(hex("#ffffff23"), 1, {x - r + 1, y - h, x, y + b - h - 1, x + r - 1, y - h});
}

double Canvas::textWidth(const std::string& s, double size) {
  return MeasureTextEx(GetFontDefault(), s.c_str(), static_cast<float>(size),
                       static_cast<float>(size / 10)).x;
}
void Canvas::text(const std::string& s, double x, double y, double size, ::Color color, Align align,
                  bool outline) {
  if (align != Align::Left) x -= textWidth(s, size) * (align == Align::Centre ? 0.5 : 1);
  const double k = scaleFactor();
  const Vec2 p = toScreen({x, y});
  const auto draw = [&](double dx, double dy, ::Color c) {
    DrawTextEx(GetFontDefault(), s.c_str(),
               {static_cast<float>(p.x + dx), static_cast<float>(p.y + dy)},
               static_cast<float>(size * k), static_cast<float>(size * k / 10),
               fade(c, state_.alpha));
  };
  if (outline)
    for (auto [dx, dy] : {std::pair{-1.5, 0.0}, {1.5, 0.0}, {0.0, -1.5}, {0.0, 1.5}})
      draw(dx, dy, hex("#180f18"));
  draw(0, 0, color);
}
double Canvas::wrappedText(const std::string& s, double x, double y, double width, double size,
                           ::Color color) {
  std::istringstream words(s);
  std::string word, current;
  double used = 0;
  const auto flush = [&] {
    if (current.empty()) return;
    text(current, x, y + used, size, color);
    used += size * 1.45;
    current.clear();
  };
  while (words >> word) {
    const std::string longer = current.empty() ? word : current + " " + word;
    if (!current.empty() && textWidth(longer, size) > width) {
      flush();
      current = word;
    } else {
      current = longer;
    }
  }
  flush();
  return used;
}

}  // namespace nv
