#include "rendering-layer/paper-doll/animations.h"

#include <algorithm>
#include <cmath>

namespace nv::paperdoll {
namespace {

Play readPlay(const Json& data) {
  Play play{data.at("name").text(), {}};
  for (const Json& step : data.at("steps").array()) {
    const auto& values = step.array();  // Frame counted from 1, milliseconds, tremble.
    play.steps.push_back({values.at(0).integer() - 1, values.at(1).number(), values.at(2).number()});
  }
  return play;
}

AnimationKind readKind(const Json& data) {
  AnimationKind kind;
  kind.name = data.at("name").text();
  kind.frames = data.at("frames").integer();
  kind.loop = data.at("loop").truth();
  for (const Json& play : data.at("plays").array()) kind.plays.push_back(readPlay(play));
  if (const Json* version = data.find("twoHanded")) kind.twoHanded = fromId<Animation>(version->text());
  if (const Json* hand = data.find("needs")) {
    kind.needs = fromId<Hand>(hand->text());
    for (const Hand h : kHands) kind.weapons[h] = data.at("weapons").at(idOf(h)).texts();
  }
  return kind;
}

}  // namespace

double Play::seconds() const {
  double sum = 0;
  for (const PlayStep& step : steps) sum += step.milliseconds;
  return sum / 1000;
}

const Play& AnimationKind::play(const std::string& wanted) const {
  const auto found = std::find_if(plays.begin(), plays.end(), [&](const Play& p) { return p.name == wanted; });
  return found == plays.end() ? plays.front() : *found;
}

int AnimationKind::frameAt(double seconds, const std::string& name) const {
  const Play& way = play(name);
  double left = std::max(0.0, loop ? std::fmod(seconds, way.seconds()) : seconds) * 1000;
  for (const PlayStep& step : way.steps)
    if ((left -= step.milliseconds) < 0) return step.frame;
  return way.steps.back().frame;
}

double AnimationKind::trembleAt(double seconds, const std::string& name) const {
  constexpr int kPicturesPerSecond = 60, kTremblingPictures = 3;
  double left = seconds * 1000;
  for (const PlayStep& step : play(name).steps) {
    if (left < step.milliseconds) {
      // To and fro in the last pictures of the step.
      const int toTheEnd = static_cast<int>(std::floor((step.milliseconds - left) * kPicturesPerSecond / 1000));
      if (toTheEnd >= kTremblingPictures) return 0;
      return toTheEnd % 2 ? step.tremble : -step.tremble;
    }
    left -= step.milliseconds;
  }
  return 0;
}

Animations::Animations(const Json& data) {
  for (std::size_t i = 0; i < kCount<Animation>; i++) {
    const auto animation = static_cast<Animation>(i);
    kinds_[animation] = readKind(data.at(idOf(animation)));
  }
}

bool Animations::canPlay(Animation animation, const HeldKinds& held) const {
  const AnimationKind& kind = kinds_[animation];
  if (kind.twoHanded) return !canPlay(*kind.twoHanded, held);
  if (!kind.needs) return true;
  return std::all_of(kHands.begin(), kHands.end(), [&](Hand hand) {
    if (held[hand].empty()) return hand != *kind.needs;
    const auto& allowed = kind.weapons[hand];
    return std::find(allowed.begin(), allowed.end(), held[hand]) != allowed.end();
  });
}

Animation Animations::versionFor(Animation animation, const HeldKinds& held) const {
  const auto& version = kinds_[animation].twoHanded;
  return version && canPlay(*version, held) ? *version : animation;
}

bool Animations::isVersion(Animation animation) const {
  return std::any_of(kinds_.begin(), kinds_.end(), [&](const AnimationKind& kind) { return kind.twoHanded == animation; });
}

}  // namespace nv::paperdoll
