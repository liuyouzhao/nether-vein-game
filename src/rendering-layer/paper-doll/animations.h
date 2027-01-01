// Animations of the Paper Doll: their frames, their times, and which weapons
// they are for. See docs/modules/rendering-layer/paper-doll.md
// Frames are only for display: damage and movement never depend on them.
// All functions count frames from 0.
#pragma once
#include <optional>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/json.h"
#include "rendering-layer/paper-doll/names.h"

namespace nv::paperdoll {

// One step of a way to play an Animation.
struct PlayStep {
  int frame = 0;
  double milliseconds = 0;
  double tremble = 0;  // How far the body trembles at the end of this step, in pixels of a sheet.
};

// A way to play an Animation, such as light, medium or heavy. It can leave out or repeat frames.
struct Play {
  std::string name;
  std::vector<PlayStep> steps;

  double seconds() const;
};

// What the hands hold, by the item that it is held like, such as "sword". Empty hands have no text.
using HeldKinds = Table<Hand, std::string>;

struct AnimationKind {
  std::string name;
  int frames = 0;
  bool loop = false;                    // If false, the Animation stops at its last frame.
  std::vector<Play> plays;              // At least one.
  std::optional<Animation> twoHanded;   // Takes its place with a two-handed weapon.
  std::optional<Hand> needs;            // This hand must hold something. Nothing: for all weapons.
  Table<Hand, std::vector<std::string>> weapons;  // What the hands may hold, when one of them needs something.

  // The way with this name, or else the first one.
  const Play& play(const std::string& name = "") const;
  int frameAt(double seconds, const std::string& play = "") const;
  // How far the body is to the side at this time, in pixels of a sheet.
  double trembleAt(double seconds, const std::string& play = "") const;
};

class Animations {
 public:
  explicit Animations(const Json& data);

  const AnimationKind& operator[](Animation animation) const { return kinds_[animation]; }
  bool canPlay(Animation animation, const HeldKinds& held) const;
  // The Animation that is played with these weapons: some have a version for two-handed weapons.
  Animation versionFor(Animation animation, const HeldKinds& held) const;
  // An Animation that only takes the place of another one. Nobody chooses it directly.
  bool isVersion(Animation animation) const;

 private:
  Table<Animation, AnimationKind> kinds_;
};

}  // namespace nv::paperdoll
