// Animations and Facings of a figure. See docs/modules/rendering-layer/paper-doll.md
// Every Animation has 16 frames for each Facing. Frames are only for display:
// damage and movement never depend on them.
#pragma once

namespace nv {

enum class Animation { Idle, Walk, Run, Melee, Shoot, Cast, Hit, Death };
inline constexpr int kAnimationCount = 8;
inline constexpr int kFrameCount = 16;

struct AnimationInfo {
  const char* name;
  double seconds;  // Trial length.
  bool loop;       // If false, the Animation stops at its last frame.
};
const AnimationInfo& animationInfo(Animation a);
int frameAt(Animation a, double seconds);
// The frame at a share of the whole Animation, from 0 to 1.
int frameAtShare(Animation a, double share);
// From the middle of the death Animation on, the character lies on the ground.
constexpr bool isLying(Animation a, int frame) { return a == Animation::Death && frame >= kFrameCount / 2; }

// Facings are numbered as in Movement / Collision.
const char* facingName(int facing);

}  // namespace nv
