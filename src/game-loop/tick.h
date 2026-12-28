// Tick. See docs/modules/game-loop/tick.md
#pragma once
#include <algorithm>

namespace nv {

// Turns variable frame time into fixed simulation steps, so the render frame
// rate never changes combat results.
class FixedTick {
 public:
  explicit FixedTick(double step, double maxFrameTime = 0.1)
      : step_(step), maxFrameTime_(maxFrameTime) {}
  int advance(double frameTime) {
    pending_ += std::clamp(frameTime, 0.0, maxFrameTime_);
    int steps = 0;
    while (pending_ >= step_) {
      pending_ -= step_;
      steps++;
    }
    return steps;
  }
  void reset() { pending_ = 0; }
  void setStep(double step) { step_ = step; }
  double step() const { return step_; }

 private:
  double step_, maxFrameTime_, pending_ = 0;
};

}  // namespace nv
