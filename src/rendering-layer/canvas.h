// Drawing helper shared by the Rendering Layer: shapes with a transform stack,
// similar to an HTML canvas. Requires disableCulling() once after InitWindow.
#pragma once
#include <raylib.h>

#include <initializer_list>
#include <string>
#include <vector>

#include "world-system/geometry.h"

namespace nv {

// Parses "#rrggbb" or "#rrggbbaa".
::Color hex(const char* text);
::Color fade(::Color color, double alpha);
inline constexpr ::Color kNone{0, 0, 0, 0};

enum class Align { Left, Centre, Right };

class Canvas {
 public:
  static void disableCulling();

  void push() { stack_.push_back(state_); }
  void pop();
  void translate(double x, double y);
  void scale(double x, double y);
  void rotate(double radians);
  void multiplyAlpha(double a) { state_.alpha *= a; }
  Vec2 toScreen(Vec2 p) const;
  double scaleFactor() const;
  double alpha() const { return state_.alpha; }

  // Limits drawing to an area of the window. Areas can be nested.
  void pushClip(const Rect& r);
  void popClip();
  const Rect* clip() const { return clips_.empty() ? nullptr : &clips_.back(); }
  // While something is drawn into a texture, clips of the window do not apply.
  void suspendClip() const;
  void resumeClip() const;

  // The area covered by all shapes so far, without text.
  Rect covered() const { return {low_.x, low_.y, high_.x - low_.x, high_.y - low_.y}; }

  // Points are x, y pairs.
  void poly(::Color fill, std::initializer_list<double> points, ::Color edge = kNone, double width = 1);
  void poly(::Color fill, const std::vector<Vec2>& points, ::Color edge = kNone, double width = 1);
  void line(::Color color, double width, std::initializer_list<double> points);
  void line(::Color color, double width, const std::vector<Vec2>& points, bool closed = false);
  void dashedLine(::Color color, double width, Vec2 a, Vec2 b, double dash, double gap);
  void rect(const Rect& r, ::Color fill, ::Color edge = kNone, double width = 1);
  void oval(double x, double y, double rx, double ry, ::Color fill, ::Color edge = kNone, double width = 1);
  void circle(Vec2 p, double r, ::Color fill, ::Color edge = kNone, double width = 1) {
    oval(p.x, p.y, r, r, fill, edge, width);
  }
  void arc(Vec2 centre, double r, double from, double to, ::Color color, double width, bool dashed = false);
  void wedge(Vec2 centre, double r, double from, double to, ::Color fill);
  // Radial gradient from the colour at the centre to transparent at the edge.
  void glow(double x, double y, double r, ::Color color, double squash = 1);
  // Gradient ring between two radii, each with its own colour.
  void ring(double x, double y, double r0, ::Color c0, double r1, ::Color c1);
  // The part of a rectangle inside a circle.
  void rectInCircle(const Rect& r, Vec2 centre, double radius, ::Color fill);

  // Isometric shapes.
  void diamond(double x, double y, double r, ::Color fill, ::Color edge = kNone, double width = 1);
  void cube(double x, double y, double r, double h, ::Color top, ::Color left, ::Color right,
            ::Color border);

  void text(const std::string& s, double x, double y, double size, ::Color color,
            Align align = Align::Left, bool outline = false);
  static double textWidth(const std::string& s, double size);
  // Draws text in several lines and returns the height used.
  double wrappedText(const std::string& s, double x, double y, double width, double size, ::Color color);

 private:
  struct State {
    double a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0;
    double alpha = 1;
  };
  void triangle(Vec2 p, Vec2 q, Vec2 r, ::Color a, ::Color b, ::Color c);
  void triangle(Vec2 p, Vec2 q, Vec2 r, ::Color c) { triangle(p, q, r, c, c, c); }
  void fill(const std::vector<Vec2>& points, ::Color color);
  void segment(Vec2 a, Vec2 b, double width, ::Color color);
  int segmentsFor(double r) const;

  State state_;
  std::vector<State> stack_;
  std::vector<Rect> clips_;
  Vec2 low_{1e9, 1e9}, high_{-1e9, -1e9};
};

}  // namespace nv
