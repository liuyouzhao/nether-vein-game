// The party members on the screen: from the state of a unit to its figure.
#include "dusk-vault/presentation.h"
#include "rendering-layer/test-characters.h"

namespace nv::vault {
namespace {

TestCharacter characterOf(UnitKind kind) {
  switch (kind) {
    case UnitKind::Mage: return TestCharacter::Mage;
    case UnitKind::Warrior: return TestCharacter::Warrior;
    default: return TestCharacter::Hero;
  }
}

}  // namespace

::Color memberColor(UnitKind kind) {
  switch (kind) {
    case UnitKind::Mage: return hex("#8a74e0");
    case UnitKind::Warrior: return hex("#63d8d8");
    default: return hex("#f75a51");
  }
}

PaperDoll& Presentation::dollOf(const Unit& u) {
  const auto [entry, created] = dolls_.try_emplace(u.profile.name);
  if (created) {
    entry->second = createTestCharacter(characterOf(u.kind));
    // The crystal of a staff has the colour of its bolt.
    if (u.mainHand.ranged) entry->second.wear(EquipmentSlot::MainHand, Equipment::Staff, u.mainHand.ranged->color);
  }
  return entry->second;
}

void Presentation::play(int unitId, Animation animation, double seconds, Hand hand) {
  actions_.insert_or_assign(unitId, ShownAction{animation, clock_, seconds, hand});
}

// Only a member that stands still shows that it was hit.
void Presentation::showHurt(const Unit& u) {
  if (u.alive() && u.walkPhase == 0 && !u.lock.active()) play(u.id, Animation::Hit, animationInfo(Animation::Hit).seconds);
}

Figure Presentation::figureOf(const Unit& u) {
  FigureState s;
  s.at = IsoView::project(u.position());
  s.scale = kPartyScale;
  s.facing = u.facing;
  const auto found = actions_.find(u.id);
  const ShownAction* action = found == actions_.end() ? nullptr : &found->second;
  const double progress = action ? (clock_ - action->start) / action->seconds : 1;
  if (action) s.attackHand = action->hand;

  if (u.alive() && u.spinTime > 0) {
    // Whirlwind: the member turns around with the weapon stretched out.
    s.facing = (u.facing + static_cast<int>((kWhirlwindTime - u.spinTime) * 36)) % kFacingCount;
    s.animation = Animation::Melee;
    s.frame = 9;
  } else if (u.alive() && u.walkPhase > 0) {
    s.animation = u.running ? Animation::Run : Animation::Walk;
    s.frame = frameAtShare(s.animation, u.stride);
  } else if (action && (progress < 1 || !u.alive())) {
    s.animation = action->animation;
    s.frame = frameAtShare(s.animation, progress);
  } else {
    s.frame = frameAt(Animation::Idle, clock_ + u.id * 0.37);
  }
  return compose(dollOf(u), s);
}

bool Presentation::liesDown(const Unit& u) {
  const Figure figure = figureOf(u);
  return isLying(figure.animation, figure.frame);
}

void Presentation::drawMember(const Unit& u) {
  renderer_.begin();
  renderer_.submit(figureOf(u));
  renderer_.end();
}

void Presentation::drawPortrait(double x, double y, double scale, const Unit& u) {
  const double middle = u.kind == UnitKind::Mage ? 50 : 44;  // Height of the face, with room for a hat.
  Figure figure = compose(dollOf(u), {});
  std::erase_if(figure.layers, [](const FigureLayer& l) { return l.hand.has_value(); });
  renderer_.begin({x, y + middle * scale, scale});
  renderer_.submit(std::move(figure));
  renderer_.end();
}

}  // namespace nv::vault
