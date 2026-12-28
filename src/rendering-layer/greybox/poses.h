// Poses of the Greybox figure: where the joints are in each frame of an
// Animation. They need no window, so tests can compare them with the HTML demo.
#pragma once
#include <array>

#include "rendering-layer/figure.h"

namespace nv::greybox {

// A point of the figure, in pixels: forward, right and up.
struct Point {
  double f = 0, r = 0, z = 0;
};

// One value for each side of the body. The Main hand is on the right.
template <class T>
struct Sides {
  T right{}, left{};
  T& operator[](int side) { return side > 0 ? right : left; }
  const T& operator[](int side) const { return side > 0 ? right : left; }
};
inline constexpr std::array<int, 2> kSides{1, -1};
constexpr int sideOf(Hand hand) { return hand == Hand::Main ? 1 : -1; }

struct Pose {
  double lean = 0, nod = 0;   // Angles of the upper body and of the head.
  double drop = 0, lift = 0;  // Height of the hip.
  double fall = 0;            // Angle of a figure that falls on its back.
  double sway = 0, glow = 0;  // Cloth, and the crystal of a staff.
  Sides<Point> feet, hands;
  Sides<double> tilt;         // Of the held items. 0 points up.
};

// held: the art in each hand, or an empty name.
Pose poseOf(Animation animation, int frame, const Sides<std::string_view>& held, int attackSide);

}  // namespace nv::greybox
