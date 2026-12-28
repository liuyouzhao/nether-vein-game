#include "rendering-layer/animations.h"

#include <algorithm>
#include <cmath>

namespace nv {

const AnimationInfo& animationInfo(Animation a) {
  static constexpr AnimationInfo info[kAnimationCount] = {
      {"Idle", 1.8, true},   {"Walk", 0.95, true},  {"Run", 0.64, true},  {"Melee", 0.55, false},
      {"Shoot", 0.55, false}, {"Cast", 0.7, false}, {"Hit", 0.4, false}, {"Death", 1, false}};
  return info[static_cast<int>(a)];
}

int frameAt(Animation a, double seconds) { return frameAtShare(a, seconds / animationInfo(a).seconds); }

int frameAtShare(Animation a, double share) {
  const double frame = std::floor(std::max(0.0, share) * kFrameCount);
  if (animationInfo(a).loop) return static_cast<int>(std::fmod(frame, kFrameCount));
  return static_cast<int>(std::min(frame, kFrameCount - 1.0));
}

const char* facingName(int facing) {
  static constexpr const char* names[] = {"South-east", "South", "South-west", "West", "North-west", "North", "North-east", "East"};
  return names[facing];
}

}  // namespace nv
